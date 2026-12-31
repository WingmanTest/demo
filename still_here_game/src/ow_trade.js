// Still Here idempotent two-phase player-to-player trade engine (SAVE-03).
// Zero visual/DOM changes: pure Photon EV.MSG protocol + bus events for Astra's Phase 20 HUD.
// Rules:
//   - Both peers must be Level >= TRADE_MIN_LEVEL (15).
//   - Bound items (quest, starter, boss/rare drops) cannot be offered or traded.
//   - Two-phase protocol: offer -> both confirm matching offerHash -> commit -> ack.
//   - Idempotent: every trade has a unique tradeId persisted in rpg.tradeLedger.
//     Retried commit packets settle strictly once; disconnects/cancels before dual-confirm roll back cleanly.
import { bus } from 'sh/events';
import { TRADE_MIN_LEVEL, isBound } from 'sh/rpg';

export { TRADE_MIN_LEVEL };

const TRADE_TIMEOUT_MS = 60000;

function canonicalItems(items) {
  return (items || [])
    .filter((x) => x && x.id && Math.floor(+x.qty || 0) > 0)
    .map((x) => ({ id: String(x.id), qty: Math.floor(+x.qty) }))
    .sort((a, b) => a.id.localeCompare(b.id));
}

function hashOffers(aNr, aOffer, bNr, bOffer) {
  const pair = aNr < bNr
    ? [{ nr: aNr, c: aOffer.copper | 0, i: canonicalItems(aOffer.items) }, { nr: bNr, c: bOffer.copper | 0, i: canonicalItems(bOffer.items) }]
    : [{ nr: bNr, c: bOffer.copper | 0, i: canonicalItems(bOffer.items) }, { nr: aNr, c: aOffer.copper | 0, i: canonicalItems(aOffer.items) }];
  return JSON.stringify(pair);
}

