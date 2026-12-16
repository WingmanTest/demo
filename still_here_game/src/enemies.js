// Enemies: dormant -> rise -> chase -> telegraphed attack -> recover. The same Foe class runs the easy dead and the intro boss.
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { bus } from 'sh/events';
import { clamp, lerp, dampAngle, smooth, yawOf, rng, angDiff } from 'sh/util';
import { makeActor } from 'sh/actor';
import { inSector, inCircle, inRect, dmgNumber } from 'sh/combat';

// Multiplayer hooks (set by mp.js; all null in single player). The master client simulates enemies (authority = true); the others render replicas.
export const netHooks = { hit: null, wake: null, hitApplied: null, reset: null };
export const FOE_STATES = ['dormant', 'waking', 'rising', 'idle', 'chase', 'windup', 'strike', 'recover', 'stagger', 'dead'];
export const FOE_ATKS = ['', 'swipe', 'slam', 'cleave', 'charge'];

export class Foe {
  constructor(gfx, level, tele, o) {
    this.level = level; this.tele = tele; this.gfx = gfx;
    this.id = o.id; this.idx = o.idx || 0; this.kind = o.kind; this.pocket = o.pocket || null;
    const C = o.kind === 'boss' ? CFG.boss : CFG.enemy; this.C = C;
    this.radius = C.radius; this.height = C.height; this.maxHp = C.hp; this.name = o.name || '';
    this.sx = o.x; this.sz = o.z; this.sYaw = o.yaw || 0;
    const boss = o.kind === 'boss';
    this.actor = makeActor(gfx, { radius: C.radius, height: C.height, color: boss ? 0x4a4650 : 0xb0a89a, noseColor: boss ? 0xb23a2a : 0x8f4a3a, noseEmissive: boss ? 0x300a06 : 0x1a0a06, shadow: C.radius * 1.5 });
    if (boss) {
      const gold = gfx.lambert(0xd9a441, { emissive: 0x3a2808 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.07, 6, 14), gold); ring.rotation.x = Math.PI / 2; ring.position.set(0, C.height / 2 + 0.05, 0); ring.frustumCulled = false;
      this.actor.roll.add(ring);
      for (let i = 0; i < 6; i++) {
        const a = i / 6 * Math.PI * 2, sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.42, 4), gold);
        sp.position.set(Math.sin(a) * 0.48, C.height / 2 + 0.27, Math.cos(a) * 0.48); sp.frustumCulled = false; this.actor.roll.add(sp);
      }
    }
    this.authority = true; this.buf = []; this.applied = null; this.netRt = 0; this.hc = 0; this.tgt = null; this.struckSet = new Set();
    this.reset();
  }

  reset() {
    if (this.telegraph) { this.tele.remove(this.telegraph); this.telegraph = null; }
    this.x = this.sx; this.z = this.sz; this.yaw = this.sYaw; this.hp = this.maxHp; this.state = 'dormant'; this.st = 0; this.kx = 0; this.kz = 0;
    this.atkCd = 0.6; this.cur = null; this.flash = 0; this.wakeDelay = 0; this.lastAtk = ''; this.dashT = 0; this.struck = false; this.deadT = 0; this.lockYaw = 0;
    this.actor.root.visible = true; this.actor.setLying(1); this.actor.setTint(0, 0, 0); this.actor.roll.scale.set(1, 1, 1);
    this.pose(0);
  }

  get targetable() { return this.state !== 'dormant' && this.state !== 'rising' && this.state !== 'dead'; }
  get alive() { return this.state !== 'dead'; }
  get awake() { return this.state !== 'dormant' && this.state !== 'dead'; }

  wake(delay) {
    if (!this.authority) { if (this.state === 'dormant' && netHooks.wake) netHooks.wake(this, delay || 0); return; }
    if (this.state === 'dormant') { this.state = 'waking'; this.wakeDelay = delay || 0; }
  }

  takeHit(dmg, fromX, fromZ, knock) {
    if (!this.targetable) return;
    if (!this.authority) {   // replica: the master applies the damage; we only show the cosmetic feedback right away
      this.flash = 0.14; dmgNumber(this.x, this.height + 0.1, this.z, String(Math.round(dmg)), 'foe'); bus.emit('foeHit', { foe: this });
      if (netHooks.hit) netHooks.hit(this, dmg, fromX, fromZ, knock);
      return;
    }
    this.hp -= dmg; this.flash = 0.14; this.hc = (this.hc + 1) & 255;
    if (netHooks.hitApplied) netHooks.hitApplied(this, dmg);
    const dx = this.x - fromX, dz = this.z - fromZ, l = Math.hypot(dx, dz) || 1, k = (knock || 0) * this.C.knockMul * 10;
    this.kx += dx / l * k; this.kz += dz / l * k;
    dmgNumber(this.x, this.height + 0.1, this.z, String(Math.round(dmg)), 'foe');
    bus.emit('foeHit', { foe: this });
    if (this.hp <= 0) { this.die(); return; }
    if (this.C.interruptible && (this.state === 'chase' || this.state === 'windup' || this.state === 'recover' || this.state === 'idle')) {
      this.dropTelegraph(); this.state = 'stagger'; this.st = this.C.staggerTime; this.cur = null;
    }
  }

  die() {
    this.hp = 0; this.dropTelegraph(); this.state = 'dead'; this.deadT = 0; this.actor.setTint(0, 0, 0);
    bus.emit('foeDied', { foe: this });
  }
  dropTelegraph() { if (this.telegraph) { this.tele.remove(this.telegraph); this.telegraph = null; } }

  pose(rise) { // rise 0 = lying, 1 = standing
    this.actor.setLying(1 - smooth(rise));
  }

  pickAttack(dist) {
    if (this.kind !== 'boss') return { name: 'swipe', def: CFG.enemy.attack };
    const A = CFG.boss.attacks, opts = [];
    for (const k of Object.keys(A)) if (dist >= A[k].minDist && dist <= A[k].maxDist && k !== this.lastAtk) opts.push(k);
    if (!opts.length) for (const k of Object.keys(A)) if (dist >= A[k].minDist && dist <= A[k].maxDist) opts.push(k);
    if (!opts.length) return null;
    const k = opts[Math.floor(Math.random() * opts.length)]; return { name: k, def: A[k] };
  }

  beginAttack(pl, pick) {
    this.cur = pick; this.state = 'windup'; this.st = 0; this.struck = false; this.struckSet = new Set(); this.lastAtk = pick.name;
    this.telegraph = this.tele.create(pick.def);
    this.lockYaw = this.yaw;
  }

  update(dt, ctx) {
    if (!this.authority) { this.updateReplica(dt, ctx); return; }
    const pl = ctx.pickTarget ? ctx.pickTarget(this) : ctx.player, C = this.C, lvl = this.level; this.tgt = pl;
    const dx = pl.x - this.x, dz = pl.z - this.z, dist = Math.hypot(dx, dz);
    this.flash -= dt;
    const aware = pl.alive;
    switch (this.state) {
      case 'dormant':
        if (aware && dist < C.wakeRadius) this.wake(0);
        break;
      case 'waking':
        this.wakeDelay -= dt; if (this.wakeDelay <= 0) { this.state = 'rising'; this.st = 0; bus.emit('foeWoke', { foe: this }); }
        break;
      case 'rising':
        this.st += dt; this.pose(this.st / C.riseTime); this.yaw = dampAngle(this.yaw, yawOf(dx, dz), 3, dt);
        if (this.st >= C.riseTime) { this.state = 'chase'; this.atkCd = 0.5; }
        break;
      case 'idle':
        this.yaw = dampAngle(this.yaw, yawOf(dx, dz), 4, dt);
        if (aware && dist < 18) this.state = 'chase';
        break;
      case 'chase': {
        if (!aware) { this.state = 'idle'; break; }
        this.atkCd -= dt;
        this.yaw = dampAngle(this.yaw, yawOf(dx, dz), C.turnRate, dt);
        const pick = this.atkCd <= 0 ? this.pickAttack(dist - pl.actor.radius * 0) : null;
        const startRange = this.kind === 'boss' ? 0 : C.attackStartRange;
        if (pick && (this.kind === 'boss' || dist <= startRange + this.radius * 0.3)) { this.beginAttack(pl, pick); break; }
        const stopAt = this.kind === 'boss' ? 2.4 : C.attackRange * 0.75;
        if (dist > stopAt) { const s = C.speed; lvl.moveCircle(this, dx / dist * s * dt, dz / dist * s * dt, this.radius, true); }
        break;
      }
      case 'windup': {
        const A = this.cur.def; this.st += dt; const p = clamp(this.st / A.windup, 0, 1);
        if (p < 0.6) { this.yaw = dampAngle(this.yaw, yawOf(dx, dz), C.turnRate * 0.8, dt); this.lockYaw = this.yaw; } else this.yaw = this.lockYaw;
        this.telegraph.set(this.x, this.z, this.yaw, p);
        this.actor.setTint(0.35 * p, 0.04 * p, 0.02 * p);
        if (this.st >= A.windup) this.strike(ctx);
        break;
      }
      case 'strike': { // boss charge dash (other attacks resolve instantly in strike())
        this.dashT += dt; const A = this.cur.def;
        const sp = A.length / A.dashTime;
        lvl.moveCircle(this, Math.sin(this.yaw) * sp * dt, Math.cos(this.yaw) * sp * dt, this.radius, true);
        for (const q of (ctx.players || [pl])) if (!this.struckSet.has(q) && q.alive && Math.hypot(q.x - this.x, q.z - this.z) < this.radius + q.actor.radius + 0.35) { this.struckSet.add(q); q.takeHit(A.damage, this.x, this.z, A.knock); }
        if (this.dashT >= A.dashTime) { this.state = 'recover'; this.st = A.recover; ctx.camera.shake(0.12, 0.2); }
        break;
      }
      case 'recover':
        this.st -= dt; this.actor.setTint(0, 0, 0);
        if (this.st <= 0) { this.state = 'chase'; this.atkCd = this.kind === 'boss' ? C.cooldown : C.cooldown; }
        break;
      case 'stagger':
        this.st -= dt; if (this.st <= 0) { this.state = 'chase'; this.atkCd = 0.4; }
        break;
      case 'dead':
        this.deadT += dt; break;
    }
    // knockback glide
    if (this.state !== 'dead' && this.state !== 'dormant' && this.state !== 'strike') {
      const kd = Math.exp(-10 * dt); this.kx *= kd; this.kz *= kd;
      if (Math.abs(this.kx) + Math.abs(this.kz) > 0.05) lvl.moveCircle(this, this.kx * dt, this.kz * dt, this.radius, true);
    }
    this.visuals(dt);
  }

  strike(ctx) {
    const A = this.cur.def, pl = ctx.player;
    this.dropTelegraph(); this.actor.setTint(0, 0, 0);
    if (A.shape === 'rect') { this.state = 'strike'; this.dashT = 0; this.struck = false; this.struckSet = new Set(); return; }
    const victims = [];
    for (const q of (ctx.players || [pl])) {
      if (!q.alive) continue;
      const hit = A.shape === 'circle' ? inCircle(this.x, this.z, A.radius, q.x, q.z, q.actor.radius) : inSector(this.x, this.z, this.yaw, A.radius, A.arcDeg, q.x, q.z, q.actor.radius);
      if (hit) victims.push(q);
    }
    if (A.lunge) { this.kx += Math.sin(this.yaw) * A.lunge * 10; this.kz += Math.cos(this.yaw) * A.lunge * 10; }
    for (const q of victims) q.takeHit(A.damage, this.x, this.z, A.knock);
    if (this.kind === 'boss') { ctx.camera.shake(A.shape === 'circle' ? 0.35 : 0.18, 0.3); }
    this.state = 'recover'; this.st = A.recover;
  }

  // ---------------------------------------------------------------- multiplayer
  // wire format of one enemy: [x, z, yaw, hp, stateIdx, st, atkIdx, hitCounter] (the master sends it ~10 Hz)
  netState() {
    const r2 = (v) => Math.round(v * 100) / 100;
    return [r2(this.x), r2(this.z), r2(this.yaw), Math.round(this.hp * 10) / 10, FOE_STATES.indexOf(this.state), r2(this.st || 0), this.cur ? FOE_ATKS.indexOf(this.cur.name) : 0, this.hc];
  }
  netPush(t, a) { this.buf.push({ t, x: a[0], z: a[1], yaw: a[2], hp: a[3], s: a[4], st: a[5], k: a[6], hc: a[7] }); if (this.buf.length > 40) this.buf.shift(); }
  attackDef(name) { return { name, def: name === 'swipe' ? CFG.enemy.attack : CFG.boss.attacks[name] }; }

  // authority true = this client simulates it (master); false = replica driven by the master's snapshots
  setAuthority(on) {
    if (on === this.authority) return;
    if (on) {   // host migration: continue from the last replicated state
      this.authority = true; this.buf.length = 0; this.applied = null;
      if (this.state === 'waking') { this.state = 'rising'; this.st = 0; }
      this.atkCd = 0.5; this.struckSet = new Set(); this.lockYaw = this.yaw; this.dashT = 0; this.kx = this.kz = 0; this.wakeDelay = 0;
      if (this.state === 'windup') { if (!this.cur) { this.state = 'chase'; this.dropTelegraph(); } else if (!this.telegraph) this.telegraph = this.tele.create(this.cur.def); }
    } else {
      this.authority = false; this.dropTelegraph(); this.reset(); this.buf.length = 0; this.applied = null; this.cur = null; this.hc = 0;
    }
  }

  applyNet(a, ctx) {
    const first = !this.applied, prev = this.state; this.applied = a;
    const ns = FOE_STATES[a.s] || 'dormant';
    this.hp = a.hp; this.st = a.st;
    if (!first && a.hc !== this.hc) { this.flash = 0.14; bus.emit('foeHit', { foe: this }); }
    this.hc = a.hc;
    if (ns === prev && !first) return;
    if (prev === 'windup') { this.dropTelegraph(); this.actor.setTint(0, 0, 0); }
    this.state = ns;
    const nm = FOE_ATKS[a.k]; if (nm) this.cur = this.attackDef(nm);
    if (ns === 'dead') { this.dropTelegraph(); this.actor.setTint(0, 0, 0); this.deadT = first ? 9 : 0; this.hp = 0; if (!first) bus.emit('foeDied', { foe: this }); }
    else if (!first) {
      if (ns === 'rising' && prev !== 'rising') bus.emit('foeWoke', { foe: this });
      if (ns === 'recover' && prev === 'windup' && this.kind === 'boss' && ctx && Math.hypot(ctx.player.x - this.x, ctx.player.z - this.z) < 14 && this.cur) ctx.camera.shake(this.cur.def.shape === 'circle' ? 0.35 : 0.18, 0.3);
      if (ns === 'recover' && prev === 'strike' && ctx) ctx.camera.shake(0.12, 0.2);
    }
  }

  updateReplica(dt, ctx) {
    const buf = this.buf, rt = this.netRt;
    if (buf.length) {
      let i = buf.length - 1; while (i > 0 && buf[i].t > rt) i--;
      const a = buf[i], b = buf[i + 1];
      if (a !== this.applied) this.applyNet(a, ctx);
      if (b && rt > a.t && b.t > a.t && Math.hypot(b.x - a.x, b.z - a.z) < 6) { const k = clamp((rt - a.t) / (b.t - a.t), 0, 1); this.x = lerp(a.x, b.x, k); this.z = lerp(a.z, b.z, k); this.yaw = a.yaw + angDiff(a.yaw, b.yaw) * k; }
      else { this.x = a.x; this.z = a.z; this.yaw = a.yaw; }
      if (this.state === 'rising' || this.state === 'windup') this.st = a.st + Math.max(0, rt - a.t);
      while (buf.length > 3 && buf[1].t < rt - 0.4) buf.shift();
    }
    this.flash -= dt;
    if (this.state === 'rising') this.pose(this.st / this.C.riseTime);
    else if (this.state === 'windup' && this.cur) {
      const A = this.cur.def, p = clamp(this.st / A.windup, 0, 1);
      if (!this.telegraph) this.telegraph = this.tele.create(A);
      this.telegraph.set(this.x, this.z, this.yaw, p); this.actor.setTint(0.35 * p, 0.04 * p, 0.02 * p);
    } else if (this.state === 'dead') this.deadT += dt;
    this.visuals(dt);
  }

  visuals(dt) {
    const A = this.actor, y = this.level.terrainY(this.x, this.z);
    if (this.state === 'dead') {
      const t = clamp(this.deadT / 0.5, 0, 1); A.setLying(smooth(t)); A.setFlash(0);
      A.mat.color.setScalar(lerp(1, 0.55, t));
      A.shadow.visible = false;
    } else if (this.state !== 'dormant' && this.state !== 'rising' && this.state !== 'waking') A.setLying(0);
    if (this.state === 'dormant' || this.state === 'waking') A.setLying(1);
    if (this.state !== 'dead') A.setFlash(this.flash > 0 ? 0.8 * this.flash / 0.14 : 0);
    if (this.state === 'windup') { const p = this.st / this.cur.def.windup; A.roll.position.y = this.height / 2 + Math.sin(p * 18) * 0.02; A.roll.rotation.x = -0.25 * p; }
    else if (this.state === 'chase') { A.roll.position.y = this.height / 2 + Math.sin(performance.now() / 150 + this.sx) * 0.04; A.roll.rotation.x = 0.12; }
    else { A.roll.rotation.x = 0; A.roll.position.y = this.height / 2; }
    A.place(this.x, y, this.z, this.yaw);
  }
}

