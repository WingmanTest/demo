// Enemies: dormant -> rise -> chase -> telegraphed attack -> recover. The same Foe class runs the easy dead and the intro boss.
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { bus } from 'sh/events';
import { clamp, lerp, dampAngle, smooth, yawOf, rng } from 'sh/util';
import { makeActor } from 'sh/actor';
import { inSector, inCircle, inRect, dmgNumber } from 'sh/combat';

export class Foe {
  constructor(gfx, level, tele, o) {
    this.level = level; this.tele = tele; this.gfx = gfx;
    this.id = o.id; this.kind = o.kind; this.pocket = o.pocket || null;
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

  wake(delay) { if (this.state === 'dormant') { this.state = 'waking'; this.wakeDelay = delay || 0; } }

  takeHit(dmg, fromX, fromZ, knock) {
    if (!this.targetable) return;
    this.hp -= dmg; this.flash = 0.14;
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
    this.cur = pick; this.state = 'windup'; this.st = 0; this.struck = false; this.lastAtk = pick.name;
    this.telegraph = this.tele.create(pick.def);
    this.lockYaw = this.yaw;
  }

  update(dt, ctx) {
    const pl = ctx.player, C = this.C, lvl = this.level;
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
        if (!this.struck && pl.alive && Math.hypot(pl.x - this.x, pl.z - this.z) < this.radius + pl.actor.radius + 0.35) { this.struck = true; pl.takeHit(A.damage, this.x, this.z, A.knock); }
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
    if (A.shape === 'rect') { this.state = 'strike'; this.dashT = 0; this.struck = false; return; }
    let hit = false;
    if (pl.alive) {
      if (A.shape === 'circle') hit = inCircle(this.x, this.z, A.radius, pl.x, pl.z, pl.actor.radius);
      else hit = inSector(this.x, this.z, this.yaw, A.radius, A.arcDeg, pl.x, pl.z, pl.actor.radius);
    }
    if (A.lunge) { this.kx += Math.sin(this.yaw) * A.lunge * 10; this.kz += Math.cos(this.yaw) * A.lunge * 10; }
    if (hit) pl.takeHit(A.damage, this.x, this.z, A.knock);
    if (this.kind === 'boss') { ctx.camera.shake(A.shape === 'circle' ? 0.35 : 0.18, 0.3); }
    this.state = 'recover'; this.st = A.recover;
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
        this.list.push(new Foe(gfx, level, tele, { id: e.id + '_' + i, kind: e.kind === 'boss' ? 'boss' : 'trash', pocket: e.kind === 'pocket' ? e.id : (e.kind === 'boss' ? 'boss' : null), x: s.x, z: s.z, yaw: R() * 6.28, name: e.kind === 'boss' ? CFG.boss.name : 'Stirred pilgrim' }));
      });
    }
    this.boss = this.list.find((f) => f.kind === 'boss');
  }
  update(dt, ctx) {
    for (const f of this.list) f.update(dt, ctx);
    // soft separation so foes don't stack, and so the player can't walk through them
    const L = this.list, pl = ctx.player;
    for (let i = 0; i < L.length; i++) {
      const a = L[i]; if (!a.targetable && a.state !== 'rising') continue;
      for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (!b.targetable && b.state !== 'rising') continue; push(a, b, 0.5, this.level); }
      if (pl.alive && a.targetable) {
        const dx = pl.x - a.x, dz = pl.z - a.z, d = Math.hypot(dx, dz), m = a.radius + pl.actor.radius * 0.85;
        if (d < m && d > 0.001) { const o = (m - d), wp = a.kind === 'boss' ? 0.8 : 0.3; this.level.moveCircle(pl, dx / d * o * wp, dz / d * o * wp, pl.actor.radius); this.level.moveCircle(a, -dx / d * o * (1 - wp), -dz / d * o * (1 - wp), a.radius, true); }
      }
    }
  }
  wakePocket(id) { let n = 0; for (const f of this.list) if (f.pocket === id && f.state === 'dormant') f.wake((n++) * CFG.enemy.wakeStagger); }
  pocketCleared(id) { return this.list.filter((f) => f.pocket === id).every((f) => f.state === 'dead'); }
  trashLeft() { return this.list.filter((f) => f.kind === 'trash' && f.alive).length; }
  trashTotal() { return this.list.filter((f) => f.kind === 'trash').length; }
  engaged(x, z, r) { return this.list.some((f) => (f.state === 'chase' || f.state === 'windup' || f.state === 'recover' || f.state === 'strike') && Math.hypot(f.x - x, f.z - z) < r); }
  dropAggro() { for (const f of this.list) if (f.state === 'windup') { f.dropTelegraph(); f.state = 'idle'; f.cur = null; f.actor.setTint(0, 0, 0); } }
  resetLiving() { for (const f of this.list) if (f.state !== 'dead') f.reset(); }
  nearestAlive(x, z) { let b = null, bd = 1e9; for (const f of this.list) if (f.alive) { const d = Math.hypot(f.x - x, f.z - z); if (d < bd) { bd = d; b = f; } } return b; }
}

function push(a, b, wa, level) {
  const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = a.radius + b.radius;
  if (d < m && d > 0.001) { const o = (m - d) / 2; level.moveCircle(a, -dx / d * o, -dz / d * o, a.radius, true); level.moveCircle(b, dx / d * o, dz / d * o, b.radius, true); }
}