export function createTrade({ mp, rpg, social, ui } = {}) {
  const myNr = () => (mp && mp.net ? mp.net.myNr : 0);
  const myName = () => (social && social.getState ? social.getState().name : 'Player');
  const myLevel = () => (rpg && rpg.getLevel ? rpg.getLevel() : 1);
  const send = (msg, to) => { try { if (mp && mp.sendSocial && mp.net && mp.net.online) mp.sendSocial(msg, to); } catch (e) {} };
  const toast = (t) => { try { if (ui && ui.toast) ui.toast(t); } catch (e) {} };

  let active = null; // { tid, peerNr, peerName, state, mine, theirs, rev, myConfirmHash, peerConfirmHash, createdAt, updatedAt }
  const history = [];

  function recordHistory(entry) {
    history.push(entry);
    if (history.length > 40) history.shift();
  }

  function validateOffer(offer) {
    const copper = Math.max(0, Math.floor(+(offer && offer.copper) || 0));
    const items = canonicalItems(offer && offer.items);
    if (myLevel() < TRADE_MIN_LEVEL) return { ok: false, reason: 'level_locked', minLevel: TRADE_MIN_LEVEL };
    if (rpg.getCopper() < copper) return { ok: false, reason: 'insufficient_copper' };
    for (const it of items) {
      if (!rpg.getItem(it.id)) return { ok: false, reason: 'unknown_item', item: it.id };
      if (isBound(it.id)) return { ok: false, reason: 'bound_item', item: it.id };
      const bagEntry = rpg.getInventory().find((x) => x.id === it.id);
      if (!bagEntry || bagEntry.qty < it.qty) return { ok: false, reason: 'insufficient_item', item: it.id };
    }
    return { ok: true, offer: { copper, items } };
  }

  function rollback(reason = 'cancelled', notifyPeer = true) {
    if (!active) return { ok: false, reason: 'no_active_trade' };
    const prev = active;
    if (prev.state === 'settled') return { ok: false, reason: 'already_settled' };
    if (notifyPeer && prev.peerNr) send({ k: 'soc_tr_cancel', tid: prev.tid, r: reason }, prev.peerNr);
    prev.state = 'rolled_back';
    active = null;
    recordHistory({ tid: prev.tid, peerNr: prev.peerNr, state: 'rolled_back', reason, ts: Date.now() });
    try { bus.emit('trade:rolledBack', { tid: prev.tid, peerNr: prev.peerNr, reason }); } catch (e) {}
    return { ok: true, tid: prev.tid, state: 'rolled_back', reason };
  }

  function requestTrade(peerNr) {
    peerNr = +peerNr;
    if (!peerNr || peerNr === myNr()) return { ok: false, reason: 'invalid_peer' };
    if (myLevel() < TRADE_MIN_LEVEL) {
      toast('Trading unlocks at Level ' + TRADE_MIN_LEVEL);
      return { ok: false, reason: 'level_locked', minLevel: TRADE_MIN_LEVEL };
    }
    if (active && active.state !== 'settled' && active.state !== 'rolled_back') return { ok: false, reason: 'trade_in_progress' };
    const tid = 'tr_' + myNr() + '_' + peerNr + '_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    active = {
      tid, peerNr, peerName: social ? social.nameOf(peerNr) : ('Player ' + peerNr),
      state: 'open',
      mine: { copper: 0, items: [] },
      theirs: { copper: 0, items: [] },
      rev: 0,
      myConfirmHash: '',
      peerConfirmHash: '',
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };
    send({ k: 'soc_tr_req', tid, lv: myLevel(), n: myName() }, peerNr);
    try { bus.emit('trade:requested', { tid, peerNr, outgoing: true }); } catch (e) {}
    return { ok: true, tid };
  }

  function setOffer({ copper = 0, items = [] } = {}) {
    if (!active || active.state !== 'open') return { ok: false, reason: 'no_open_trade' };
    const v = validateOffer({ copper, items });
    if (!v.ok) return v;
    active.mine = v.offer;
    active.rev += 1;
    active.myConfirmHash = '';
    active.peerConfirmHash = '';
    active.updatedAt = Date.now();
    send({ k: 'soc_tr_offer', tid: active.tid, c: v.offer.copper, i: v.offer.items, rev: active.rev }, active.peerNr);
    try { bus.emit('trade:updated', getState()); } catch (e) {}
    return { ok: true, tid: active.tid, rev: active.rev, offer: v.offer };
  }

  function currentHash() {
    if (!active) return '';
    return hashOffers(myNr(), active.mine, active.peerNr, active.theirs);
  }

  function commitActive(offerHash) {
    if (!active) return { ok: false, reason: 'no_active_trade' };
    const tid = active.tid, peerNr = active.peerNr;
    const expected = currentHash();
    if (offerHash && offerHash !== expected) {
      return rollback('hash_mismatch', true);
    }
    const res = rpg.applyAtomicTrade({
      tradeId: tid,
      giveCopper: active.mine.copper,
      giveItems: active.mine.items,
      receiveCopper: active.theirs.copper,
      receiveItems: active.theirs.items,
      minLevel: TRADE_MIN_LEVEL,
    });
    if (!res.ok) {
      rollback(res.reason || 'apply_failed', true);
      return res;
    }
    active.state = 'settled';
    const settled = { tid, peerNr, duplicate: !!res.duplicate, mine: active.mine, theirs: active.theirs, ts: Date.now() };
    recordHistory({ ...settled, state: 'settled' });
    send({ k: 'soc_tr_ack', tid, ok: true, dup: !!res.duplicate }, peerNr);
    active = null;
    try { bus.emit('trade:settled', settled); } catch (e) {}
    return { ok: true, tid, duplicate: !!res.duplicate, state: 'settled' };
  }

  function confirmTrade() {
    if (!active || active.state !== 'open') return { ok: false, reason: 'no_open_trade' };
    const v = validateOffer(active.mine);
    if (!v.ok) return v;
    const h = currentHash();
    active.myConfirmHash = h;
    active.updatedAt = Date.now();
    send({ k: 'soc_tr_confirm', tid: active.tid, h }, active.peerNr);
    if (active.peerConfirmHash && active.peerConfirmHash === h) {
      send({ k: 'soc_tr_commit', tid: active.tid, h }, active.peerNr);
      return commitActive(h);
    }
    try { bus.emit('trade:updated', getState()); } catch (e) {}
    return { ok: true, tid: active.tid, waitingPeer: true, offerHash: h };
  }

  // Allow explicit retry of commit message for a tradeId (tests idempotency across packet drops/retries)
  function retryCommit(tid, peerNr, offerHash) {
    if (active && active.tid === tid && active.state === 'open' && active.myConfirmHash && active.peerConfirmHash === active.myConfirmHash) {
      send({ k: 'soc_tr_commit', tid, h: offerHash || active.myConfirmHash }, active.peerNr);
      return commitActive(offerHash || active.myConfirmHash);
    }
    if (rpg.hasTradeSettled(tid)) {
      if (peerNr) send({ k: 'soc_tr_commit', tid, h: offerHash || '' }, peerNr);
      return { ok: true, duplicate: true, tid, state: 'settled' };
    }
    return { ok: false, reason: 'not_committable' };
  }

  function onMsg(d, nr) {
    if (!d || typeof d.k !== 'string' || !d.k.startsWith('soc_tr_')) return;
    const tid = String(d.tid || '');
    switch (d.k) {
      case 'soc_tr_req': {
        if (myLevel() < TRADE_MIN_LEVEL || (d.lv | 0) < TRADE_MIN_LEVEL) {
          send({ k: 'soc_tr_cancel', tid, r: 'level_locked' }, nr);
          return;
        }
        if (active && active.state === 'open' && active.tid !== tid) {
          send({ k: 'soc_tr_cancel', tid, r: 'busy' }, nr);
          return;
        }
        active = {
          tid, peerNr: nr, peerName: String(d.n || (social ? social.nameOf(nr) : ('Player ' + nr))).slice(0, 24),
          state: 'open',
          mine: { copper: 0, items: [] },
          theirs: { copper: 0, items: [] },
          rev: 0,
          myConfirmHash: '',
          peerConfirmHash: '',
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        try { bus.emit('trade:requested', { tid, peerNr: nr, outgoing: false }); } catch (e) {}
        break;
      }
      case 'soc_tr_offer': {
        if (!active || active.tid !== tid || active.peerNr !== nr || active.state !== 'open') return;
        active.theirs = { copper: Math.max(0, Math.floor(+d.c || 0)), items: canonicalItems(d.i) };
        active.myConfirmHash = '';
        active.peerConfirmHash = '';
        active.updatedAt = Date.now();
        try { bus.emit('trade:updated', getState()); } catch (e) {}
        break;
      }
      case 'soc_tr_confirm': {
        if (!active || active.tid !== tid || active.peerNr !== nr || active.state !== 'open') return;
        active.peerConfirmHash = String(d.h || '');
        active.updatedAt = Date.now();
        if (active.myConfirmHash && active.myConfirmHash === active.peerConfirmHash) {
          send({ k: 'soc_tr_commit', tid, h: active.myConfirmHash }, nr);
          commitActive(active.myConfirmHash);
        } else {
          try { bus.emit('trade:updated', getState()); } catch (e) {}
        }
        break;
      }
      case 'soc_tr_commit': {
        if (rpg.hasTradeSettled(tid)) {
          send({ k: 'soc_tr_ack', tid, ok: true, dup: true }, nr);
          return;
        }
        if (!active || active.tid !== tid || active.peerNr !== nr || active.state !== 'open') return;
        if (!active.myConfirmHash || active.myConfirmHash !== String(d.h || '')) {
          rollback('unconfirmed_commit', true);
          return;
        }
        commitActive(String(d.h || ''));
        break;
      }
      case 'soc_tr_cancel': {
        if (active && active.tid === tid && active.peerNr === nr && active.state === 'open') {
          rollback(String(d.r || 'peer_cancelled'), false);
        }
        break;
      }
      case 'soc_tr_ack': {
        // Idempotent ack received; nothing to mutate.
        break;
      }
    }
  }

  // Chain onto mp.socialOut without clobbering earlier listeners
  if (mp) {
    const prev = mp.socialOut;
    mp.socialOut = (d, nr) => {
      try { if (prev) prev(d, nr); } catch (e) {}
      try { onMsg(d, nr); } catch (e) { console.warn('[trade] msg', e); }
    };
  }

  function update() {
    if (!active || active.state !== 'open') return;
    if (Date.now() - active.updatedAt > TRADE_TIMEOUT_MS) { rollback('timeout', true); return; }
    if (mp && mp.remotes && !mp.remotes.has(active.peerNr)) { rollback('peer_disconnected', false); return; }
  }

  function getState() {
    return {
      minLevel: TRADE_MIN_LEVEL,
      unlocked: myLevel() >= TRADE_MIN_LEVEL,
      active: active ? JSON.parse(JSON.stringify(active)) : null,
      history: history.slice(-10),
    };
  }

  return { requestTrade, setOffer, confirmTrade, cancelTrade: (r) => rollback(r || 'cancelled', true), retryCommit, update, getState };
}
