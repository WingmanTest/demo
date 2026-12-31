// Still Here co-op perks (open world only): shared quest kill credit, party XP bonus, rally ping.
// Gameplay / backend only. The rally beacon is a lightweight placeholder with registerRallyRenderer(fn) for Astra.
// Networking rides the existing social channel through mp.js (soc_pkill, soc_rally). Older clients ignore unknown "soc_" keys.
import * as THREE from 'three';
import { bus } from 'sh/events';
import { ZONES, zoneAt } from 'sh/openworld_data';

export const COOP_RANGE = 85;          // metres: "nearby" party member / shared kill radius
export const PARTY_XP_PER_MEMBER = 0.15;
export const PARTY_XP_MAX_MEMBERS = 4; // full 5-player party => +60% (proposed, needs balance sign-off)
export const RALLY_COOLDOWN = 8;
export const RALLY_LIFE = 20;

const rallyRenderers = new Map();
export function registerRallyRenderer(fn) {
  if (typeof fn === 'function') rallyRenderers.set('rally', fn);
  else rallyRenderers.delete('rally');
  try { bus.emit('coop:rendererChanged', {}); } catch (e) {}
  return () => rallyRenderers.delete('rally');
}

const now = () => performance.now() / 1000;
const r1 = (v) => Math.round(v * 10) / 10;

export function nearestPlace(x, z) {
  let best = null, bd = Infinity, zone = null;
  try { zone = zoneAt(x, z); } catch (e) { zone = null; }
  for (const zn of ZONES) for (const p of zn.pois || []) {
    const d = Math.hypot(p.x - x, p.z - z);
    if (d < bd) { bd = d; best = p; }
  }
  if (best && (bd <= 260 || !zone || zoneAt(best.x, best.z).id === zone.id)) return best.name;
  return zone ? zone.name : 'the wilds';
}

