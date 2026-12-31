// Multiplayer glue (Photon Realtime, relay-only). Design:
//  - every client is authoritative over its own player (movement, HP, quest, death flow) and broadcasts it ~12.5 Hz (+ immediately on attack/dodge/hit/skill/teleport)
//  - the MASTER CLIENT (Photon's room master) simulates every enemy and broadcasts them ~10 Hz; the others render interpolated replicas and send "hit foe X" / "wake foe X" requests to it
//  - enemies target the nearest living player; their hits on a remote player are sent to that player, who applies them with his own i-frames
//  - when the master leaves, Photon elects a new one and its replicas become the simulation (setAuthority(true)), continuing from the last snapshot
import { CFG } from 'sh/config';
import { bus } from 'sh/events';
import { netHooks } from 'sh/enemies';
import { dmgNumber } from 'sh/combat';
import { Net, EV } from 'sh/net';
import { RemotePlayer, Stream, PSTATE, crowdFeet } from 'sh/remote';

const r2 = (v) => Math.round(v * 100) / 100;
const $ = (id) => document.getElementById(id);

export function pickName(qs) {
  let n = (qs.get('name') || '').trim();
  if (!n) { try { n = localStorage.getItem('sh_name') || ''; } catch (e) { n = ''; } }
  if (!n) { n = 'Burden-' + (1000 + Math.floor(Math.random() * 9000)); try { localStorage.setItem('sh_name', n); } catch (e) { /* private mode */ } }
  return n.replace(/[^\w .'\-]/g, '').slice(0, 16) || 'Burden';
}

export class Multiplayer {
  constructor(g) {
    Object.assign(this, g);   // gfx, level, camera, ui, player, foes, tele, quest, death, ctx, qs, getBurden
    const N = CFG.net;
    this.net = new Net(this.qs, { openWorld: !!g.openWorld }); this.net.name = pickName(this.qs);
    this.feet = g.openWorld ? crowdFeet(g.gfx, this.net.maxPlayers) : null;
    this.remotes = new Map(); this.foeStream = new Stream(); this.authority = true;
    this.players = [this.player]; this.ctx.players = this.players; this.ctx.pickTarget = (f) => this.pickTarget(f);
    this.sk = { n: 0, id: 'c1' }; this.lastSent = null; this.lastSendT = 0; this.lastFoeT = 0; this.sc = { x: 0, y: 0, vis: false };
    this.statT = 0; this.chip = $('netstat'); this.joinedOnce = false; this.stats = { sentP: 0, sentF: 0, recvP: 0, recvF: 0, hitsSent: 0, hitsApplied: 0 };
    // In the overworld the optional lunge can be skipped during a dodge.
    // Only an accepted cast should advance the sequence, exactly once.
    bus.on('skillUsed', (d) => {
      if (!this.openWorld) { this.sk.n = (this.sk.n + 1) & 255; this.sk.id = d.id; }
    });
    // open-world casts: remember the real skill id, its target and the enemies it hit, so other clients can draw the same effect
    bus.on('owCombat:skillCast', (d) => {
      if (!this.openWorld || !d) return;
      this.sk.n = (this.sk.n + 1) & 255;
      this.sk.id = d.slot;
      this.sk.real = d.skillId || '';
      this.sk.tx = d.target && Number.isFinite(d.target.x) ? r2(d.target.x) : null;
      this.sk.tz = d.target && Number.isFinite(d.target.z) ? r2(d.target.z) : null;
      this.sk.mk = Array.isArray(d.targets) ? d.targets.map((id) => this.foes.list.find((f) => f.id === id)).filter(Boolean).slice(0, 8).map((f) => [r2(f.x), r2(f.z), r2((f.height || 1.2) * 0.52)]) : [];
    });
    const net = this.net;
    net.onJoined = () => this.onJoined();
    net.onActorJoin = (a) => this.onActorJoin(a);
    net.onActorLeave = (a) => this.onActorLeave(a);
    net.onActorName = (a) => { const r = this.remotes.get(a.actorNr); if (r) r.setName(a.name); };
    net.onMasterChange = (m, old) => this.onMasterChange(m, old);
    net.onOffline = () => this.onOffline();
    net.onEvent = (code, data, nr) => this.onEvent(code, data, nr);
    // hooks used by enemies.js
    netHooks.hit = (f, dmg, fx, fz, kn) => { this.stats.hitsSent++; net.send(EV.MSG, { k: 'hit', f: f.idx, d: dmg, x: r2(fx), z: r2(fz), n: kn || 0 }, 'master'); };
    netHooks.wake = (f, delay, revive) => net.send(EV.MSG, { k: 'wake', f: f.idx, d: delay, r: revive ? 1 : 0 }, 'master');
    netHooks.hitApplied = (f, dmg) => { if (this.remotes.size) net.send(EV.MSG, { k: 'fh', f: f.idx, d: Math.round(dmg), b: this.hitBy || net.myNr }); };
    netHooks.reset = () => this.onResetRequest();
    this.setChip('connecting');
  }

  get active() { return this.net.online; }

  // open-world social layer hook (mmo_social.js): chat, identity, party messages over the same EV.MSG channel
  sendSocial(msg, to) { this.net.send(EV.MSG, msg, to); }

  // open-world enemy sync hook (ow_combat.js): master-authoritative enemy snapshots + hit / debuff / death / hurt messages
  owNet() {
    const mp = this;
    return {
      setFieldCount: n => { mp.fieldCount=n; },
      online: () => mp.net.online,
      isAuthority: () => mp.net.isMaster,
      myNr: () => mp.net.myNr,
      peers: () => mp.remotes.size,
      remotes: () => [...mp.remotes.values()],
      send: (msg, to) => mp.net.send(EV.MSG, msg, to),
      onMsg: null, onAuthority: null, onPeerJoin: null,
    };
  }

  start() { this.net.start(); }

  // ---------------------------------------------------------------- lifecycle
  makeBurden() { const b = this.getBurden(); return b && b.makeInstance ? b.makeInstance() : null; }

  addRemote(a) {
    if (!a || a.actorNr === this.net.myNr || this.remotes.has(a.actorNr)) return this.remotes.get(a && a.actorNr);
    const r = new RemotePlayer({ feet: this.feet, social: this.socialLabels, gfx: this.gfx, level: this.level, ui: this.ui, tele: this.tele, makeBurden: () => this.makeBurden(), onHurt: (rp, d, x, z, k) => this.net.send(EV.MSG, { k: 'hurt', d, x: r2(x), z: r2(z), n: k || 0 }, rp.nr) }, a.actorNr, a.name);
    this.remotes.set(a.actorNr, r); this.players.push(r); return r;
  }
  removeRemote(nr) {
    const r = this.remotes.get(nr); if (!r) return;
    this.remotes.delete(nr); const i = this.players.indexOf(r); if (i > 0) this.players.splice(i, 1);
    for (const f of this.foes.list) if (f.tgt === r) f.tgt = null;
    r.dispose();
  }

  onJoined() {
    const net = this.net;
    for (const a of net.actors()) if (a.actorNr !== net.myNr) this.addRemote(a);
    this.setAuthority(net.isMaster);
    // stand beside the others instead of inside them (only if we have not moved from the spawn yet)
    const p = this.player, sp = this.spawnAt || this.quest.checkpoint;
    if (!this.joinedOnce && Math.hypot(p.x - sp.x, p.z - sp.z) < 0.6) {
      const slot = Math.max(0, [...net.actors()].map((a) => a.actorNr).sort((x, y) => x - y).indexOf(net.myNr));
      const offsX = [0, 1.1, -1.1, 2.2, -2.2][slot % 5], offsZ = Math.floor(slot / 5) * 1.15;
      this.level.moveCircle(p, offsX, offsZ, CFG.player.radius); p._ax = p.x; p._az = p.z;
    }
    this.joinedOnce = true; this.lastSent = null; this.lastMasterAt = performance.now();
    this.sendPlayer(performance.now() / 1000, true);
    this.setChip('online');
  }
  onActorJoin(a) {
    const r = this.addRemote(a); if (r) this.ui.toast((a.name || 'A player') + ' joined');
    this.lastSent = null; this.sendPlayer(performance.now() / 1000, true);
    if (this.authority) this.sendFoes(performance.now() / 1000);
  }
  onActorLeave(a) { const r = this.remotes.get(a.actorNr); if (r) this.ui.toast(r.name + ' left'); this.removeRemote(a.actorNr); }
  noteMasterActivity() { this.lastMasterAt = performance.now(); }
  onMasterChange(m) {
    this.lastMasterAt = performance.now();
    const me = this.net.myNr === m; this.setAuthority(me);
    if (me) { if (!this.openWorld) this.ui.toast('You are now hosting the enemies'); this.sendFoes(performance.now() / 1000); }
  }
  onOffline() {
    for (const nr of [...this.remotes.keys()]) this.removeRemote(nr);
    this.setAuthority(true); this.setChip('offline');
  }
  setAuthority(on) {
    if (on === this.authority && this.authSet) return;
    this.authSet = true; this.authority = on; this.foeStream.reset(); this.foes.setAuthority(on);
  }

  pickTarget(f) {
    let best = null, bd = 1e9, anyP = null, ad = 1e9;
    for (const p of this.players) {
      const d = Math.hypot(p.x - f.x, p.z - f.z);
      if (p.alive) { if (d < bd) { bd = d; best = p; } } else if (d < ad) { ad = d; anyP = p; }
    }
    if (best && f.tgt && f.tgt.alive && this.players.includes(f.tgt) && Math.hypot(f.tgt.x - f.x, f.tgt.z - f.z) < bd + 1.5) return f.tgt;   // sticky: no flip-flopping between two equidistant players
    return best || anyP || this.player;
  }

  onResetRequest() {   // respawned after a death: only reset enemies when nobody else is still fighting
    if (!this.net.online) return false;
    if ([...this.remotes.values()].some((r) => r.alive)) return true;
    if (this.authority) return false;
    this.net.send(EV.MSG, { k: 'reset' }, 'master'); return true;
  }

  // ---------------------------------------------------------------- receive
  onEvent(code, data, nr) {
    if (!data) return;
    const now = performance.now() / 1000;
    if (code === EV.PLAYER) {
      let r = this.remotes.get(nr);
      if (!r) { const a = this.net.client && this.net.client.myRoomActors()[nr]; if (a) r = this.addRemote(a); }
      if (r) {
        if(this.openWorld)r.fieldCount=data.fieldCount??876; // last build before count negotiation
        r.push(data, now);
        this.death?.field?.receive(r, data, now); this.stats.recvP++;
        if(data.v33!==undefined)this.getBurden()?.stylePeer?.(r.rig,data.v33);
        if (data.g19 !== undefined) this.getBurden()?.fitPeer?.(r.rig,data.g19);
      }
    } else if (code === EV.FOES) {
      if (this.openWorld || this.authority || nr !== this.net.masterNr) return;
      this.stats.recvF++; this.foeStream.sample(data.ts, now);
      const F = data.f, L = this.foes.list;
      for (let i = 0; i < F.length && i < L.length; i++) L[i].netPush(data.ts, F[i]);
    } else if (code === EV.MSG) {
      const f = data.f !== undefined ? this.foes.list[data.f] : null;
      switch (data.k) {
        case 'hit':   // a client hit an enemy: the master applies it
          if (this.authority && f) { this.stats.hitsApplied++; this.hitBy = nr; f.takeHit(Math.min(40, +data.d || 0), +data.x, +data.z, +data.n); this.hitBy = 0; }
          break;
        case 'wake': if (this.authority && f) f.wake(+data.d || 0, { allowReviveDead: !!data.r }); break;
        case 'reset':
          if (this.authority && !this.player.alive && ![...this.remotes.values()].some((r) => r.nr !== nr && r.alive)) this.foes.resetLivingNow();
          break;
        case 'hurt': this.player.takeHit(+data.d || 0, +data.x, +data.z, +data.n); break;
        case 'hb':
          if (nr === this.net.masterNr) { this.lastMasterAt = performance.now(); this.hostStats = this.hostStats || { takeovers: 0, hbSent: 0, hbRecv: 0 }; this.hostStats.hbRecv++; }
          break;
        case 'fh': if (f && data.b !== this.net.myNr) dmgNumber(f.x, f.height + 0.1, f.z, String(data.d), 'foe'); break;
        default:
          if (nr === this.net.masterNr && typeof data.k === 'string' && (data.k === 'ow_snap' || data.k.indexOf('ow_b_') === 0 || data.k.indexOf('owb_') === 0)) this.lastMasterAt = performance.now();
          if (typeof data.k === 'string' && data.k.indexOf('soc_') === 0 && this.socialOut) this.socialOut(data, nr);   // open-world social layer (mmo_social.js)
          else if (typeof data.k === 'string' && data.k.indexOf('ow_') === 0 && this.owOut) this.owOut(data, nr);   // open-world enemy sync (ow_combat.js)
          break;
      }
    }
  }

  // ---------------------------------------------------------------- send
  sendPlayer(now, force) {
    const p = this.player;
    const m = { ts: now, x: r2(p.x), z: r2(p.z), y: r2(p.yaw), s: Math.max(0, PSTATE.indexOf(p.state)), h: Math.round(p.hp), m: p.maxHp, a: p.atk.n & 255, i: p.atk.idx, d: p.animN.dodge & 255, n: p.animN.hit & 255, k: this.sk.n, q: this.sk.id, tp: (p.tpN || 0) & 255, sk: this.sk.real || '', tx: this.sk.tx, tz: this.sk.tz, mk: this.sk.mk || [], bw: p.bwNet ? 1 : 0, bf: p.bwNet ? r2(p.bwFrac || 0) : 0 };
    if(this.openWorld && this.fieldCount)m.fieldCount=this.fieldCount;
    // Send appearance on join, on changes, and occasionally for late rigs.
    const appearance=this.getBurden()?.lookCode;
    if(appearance!==undefined&&(force||appearance!==this.sent33||now-this.at33>5)){
      m.v33=appearance;this.sent33=appearance;this.at33=now;
    }
    const code=this.getBurden()?.outfitCode;
    if(code!==undefined&&(force||code!==this.lookSent||now-this.lookAt>5)){
      m.g19=code;this.lookAt=now;this.lookSent=code;
    }
    this.death?.field?.write(m);
    this.lastSent = m; this.lastSendT = now; this.stats.sentP++;
    this.net.send(EV.PLAYER, m);
  }
  discreteChanged() {
    const l = this.lastSent, p = this.player; if (!l) return true;
    return l.a !== (p.atk.n & 255) || l.d !== (p.animN.dodge & 255) || l.n !== (p.animN.hit & 255) || l.k !== this.sk.n || l.tp !== ((p.tpN || 0) & 255) || l.s !== Math.max(0, PSTATE.indexOf(p.state));
  }
  sendFoes(now) {
    // This is the prologue FoeManager protocol. In the overworld the
    // corresponding netPush handlers are no-ops. ow_snap and ow_b_*
    // already carry the enemies, including their casts and hit points.
    if (this.openWorld) return;
    this.lastFoeT = now; this.stats.sentF++;
    this.net.send(EV.FOES, { ts: now, f: this.foes.list.map((f) => f.netState()) });
  }

  // ---------------------------------------------------------------- per frame
  // before the simulation: remote players + replica clocks
  pre(dt) {
    this.poseDt = dt;
    if (!this.net.online) return;
    const now = performance.now() / 1000;
    for (const r of this.remotes.values()) r.update(dt, now, this.ctx);
    if (!this.openWorld && !this.authority) { const rt = this.foeStream.rt(now, CFG.net.interpDelay); for (const f of this.foes.list) f.netRt = rt; }
  }
  present(sight) {
    if (!this.feet) return;
    this.feet.reset();
    for (const r of this.remotes.values()) r.present(this.poseDt, sight);
    this.feet.finish();
  }

  // after the simulation: send, torch for the nearest remote, nameplates, status chip
  post(dt, time) {
    const net = this.net, now = performance.now() / 1000, N = CFG.net, p = this.player;
    this.statT -= dt; if (this.statT <= 0) { this.statT = 0.5; net.checkMaster(); this.setChip(net.status); }
    if (!net.online) { this.gfx.updateTorch2(time, false, 0, 0, 0, 0); return; }
    if (now - this.lastSendT >= 1 / N.sendHz - 0.004 || (this.discreteChanged() && now - this.lastSendT > 0.025)) this.sendPlayer(now);
    if (!this.openWorld && this.authority && this.remotes.size && now - this.lastFoeT >= 1 / N.foeHz - 0.004) this.sendFoes(now);
    // Stalled-host watchdog: master sends lightweight heartbeat; healthy peers elect deterministically after 2.0s silence with 5.0s hysteresis.
    const nowMs = performance.now();
    if (!this.hostStats) this.hostStats = { takeovers: 0, hbSent: 0, hbRecv: 0 };
    if (!this.lastMasterAt) this.lastMasterAt = nowMs;
    if (this.authority && this.remotes.size > 0) {
      if (nowMs - (this.lastHbSent || 0) >= 600) {
        this.lastHbSent = nowMs; this.hostStats.hbSent++;
        net.send(EV.MSG, { k: 'hb', t: Math.round(nowMs) });
      }
    } else if (!this.authority && this.remotes.size > 0 && !document.hidden) {
      const silenceMs = nowMs - this.lastMasterAt;
      if (silenceMs >= 2000 && nowMs - (this.lastTakeoverAt || 0) >= 5000) {
        const cands = net.actors().map((a) => a.actorNr).filter((nr) => nr !== net.masterNr).sort((a, b) => a - b);
        const rank = cands.indexOf(net.myNr);
        if (rank >= 0 && silenceMs >= 2000 + rank * 600) {
          this.lastTakeoverAt = nowMs;
          this.hostStats.takeovers++;
          net.setMasterClient(net.myNr);
        }
      }
    }
    let near = null, nd = 1e9;
    for (const r of this.remotes.values()) { if (!r.have) continue; const d = Math.hypot(r.x - p.x, r.z - p.z); if (d < nd) { nd = d; near = r; } if (!this.socialLabels) r.placeLabel(this.camera, this.ui, this.sc, p.x, p.z); }
    if (near && nd < 30) this.gfx.updateTorch2(time, true, near.x, this.level.terrainY(near.x, near.z), near.z, near.yaw); else this.gfx.updateTorch2(time, false, 0, 0, 0, 0);
  }

  setChip(status) {
    const c = this.chip; if (!c) return;
    const n = this.net.playerCount();
    let t, cls = status;
    if (status === 'online') { t = 'online \u00b7 ' + n + (n === 1 ? ' player' : ' players'); if (this.qs.has('fps') && this.qs.get('fps') !== '0') t += ' \u00b7 ' + Math.round(this.net.rtt()) + 'ms' + (this.authority ? ' \u00b7 host' : ''); }
    else if (status === 'connecting') t = 'connecting\u2026';
    else t = 'offline \u00b7 solo';
    if (c.dataset.t !== t) { c.textContent = t; c.dataset.t = t; }
    c.className = cls;
  }

  hostInfo() {
    const net = this.net, nowMs = performance.now(), hs = this.hostStats || { takeovers: 0, hbSent: 0, hbRecv: 0 };
    return { me: net.myNr, master: net.masterNr, isMaster: net.isMaster, authority: this.authority, peers: this.remotes.size, silenceMs: this.lastMasterAt ? Math.round(nowMs - this.lastMasterAt) : 0, takeovers: hs.takeovers, handoffs: net.handoffCount || 0, hbSent: hs.hbSent, hbRecv: hs.hbRecv };
  }
  // for tests / debugging
  info() {
    const net = this.net, r = [...this.remotes.values()].map((q) => ({ nr: q.nr, name: q.name, x: +q.x.toFixed(2), z: +q.z.toFixed(2), yaw: +q.yaw.toFixed(2), state: q.state, hp: q.hp, clip: q.clip, have: q.have, atkN: q.atk.n, buf: q.buf.length }));
    return { status: net.status, room: net.roomName, maxPlayers: net.maxPlayers, me: net.myNr, master: net.masterNr, isMaster: net.isMaster, authority: this.authority, count: net.playerCount(), remotes: r, name: net.name, stats: this.stats, rtt: net.rtt(), err: net.err, log: net.log.slice(-12),
      foes: this.foes.list.map((f) => ({ i: f.idx, k: f.kind, s: f.state, hp: Math.round(f.hp * 10) / 10, x: +f.x.toFixed(2), z: +f.z.toFixed(2), auth: f.authority, t: f.tgt ? (f.tgt === this.player ? 'me' : f.tgt.nr) : null })) };
  }
}
