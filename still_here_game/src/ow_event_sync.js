// Still Here generic authoritative event-stage sync primitive & per-player reward-eligibility ledger (NET-01/NET-02/EVT-01).
// Pure generic infrastructure (zero campaign content, zero DOM/visuals). Campaign events plug into this in Phase 4.0.
import { bus } from 'sh/events';

export const EVENT_LEDGER_KEY = 'sh_event_ledger_v1';

function lsGet(k) { try { const r = localStorage.getItem(k); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

export function createEventSync({ mp, rpg } = {}) {
  const myNr = () => (mp && mp.net ? mp.net.myNr : 0);
  const isAuthority = () => !!(mp && (mp.authority || (mp.net && mp.net.isMaster)));
  const send = (msg, to) => { try { if (mp && mp.sendSocial && mp.net && mp.net.online) mp.sendSocial(msg, to); } catch (e) {} };

  // Authoritative/replicated event states: eventId -> { eventId, runId, stage, maxStage, status, seq, authorityNr, reward, participants: number[], updatedAt }
  const events = new Map();
  const eventLog = [];

  // Per-player persistent eligibility & claim ledger (sh_event_ledger_v1)
  let ledger = lsGet(EVENT_LEDGER_KEY);
  if (!ledger || typeof ledger !== 'object' || !ledger.runs) ledger = { v: 1, runs: {} };

  function saveLedger() {
    const keys = Object.keys(ledger.runs);
    if (keys.length > 200) {
      keys.sort((a, b) => ((ledger.runs[a] && ledger.runs[a].updatedAt) || 0) - ((ledger.runs[b] && ledger.runs[b].updatedAt) || 0));
      for (let i = 0; i < keys.length - 200; i++) delete ledger.runs[keys[i]];
    }
    lsSet(EVENT_LEDGER_KEY, ledger);
  }

  function logEvt(entry) {
    eventLog.push({ ts: Date.now(), ...entry });
    if (eventLog.length > 120) eventLog.shift();
  }

  function ensureRunRecord(eventId, runId) {
    const key = eventId + ':' + runId;
    if (!ledger.runs[key]) {
      ledger.runs[key] = { eventId, runId, stagesJoined: [], eligible: false, claimed: false, rewardKey: 'evt:' + key, updatedAt: Date.now() };
    }
    return ledger.runs[key];
  }

  function broadcastState(ev, to) {
    if (!ev) return;
    send({
      k: 'soc_evt_state',
      id: ev.eventId,
      r: ev.runId,
      s: ev.stage,
      ms: ev.maxStage,
      st: ev.status,
      q: ev.seq,
      a: ev.authorityNr,
      rw: ev.reward || null,
      p: ev.participants || [],
    }, to);
  }

  function maybeAutoClaim(ev) {
    if (!ev || ev.status !== 'completed') return null;
    const rec = ledger.runs[ev.eventId + ':' + ev.runId];
    if (!rec || !rec.eligible) return null;
    if (rec.claimed) return { ok: true, duplicate: true, rewardKey: rec.rewardKey };
    if (!rpg || !rpg.claimRewardOnce) return null;
    const res = rpg.claimRewardOnce(rec.rewardKey, ev.reward || {});
    if (res && res.ok) {
      rec.claimed = true;
      rec.updatedAt = Date.now();
      saveLedger();
      logEvt({ type: 'reward_claimed', eventId: ev.eventId, runId: ev.runId, duplicate: !!res.duplicate });
      try { bus.emit('event:rewardClaimed', { eventId: ev.eventId, runId: ev.runId, duplicate: !!res.duplicate, rewardKey: rec.rewardKey }); } catch (e) {}
    }
    return res;
  }

  function startEvent(eventId, { maxStage = 3, reward = { xp: 40, copper: 50, items: [] }, runId = null } = {}) {
    eventId = String(eventId || '').trim();
    if (!eventId) return { ok: false, reason: 'invalid_event_id' };
    if (!isAuthority() && mp && mp.remotes && mp.remotes.size > 0) return { ok: false, reason: 'not_authority' };
    const prev = events.get(eventId);
    const ev = {
      eventId,
      runId: runId || ('run_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6)),
      stage: 1,
      maxStage: Math.max(1, Math.floor(+maxStage || 3)),
      status: 'active',
      seq: (prev ? prev.seq : 0) + 1,
      authorityNr: myNr(),
      reward,
      participants: [],
      updatedAt: Date.now(),
    };
    events.set(eventId, ev);
    logEvt({ type: 'start', eventId, runId: ev.runId, stage: ev.stage, seq: ev.seq });
    broadcastState(ev);
    try { bus.emit('event:stageChanged', { ...ev }); } catch (e) {}
    return { ok: true, event: { ...ev } };
  }

  function joinStage(eventId) {
    const ev = events.get(eventId);
    if (!ev || ev.status !== 'active') return { ok: false, reason: 'event_not_active' };
    const rec = ensureRunRecord(ev.eventId, ev.runId);
    if (!rec.stagesJoined.includes(ev.stage)) rec.stagesJoined.push(ev.stage);
    rec.eligible = true;
    rec.updatedAt = Date.now();
    saveLedger();
    const me = myNr();
    if (me && !ev.participants.includes(me)) ev.participants.push(me);
    if (!isAuthority()) send({ k: 'soc_evt_join', id: ev.eventId, r: ev.runId, s: ev.stage });
    else broadcastState(ev);
    logEvt({ type: 'join', eventId: ev.eventId, runId: ev.runId, stage: ev.stage, nr: me });
    return { ok: true, record: { ...rec } };
  }

  function advanceStage(eventId) {
    const ev = events.get(eventId);
    if (!ev || ev.status !== 'active') return { ok: false, reason: 'event_not_active' };
    if (!isAuthority() && mp && mp.remotes && mp.remotes.size > 0) return { ok: false, reason: 'not_authority' };
    ev.authorityNr = myNr();
    ev.seq += 1;
    ev.updatedAt = Date.now();
    if (ev.stage >= ev.maxStage) {
      ev.status = 'completed';
    } else {
      ev.stage += 1;
    }
    logEvt({ type: ev.status === 'completed' ? 'complete' : 'advance', eventId, runId: ev.runId, stage: ev.stage, seq: ev.seq });
    broadcastState(ev);
    if (ev.status === 'completed') maybeAutoClaim(ev);
    try { bus.emit('event:stageChanged', { ...ev }); } catch (e) {}
    return { ok: true, event: { ...ev } };
  }

  function failEvent(eventId, reason = 'failed') {
    const ev = events.get(eventId);
    if (!ev || ev.status !== 'active') return { ok: false, reason: 'event_not_active' };
    if (!isAuthority() && mp && mp.remotes && mp.remotes.size > 0) return { ok: false, reason: 'not_authority' };
    ev.status = 'failed';
    ev.authorityNr = myNr();
    ev.seq += 1;
    ev.updatedAt = Date.now();
    logEvt({ type: 'fail', eventId, runId: ev.runId, stage: ev.stage, seq: ev.seq, reason });
    broadcastState(ev);
    try { bus.emit('event:stageChanged', { ...ev }); } catch (e) {}
    return { ok: true, event: { ...ev } };
  }

  function resetEvent(eventId) {
    const ev = events.get(eventId);
    if (!ev) return { ok: false, reason: 'unknown_event' };
    if (!isAuthority() && mp && mp.remotes && mp.remotes.size > 0) return { ok: false, reason: 'not_authority' };
    ev.status = 'reset';
    ev.stage = 0;
    ev.participants = [];
    ev.authorityNr = myNr();
    ev.seq += 1;
    ev.updatedAt = Date.now();
    logEvt({ type: 'reset', eventId, runId: ev.runId, seq: ev.seq });
    broadcastState(ev);
    try { bus.emit('event:stageChanged', { ...ev }); } catch (e) {}
    return { ok: true, event: { ...ev } };
  }

  function completeEvent(eventId) {
    const ev = events.get(eventId);
    if (!ev || ev.status !== 'active') return { ok: false, reason: 'event_not_active' };
    if (!isAuthority() && mp && mp.remotes && mp.remotes.size > 0) return { ok: false, reason: 'not_authority' };
    ev.stage = ev.maxStage;
    ev.status = 'completed';
    ev.authorityNr = myNr();
    ev.seq += 1;
    ev.updatedAt = Date.now();
    logEvt({ type: 'complete', eventId, runId: ev.runId, stage: ev.stage, seq: ev.seq });
    broadcastState(ev);
    maybeAutoClaim(ev);
    try { bus.emit('event:stageChanged', { ...ev }); } catch (e) {}
    return { ok: true, event: { ...ev } };
  }

  function onMsg(d, nr) {
    if (!d || typeof d.k !== 'string' || !d.k.startsWith('soc_evt_')) return;
    if (d.k === 'soc_evt_state') {
      const eventId = String(d.id || '');
      if (!eventId) return;
      const cur = events.get(eventId);
      const seq = Math.max(0, d.q | 0);
      if (cur && cur.runId === String(d.r || '') && seq < cur.seq) return;
      const ev = {
        eventId,
        runId: String(d.r || ''),
        stage: Math.max(0, d.s | 0),
        maxStage: Math.max(1, d.ms | 0),
        status: String(d.st || 'idle'),
        seq,
        authorityNr: +d.a || nr,
        reward: d.rw || null,
        participants: Array.isArray(d.p) ? d.p.slice() : [],
        updatedAt: Date.now(),
      };
      events.set(eventId, ev);
      logEvt({ type: 'sync', eventId, runId: ev.runId, stage: ev.stage, status: ev.status, seq: ev.seq, from: nr });
      if (ev.status === 'completed') maybeAutoClaim(ev);
      try { bus.emit('event:stageChanged', { ...ev }); } catch (e) {}
    } else if (d.k === 'soc_evt_join') {
      if (!isAuthority()) return;
      const ev = events.get(String(d.id || ''));
      if (!ev || ev.runId !== String(d.r || '') || ev.status !== 'active') return;
      if (!ev.participants.includes(nr)) {
        ev.participants.push(nr);
        ev.seq += 1;
        broadcastState(ev);
      }
    } else if (d.k === 'soc_evt_req') {
      if (!isAuthority()) return;
      for (const ev of events.values()) broadcastState(ev, nr);
    }
  }

  if (mp) {
    const prev = mp.socialOut;
    mp.socialOut = (d, nr) => {
      try { if (prev) prev(d, nr); } catch (e) {}
      try { onMsg(d, nr); } catch (e) { console.warn('[eventSync] msg', e); }
    };
  }

  let syncT = 0;
  let wasAuthority = false;
  function update(dt = 0) {
    const auth = isAuthority();
    if (auth && !wasAuthority) {
      // Newly elected authority re-broadcasts active events with updated authorityNr
      for (const ev of events.values()) {
        if (ev.status === 'active') {
          ev.authorityNr = myNr();
          ev.seq += 1;
          broadcastState(ev);
        }
      }
    }
    wasAuthority = auth;
    syncT += dt;
    if (syncT >= 3) {
      syncT = 0;
      if (auth) {
        for (const ev of events.values()) if (ev.status === 'active') broadcastState(ev);
      } else if (events.size === 0) {
        send({ k: 'soc_evt_req' });
      }
    }
  }

  return {
    startEvent, joinStage, advanceStage, failEvent, resetEvent, completeEvent,
    claimEventReward: (eventId, runId) => {
      const ev = events.get(eventId);
      if (ev && (!runId || ev.runId === runId)) return maybeAutoClaim(ev);
      return null;
    },
    getEvent: (eventId) => (events.has(eventId) ? JSON.parse(JSON.stringify(events.get(eventId))) : null),
    getEvents: () => [...events.values()].map((e) => JSON.parse(JSON.stringify(e))),
    getEligibility: (eventId, runId) => (ledger.runs[eventId + ':' + runId] ? JSON.parse(JSON.stringify(ledger.runs[eventId + ':' + runId])) : null),
    getLedger: () => JSON.parse(JSON.stringify(ledger)),
    getLog: () => eventLog.slice(),
    update,
    LEDGER_KEY: EVENT_LEDGER_KEY,
  };
}