export function createCoop({ gfx, level, player, camera, ui, rpg, social, mp, owCombat, navMap }) {
  const toast = (t) => { try { if (ui && ui.toast) ui.toast(t); } catch (e) {} };
  const gy = (x, z) => { try { return level.terrainY(x, z); } catch (e) { return 0; } };
  const zoneOf = (x, z) => { try { return zoneAt(x, z).id; } catch (e) { return ''; } };
  const myNr = () => (mp && mp.net ? mp.net.myNr : 0);
  const myName = () => { try { const s = social && social.getState ? social.getState() : null; return (s && (s.name || s.myName)) || 'You'; } catch (e) { return 'You'; } };

  // ---------- party view (real party from mmo_social + simulated test peers) ----------
  const simPeers = [];   // { id, name, x, z, zone }
  function realParty() {
    try {
      const s = social && social.getState ? social.getState() : null;
      if (!s || !s.partyId) return { partyId: '', members: [] };
      const mem = (s.remotes || []).filter((m) => m.party).map((m) => ({ nr: m.nr, name: m.name }));
      return { partyId: s.partyId, members: mem };
    } catch (e) { return { partyId: '', members: [] }; }
  }
  function realPartyPositions() {
    const rp = realParty();
    if (!rp.partyId) return [];
    const out = [];
    const remotes = mp && mp.remotes ? mp.remotes : new Map();
    for (const m of rp.members) {
      const r = remotes.get(m.nr);
      if (r && r.have !== false && isFinite(r.x)) out.push({ id: 'nr' + m.nr, name: m.name, x: r.x, z: r.z });
    }
    return out;
  }
  const inParty = () => !!realParty().partyId || simPeers.length > 0;
  function nearbyParty() {
    const myZ = zoneOf(player.x, player.z);
    const all = realPartyPositions().concat(simPeers);
    return all.filter((p) => Math.hypot(p.x - player.x, p.z - player.z) <= COOP_RANGE && (!p.zone || p.zone === myZ) && zoneOf(p.x, p.z) === myZ);
  }
  const nearbyCount = () => Math.min(PARTY_XP_MAX_MEMBERS, nearbyParty().length);
  const xpMul = () => 1 + PARTY_XP_PER_MEMBER * nearbyCount();
  function syncMul() {
    const m = xpMul();
    if (rpg && rpg.setPartyXpMul) rpg.setPartyXpMul(m);
    return m;
  }

  // ---------- networking ----------
  const send = (msg) => { try { if (mp && mp.sendSocial && mp.net && mp.net.online) mp.sendSocial(msg); } catch (e) {} };
  if (mp) {
    const prev = mp.socialOut;
    mp.socialOut = (d, nr) => {
      try { if (prev) prev(d, nr); } catch (e) {}
      try { if (d && typeof d.k === 'string') { if (d.k === 'soc_pkill') onPartyKill(d, nr, false); else if (d.k === 'soc_rally') onRally(d, nr, false); } } catch (e) { console.warn('[coop] msg', e); }
    };
  }
  function senderIsParty(d, nr, sim) {
    if (sim) return true;
    const rp = realParty();
    if (!rp.partyId) return false;
    if (d.p && d.p !== rp.partyId) return false;
    return rp.members.some((m) => m.nr === nr);
  }

  // ---------- local kill ledger (dedupe shared credit) ----------
  // key -> { t, xp, quest }
  const ledger = new Map();
  const seenEvents = new Set();
  const stats = { sentKills: 0, recvKills: 0, sharedQuest: 0, sharedXp: 0, dupSkipped: 0, ralliesSent: 0, ralliesRecv: 0 };
  function note(key, patch) {
    const t = now();
    const cur = ledger.get(key) || { t, xp: false, quest: false };
    Object.assign(cur, patch, { t });
    ledger.set(key, cur);
    if (ledger.size > 200) for (const [k, v] of ledger) if (t - v.t > 60) ledger.delete(k);
  }
  const recent = (key) => { const v = ledger.get(key); return v && now() - v.t < 30 ? v : null; };

  function enemyKey(e) { return 'e:' + (e && e.id != null ? e.id : '?'); }

  function broadcastKill(info) {
    if (!inParty()) return;
    stats.sentKills++;
    send({ k: 'soc_pkill', p: realParty().partyId || '', id: info.key + ':' + Date.now().toString(36), key: info.key, n: info.name || '', x: r1(info.x), z: r1(info.z), xp: Math.max(0, Math.round(info.xp || 0)), boss: info.boss || '', eid: info.eid != null ? String(info.eid) : '', zn: zoneOf(info.x, info.z), by: myName() });
  }

  bus.on('owCombat:death', (d) => {
    const e = d && d.enemy; if (!e || d.partyShared) return;
    const key = enemyKey(e);
    const local = d.source !== 'net';
    // reward happens synchronously right after the emit; read it on the microtask
    queueMicrotask(() => {
      note(key, { quest: true, xp: !!e.rewarded });
      if (local) broadcastKill({ key, name: e.name, x: e.x, z: e.z, xp: e.xpReward || 0, eid: e.id });
    });
  });
  bus.on('owBoss:killed', (d) => { if (d && d.id && !d.partyShared) note('b:' + d.id, { quest: true, xp: true }); });

  const bossSeen = new Map();  // boss id -> { alive, adds: Map }
  function pollBosses() {
    const list = (window.__game && window.__game.owBosses) || [];
    for (const gb of list) {
      if (!gb || !gb.boss) continue;
      const b = gb.boss; const id = b.id;
      let s = bossSeen.get(id);
      if (!s) { s = { alive: !!b.alive, adds: new Map(), lr: null }; bossSeen.set(id, s); }
      let lrNow = null; try { lrNow = gb.state ? gb.state().lastReward : null; } catch (e) {}
      let auth = true; try { auth = gb.state ? !!gb.state().auth : true; } catch (e) {}
      if (s.alive && !b.alive) {
        queueMicrotask(() => {
          const credited = !!(lrNow && lrNow !== s.lr);
          const prev = recent('b:' + id) || {};
          note('b:' + id, { quest: !!prev.quest || credited, xp: credited });
          if (auth) {
            const xp = (lrNow && lrNow.xp) || b.xpReward || 0;
            broadcastKill({ key: 'b:' + id, name: b.name, x: b.x, z: b.z, xp, boss: id });
          }
        });
      }
      s.alive = !!b.alive;
      if (b.alive) s.lr = lrNow;
      for (const a of gb.adds || []) {
        const ak = id + '#' + a.slot;
        const was = s.adds.has(ak) ? s.adds.get(ak) : !!a.alive;
        if (was && !a.alive && a.active !== false) {
          queueMicrotask(() => {
            note(enemyKey(a), { quest: true, xp: !!a.rewarded });
            if (auth) broadcastKill({ key: enemyKey(a), name: a.name, x: a.x, z: a.z, xp: a.xpReward || 0, eid: a.id });
          });
        }
        s.adds.set(ak, !!a.alive);
      }
    }
  }

  function fctParty(x, z, text) {
    // crisp floating "+XP (Party)" callout above the player
    const el = document.createElement('div');
    el.className = 'coopXpFloat';
    el.textContent = text;
    document.body.appendChild(el);
    const t0 = now();
    const tick = () => {
      const k = (now() - t0) / 1.6;
      if (k >= 1 || !camera) { el.remove(); return; }
      let sx = innerWidth / 2, sy = innerHeight * 0.45;
      try { if (camera && camera.worldToScreen) { const v = camera.worldToScreen(player.x, gy(player.x, player.z) + 2.6 + k * 1.1, player.z, {}); if (v && isFinite(v.x)) { sx = v.x; sy = v.y; } } } catch (e) {}
      el.style.left = sx + 'px';
      el.style.top = sy + 'px';
      el.style.opacity = String(k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3);
      requestAnimationFrame(tick);
    };
    tick();
  }

  function onPartyKill(d, nr, sim) {
    if (!d) return { ok: false };
    if (nr != null && nr === myNr() && !sim) return { ok: false, reason: 'self' };
    if (!senderIsParty(d, nr, sim)) return { ok: false, reason: 'notparty' };
    if (d.id && seenEvents.has(d.id)) return { ok: false, reason: 'dup' };
    if (d.id) seenEvents.add(d.id);
    stats.recvKills++;
    const x = +d.x, z = +d.z;
    const dist = Math.hypot(x - player.x, z - player.z);
    if (dist > COOP_RANGE) return { ok: false, reason: 'far', dist };
    if (d.zn && d.zn !== zoneOf(player.x, player.z)) return { ok: false, reason: 'zone' };
    const key = String(d.key || '');
    const run = () => {
      const led = recent(key);
      const res = { ok: true, quest: false, xp: 0, dist: Math.round(dist) };
      // quest credit (skip if this client already processed that death locally)
      if (!(led && led.quest)) {
        if (d.boss) { try { bus.emit('owBoss:killed', { id: d.boss, name: d.n, partyShared: true }); } catch (e) {} }
        else { try { bus.emit('owCombat:death', { enemy: { id: d.eid || key, name: d.n, x, z }, source: 'party', partyShared: true }); } catch (e) {} }
        note(key, { quest: true });
        stats.sharedQuest++; res.quest = true;
      }
      // shared kill XP (skip if this client already got XP for that kill)
      const led2 = recent(key);
      if (!(led2 && led2.xp) && d.xp > 0 && rpg) {
        syncMul();
        const before = rpg.getSnapshot ? rpg.getSnapshot() : null;
        rpg.addXp(d.xp, { combat: true });
        const rm = (rpg.getRewardMultipliers && rpg.getRewardMultipliers().xp) || 1;
        const shown = Math.max(0, Math.round(Math.round(d.xp * xpMul()) * rm));
        fctParty(x, z, '+' + shown + ' XP (Party)');
        note(key, { xp: true });
        stats.sharedXp++; res.xp = shown;
        void before;
      }
      if (!res.quest && !res.xp) stats.dupSkipped++;
      lastShared = res;
      return res;
    };
    // give local reward / quest handlers a moment to record themselves first
    if (sim) return run();
    let out = null;
    setTimeout(() => { out = run(); }, 60);
    return { ok: true, pending: true, out };
  }
  let lastShared = null;

  // ---------- party XP pill ----------
  let pill = null;
  function ensurePill() {
    const bar = document.getElementById('shPlayerConds');
    if (!bar) return null;
    if (pill && pill.isConnected) return pill;
    pill = document.getElementById('coopPartyPill');
    if (!pill) { pill = document.createElement('span'); pill.id = 'coopPartyPill'; pill.className = 'shBuffBadge coopParty'; pill.style.display = 'none'; bar.appendChild(pill); }
    return pill;
  }
  let pillText = '';
  function renderPill() {
    const p = ensurePill(); if (!p) return;
    const n = nearbyCount();
    const txt = n > 0 ? 'PARTY +' + Math.round(n * PARTY_XP_PER_MEMBER * 100) + '% XP' : '';
    if (txt !== pillText) { pillText = txt; p.textContent = txt; p.style.display = txt ? '' : 'none'; }
  }

  // ---------- rally ping ----------
  const rallies = [];  // { id, name, x, z, place, until, group, mine }
  let lastRallyAt = -99;
  const root = new THREE.Group(); root.name = 'coopRally'; gfx.scene.add(root);
  const beamMat = new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, opacity: 0.38, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  function buildBeacon(r) {
    const custom = rallyRenderers.get('rally');
    if (custom) { try { const g = custom({ x: r.x, z: r.z, name: r.name, place: r.place }); if (g) return g; } catch (e) { console.warn('[coop] rally renderer', e); } }
    const g = new THREE.Group();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.7, 28, 12, 1, true), beamMat.clone());
    beam.position.y = 14; g.add(beam);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.1, 40), ringMat.clone());
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.12; g.add(ring);
    const ring2 = new THREE.Mesh(new THREE.RingGeometry(0.7, 0.95, 32), ringMat.clone());
    ring2.rotation.x = -Math.PI / 2; ring2.position.y = 0.14; g.add(ring2);
    g.userData.ring = ring; g.userData.beam = beam;
    return g;
  }
  function addRally(info, mine) {
    const r = { id: info.id, name: info.name, x: info.x, z: info.z, place: info.place, until: now() + RALLY_LIFE, born: now(), mine };
    r.group = buildBeacon(r);
    r.group.position.set(r.x, gy(r.x, r.z), r.z);
    root.add(r.group);
    rallies.push(r);
    const dist = Math.round(Math.hypot(r.x - player.x, r.z - player.z));
    const msg = mine ? 'You rallied at ' + r.place : r.name + ' rallied at ' + r.place + ' (' + dist + 'm)';
    toast(msg);
    showRallyToast(msg);
    lastToast = msg;
    return r;
  }
  let lastToast = '';
  // The shared #toast lives 3.1 s and can sit behind other HUD bits; mirror the rally callout in a matching toast that stays up 6 s.
  let rallyToast = null, rallyToastT = 0;
  function showRallyToast(msg) {
    if (!rallyToast) {
      rallyToast = document.createElement('div'); rallyToast.id = 'coopRallyToast';
      rallyToast.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:calc(var(--sat, 0px) + 276px);z-index:17;pointer-events:none;max-width:86vw;padding:6px 12px;border-radius:14px;background:rgba(8,9,12,.78);border:1px solid rgba(127,227,255,.55);font-size:12px;letter-spacing:.02em;color:#eaf9ff;text-shadow:0 1px 2px #000;text-align:center;display:none';
      document.body.appendChild(rallyToast);
    }
    rallyToast.textContent = msg; rallyToast.style.display = 'block'; rallyToastT = 6;
  }
  function rally(opts = {}) {
    if (!inParty() && !opts.force) { toast('Join a party to rally'); return { ok: false, reason: 'noparty' }; }
    const t = now();
    if (t - lastRallyAt < RALLY_COOLDOWN && !opts.ignoreCooldown) return { ok: false, reason: 'cooldown', left: r1(RALLY_COOLDOWN - (t - lastRallyAt)) };
    lastRallyAt = t;
    const place = nearestPlace(player.x, player.z);
    const info = { id: 'r' + Date.now().toString(36) + Math.floor(Math.random() * 999), name: myName(), x: r1(player.x), z: r1(player.z), place };
    stats.ralliesSent++;
    send({ k: 'soc_rally', p: realParty().partyId || '', ...info });
    // replace own previous beacon
    for (let i = rallies.length - 1; i >= 0; i--) if (rallies[i].mine) removeRally(i);
    addRally(info, true);
    refreshButtons();
    return { ok: true, ...info };
  }
  function removeRally(i) { const r = rallies[i]; if (r && r.group) root.remove(r.group); rallies.splice(i, 1); }
  function onRally(d, nr, sim) {
    if (!d || !isFinite(+d.x) || !isFinite(+d.z)) return { ok: false };
    if (!sim && nr != null && nr === myNr()) return { ok: false, reason: 'self' };
    if (!senderIsParty(d, nr, sim)) return { ok: false, reason: 'notparty' };
    if (d.id && rallies.some((r) => r.id === d.id)) return { ok: false, reason: 'dup' };
    stats.ralliesRecv++;
    const r = addRally({ id: d.id, name: String(d.name || 'Party member').slice(0, 20), x: +d.x, z: +d.z, place: String(d.place || nearestPlace(+d.x, +d.z)).slice(0, 48) }, false);
    return { ok: true, dist: Math.round(Math.hypot(r.x - player.x, r.z - player.z)) };
  }
  bus.on('coop:rendererChanged', () => { for (const r of rallies) { if (r.group) root.remove(r.group); r.group = buildBeacon(r); r.group.position.set(r.x, gy(r.x, r.z), r.z); root.add(r.group); } });

  // ---------- UI buttons ----------
  const style = document.createElement('style');
  style.textContent = [
    '.coopParty{color:#d8fbff!important;background:linear-gradient(rgba(16,92,104,.94),rgba(10,58,70,.94))!important;border-color:rgba(150,235,245,.8)!important;box-shadow:0 0 6px rgba(110,225,240,.4),0 1px 4px rgba(0,0,0,.5)!important}',
    '#coopRallyQuick{position:fixed;right:calc(var(--sar, 0px) + 12px);top:calc(var(--sat, 0px) + 150px);z-index:9;display:none;min-height:28px;padding:6px 10px;border-radius:10px;border:1px solid rgba(255,217,138,.8);background:rgba(22,18,10,.82);color:#ffe6b0;font:700 10px/1 inherit;letter-spacing:.06em;touch-action:manipulation}',
    '#coopRallyQuick.on{display:block}',
    '#coopRallyQuick.cd{opacity:.55}',
    '#coopRallySheet{margin-top:6px;min-height:32px;padding:7px 12px;border-radius:9px;border:1px solid rgba(255,217,138,.75);background:rgba(40,32,14,.9);color:#ffe6b0;font:700 11px/1 inherit;letter-spacing:.05em}',
    '.coopXpFloat{position:fixed;z-index:15;transform:translate(-50%,-100%);pointer-events:none;color:#9ff0ff;font:800 15px/1 -apple-system,sans-serif;text-shadow:0 1px 2px #000,0 0 8px rgba(80,220,255,.6);white-space:nowrap}',
  ].join('\n');
  document.head.appendChild(style);
  const quick = document.createElement('button'); quick.id = 'coopRallyQuick'; quick.type = 'button'; quick.textContent = 'Rally Ping';
  document.body.appendChild(quick);
  const sheetBtn = document.createElement('button'); sheetBtn.id = 'coopRallySheet'; sheetBtn.type = 'button'; sheetBtn.textContent = 'Rally Ping';
  for (const b of [quick, sheetBtn]) {
    for (const ev of ['pointerdown', 'pointerup', 'touchstart', 'touchend']) b.addEventListener(ev, (e) => e.stopPropagation());
    b.addEventListener('click', (e) => { e.stopPropagation(); const r = rally(); if (!r.ok && r.reason === 'cooldown') toast('Rally Ping ready in ' + Math.ceil(r.left) + 's'); });
  }
  function refreshButtons() {
    const on = inParty();
    quick.classList.toggle('on', on);
    const left = RALLY_COOLDOWN - (now() - lastRallyAt);
    quick.classList.toggle('cd', left > 0);
    const label = left > 0 ? 'Rally ' + Math.ceil(left) + 's' : 'Rally Ping';
    if (quick.textContent !== label) quick.textContent = label;
    if (sheetBtn.textContent !== label) sheetBtn.textContent = label;
    const prow = document.querySelector('#socialSheet .prow');
    if (prow && sheetBtn.parentNode !== prow.parentNode) prow.insertAdjacentElement('afterend', sheetBtn);
    sheetBtn.style.display = on ? '' : 'none';
  }

  if (navMap && navMap.setRallySource) {
    navMap.setRallySource(() => rallies.map((r) => ({ id: r.id, name: r.name, place: r.place, x: r.x, z: r.z, rem: Math.max(0, r.until - now()) })));
  }

  let uiT = 0;
  function update(dt) {
    if (rallyToastT > 0) { rallyToastT -= dt; if (rallyToastT <= 0 && rallyToast) rallyToast.style.display = 'none'; }
    pollBosses();
    syncMul();
    const t = now();
    for (let i = rallies.length - 1; i >= 0; i--) {
      const r = rallies[i];
      if (t >= r.until) { removeRally(i); continue; }
      const age = t - r.born;
      const pulse = 1 + 0.25 * Math.sin(age * 5);
      if (r.group.userData.ring) r.group.userData.ring.scale.setScalar(pulse);
      const fade = Math.min(1, (r.until - t) / 2);
      r.group.traverse((o) => { if (o.material && o.material.opacity != null && o.userData.baseOp == null) o.userData.baseOp = o.material.opacity; if (o.material && o.userData.baseOp != null) o.material.opacity = o.userData.baseOp * fade; });
    }
    uiT -= dt;
    if (uiT <= 0) { uiT = 0.2; renderPill(); refreshButtons(); }
  }

  const api = {
    update,
    range: COOP_RANGE,
    inParty,
    nearbyPartyCount: nearbyCount,
    nearbyParty: () => nearbyParty().map((p) => ({ ...p })),
    xpMultiplier: xpMul,
    partyXpPercent: () => Math.round(nearbyCount() * PARTY_XP_PER_MEMBER * 100),
    pill: () => { const p = document.getElementById('coopPartyPill'); return p && p.style.display !== 'none' ? p.textContent : null; },
    rallies: () => rallies.map((r) => ({ id: r.id, name: r.name, place: r.place, x: r.x, z: r.z, rem: r1(Math.max(0, r.until - now())), mine: r.mine, dist: Math.round(Math.hypot(r.x - player.x, r.z - player.z)) })),
    lastToast: () => lastToast,
    lastShared: () => lastShared,
    stats: () => ({ ...stats }),
    rally,
    registerRallyRenderer,
    nearestPlace,
    // deterministic single-client test helpers (never touch live multiplayer state)
    debug: {
      simulatePeer(opts = {}) {
        const id = opts.id || 'sim' + (simPeers.length + 1);
        const p = { id, name: opts.name || 'Party Ally', x: opts.x != null ? +opts.x : player.x + 6, z: opts.z != null ? +opts.z : player.z + 4, zone: opts.zone || '' };
        const i = simPeers.findIndex((q) => q.id === id); if (i >= 0) simPeers[i] = p; else simPeers.push(p);
        syncMul(); renderPill(); refreshButtons();
        return { peers: simPeers.length, nearby: nearbyCount(), xpMul: xpMul() };
      },
      clearPeers() { simPeers.length = 0; syncMul(); renderPill(); refreshButtons(); return true; },
      incomingKill(opts = {}) {
        const d = { k: 'soc_pkill', id: opts.id || 'simkill' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), key: opts.key || ('e:' + (opts.eid != null ? opts.eid : 'sim')), n: opts.name || 'Sim foe', x: opts.x != null ? +opts.x : player.x + 3, z: opts.z != null ? +opts.z : player.z + 3, xp: opts.xp != null ? +opts.xp : 20, boss: opts.boss || '', eid: opts.eid != null ? String(opts.eid) : '', zn: opts.zone || zoneOf(player.x, player.z), by: opts.by || 'Party Ally' };
        return onPartyKill(d, null, true);
      },
      incomingRally(opts = {}) {
        return onRally({ id: opts.id || 'simrally' + Date.now().toString(36), name: opts.name || 'Party Ally', x: opts.x != null ? +opts.x : player.x + 12, z: opts.z != null ? +opts.z : player.z - 8, place: opts.place || nearestPlace(opts.x != null ? +opts.x : player.x + 12, opts.z != null ? +opts.z : player.z - 8) }, null, true);
      },
      ledger: () => [...ledger.entries()].map(([k, v]) => ({ key: k, ...v })),
    },
  };
  return api;
}