export class FoeManager {
  constructor(gfx, level, tele) {
    this.list = []; this.level = level;
    const R = rng(5);
    for (const e of level.data.encounters) {
      e.spawns.forEach((s, i) => {
        this.list.push(new Foe(gfx, level, tele, { idx: this.list.length, id: e.id + '_' + i, kind: e.kind === 'boss' ? 'boss' : 'trash', pocket: e.kind === 'pocket' ? e.id : (e.kind === 'boss' ? 'boss' : null), x: s.x, z: s.z, yaw: R() * 6.28, name: e.kind === 'boss' ? CFG.boss.name : 'Stirred pilgrim' }));
      });
    }
    this.boss = this.list.find((f) => f.kind === 'boss');
  }
  update(dt, ctx) {
    const pl = ctx.player;
    // v15: dormant foes far beyond the fog/draw range skip their per-frame update (they can't wake from there anyway)
    for (const f of this.list) { if (f.state === 'dormant' && pl && Math.abs(f.z - pl.z) > 60) { if (f.actor.root.visible) f.actor.root.visible = false; continue; } if (!f.actor.root.visible && f.state !== 'dead') f.actor.root.visible = true; f.update(dt, ctx); }
    // soft separation so foes don't stack, and so the player can't walk through them
    const L = this.list;
    for (let i = 0; i < L.length; i++) {
      const a = L[i]; if (!a.targetable && a.state !== 'rising') continue;
      for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (!b.targetable && b.state !== 'rising') continue; if (a.authority && b.authority) push(a, b, 0.5, this.level); }
      if (pl.alive && a.targetable) {
        const dx = pl.x - a.x, dz = pl.z - a.z, d = Math.hypot(dx, dz), m = a.radius + pl.actor.radius * 0.85;
        if (d < m && d > 0.001) { const o = (m - d), wp = a.authority ? (a.kind === 'boss' ? 0.8 : 0.3) : 1; this.level.moveCircle(pl, dx / d * o * wp, dz / d * o * wp, pl.actor.radius); if (a.authority) this.level.moveCircle(a, -dx / d * o * (1 - wp), -dz / d * o * (1 - wp), a.radius, true); }
      }
    }
  }
  wakePocket(id) { let n = 0; for (const f of this.list) if (f.pocket === id && f.state === 'dormant') f.wake((n++) * CFG.enemy.wakeStagger); }
  pocketCleared(id) { return this.list.filter((f) => f.pocket === id).every((f) => f.state === 'dead'); }
  trashLeft() { return this.list.filter((f) => f.kind === 'trash' && f.alive).length; }
  trashTotal() { return this.list.filter((f) => f.kind === 'trash').length; }
  engaged(x, z, r) { return this.list.some((f) => (f.state === 'chase' || f.state === 'windup' || f.state === 'recover' || f.state === 'strike') && Math.hypot(f.x - x, f.z - z) < r); }
  dropAggro() { for (const f of this.list) if (f.authority && f.state === 'windup' && (!f.tgt || !this.localPlayer || f.tgt === this.localPlayer)) { f.dropTelegraph(); f.state = 'idle'; f.cur = null; f.actor.setTint(0, 0, 0); } }
  resetLiving() { if (netHooks.reset && netHooks.reset()) return; this.resetLivingNow(); }
  resetLivingNow() { for (const f of this.list) if (f.authority && f.state !== 'dead') f.reset(); }
  setAuthority(on) { for (const f of this.list) f.setAuthority(on); }
  nearestAlive(x, z) { let b = null, bd = 1e9; for (const f of this.list) if (f.alive) { const d = Math.hypot(f.x - x, f.z - z); if (d < bd) { bd = d; b = f; } } return b; }
}

function push(a, b, wa, level) {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = a.radius + b.radius;
  if (d < m && d > 0.001) { const o = (m - d) / 2; level.moveCircle(a, -dx / d * o, -dz / d * o, a.radius, true); level.moveCircle(b, dx / d * o, dz / d * o, b.radius, true); }
}
