// The player: analog movement, melee combo, gesture dodge roll with i-frames, Last Stand (stay down, no movement).
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { bus } from 'sh/events';
import { clamp, lerp, damp, dampAngle, smooth, yawOf, angDiff } from 'sh/util';
import { makeActor } from 'sh/actor';
import { inSector, dmgNumber } from 'sh/combat';
import { pickClip } from 'sh/burden';

export class Player {
  constructor(gfx, level, tele, opts) {
    this.cfg = CFG.player; this.level = level; this.tele = tele; this.god = !!(opts && opts.god);
    const P = this.cfg;
    this.actor = makeActor(gfx, { radius: P.radius, height: P.height, color: 0xb9b2a0, noseColor: 0xc99a4a, noseEmissive: 0x241a08, shadow: 0.75 });
    // placeholder hammer: handle + head on a shoulder pivot (swings during attacks)
    this.weapon = new THREE.Group(); this.actor.roll.add(this.weapon); this.weapon.position.set(0.5, P.height * 0.2, 0); // shoulder height (the roll pivot is mid-body)
    const wm = gfx.lambert(0x6a5a44), hm = gfx.lambert(0x8d8d92);
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.09, 1.0), wm); handle.position.z = 0.5; handle.frustumCulled = false;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.3, 0.36), hm); head.position.z = 1.0; head.frustumCulled = false;
    this.weapon.add(handle, head); this.weaponRest = -1.15; this.weapon.rotation.x = this.weaponRest;
    this.x = -2.6; this.z = 3.9; this.yaw = Math.PI; this.kx = 0; this.kz = 0;
    this.maxHp = P.hp; this.hp = P.hp; this.state = 'normal'; this.locked = false;
    this.dodgeEl = 99; this.dodgeCd = 0; this.ddx = 0; this.ddz = -1; this.invuln = 0; this.flash = 0;
    this.atk = { n: 0, active: false, t: 0, idx: -1, hitDone: true, buffer: 0, comboT: 0, stats: null };
    this.encumbered = false; this.sinceHurt = 99; this.skillCd = {}; this.speedFrac = 0; this.stride = 0; this.lie = 0; this.time = 0; this.hitStop = 0;
    this.moveDirX = 0; this.moveDirZ = -1; this.slowMul = 1;
    this.reachBonus = 0; this.moveSpeedMul = 1; this.swingSpeedMul = 1; this.dodgeCdMul = 1; this.regenMul = 1;
    this.worldBuffMoveMul = 1; this.worldBuffDodgeMul = 1; this.worldBuffRegenMul = 1;   // shrine / campfire timed buffs (ow_shrines.js)
    // auto-attack (basic swings fire on their own while a hostile is in melee reach; see tickAutoAttack)
    this.auto = { on: false, target: null, cd: 0, hold: 0, swings: 0, skills: 0, weaves: 0, away: false };
    // Burden animation state (rig is null until the model loads; the capsule is the fallback)
    this.rig = null; this.animN = { dodge: 0, hit: 0 }; this.gspeed = 0; this.hitReact = 0; this.locoMode = 'idle'; this.animKey = ''; this._ax = this.x; this._az = this.z; this.animLog = [];
  }

  attachBurden(b) {
    this.rig = b; this.actor.attachModel(b.root, b.mats); this.weapon.visible = false;
    b.animator.onHit = (name) => { this.lastAnimHit = { name, t: this.time, atkT: this.atk.t, n: this.atk.n }; };
  }

  get dodging() { return this.dodgeEl < P_DODGE().time; }
  get iframes() { return this.dodgeEl < P_DODGE().iframes; }
  get downed() { return this.state === 'downed'; }
  get alive() { return this.state === 'normal'; }

  teleport(x, z, yaw) { this.tpN = (this.tpN || 0) + 1; this.x = x; this.z = z; this._ax = x; this._az = z; if (yaw !== undefined) this.yaw = yaw; this.kx = this.kz = 0; }
  fullRestore() {
    this.tpN = (this.tpN || 0) + 1; this.hp = this.maxHp; this.state = 'normal'; this.invuln = 0.8; this.atk.active = false; this.atk.comboT = 0; this.dodgeEl = 99; this.dodgeCd = 0; this.flash = 0; this.sinceHurt = 99;
  }
  setDowned(on) { this.state = on ? 'downed' : 'normal'; if (on) { this.atk.active = false; this.dodgeEl = 99; this.kx = this.kz = 0; } }
  impulse(dist, dx, dz) { const l = Math.hypot(dx, dz) || 1; this.kx += dx / l * dist * 10; this.kz += dz / l * dist * 10; }

  pressAttack(ctx) {
    if (!this.alive || this.locked) return;
    if (this.dodging) { this.atk.buffer = this.cfg.attack.buffer; return; }
    if (this.atk.active) { this.atk.buffer = this.cfg.attack.buffer; return; }
    this.startAttack(ctx);
  }
  pressDodge(dx, dz) {
    if (!this.alive || this.locked || this.encumbered || this.dodgeCd > 0 || this.dodging) return false;
    const D = this.cfg.dodge;
    let l = Math.hypot(dx, dz);
    if (l < 0.01) { dx = this.moveDirX; dz = this.moveDirZ; l = Math.hypot(dx, dz); if (l < 0.01) { dx = Math.sin(this.yaw); dz = Math.cos(this.yaw); l = 1; } }
    this.ddx = dx / l; this.ddz = dz / l; this.dodgeEl = 0; this.dodgeCd = D.cooldown * (this.dodgeCdMul || 1) * (this.worldBuffDodgeMul || 1); this.atk.active = false; this.atk.buffer = 0; this.animN.dodge++;
    this.yaw = yawOf(this.ddx, this.ddz); bus.emit('dodge', { x: this.x, z: this.z });
    return true;
  }

  startAttack(ctx) {
    const A = this.cfg.attack, a = this.atk, T = CFG.targeting;
    a.idx = a.comboT > 0 ? (a.idx + 1) % A.combo.length : 0;
    const s = A.combo[a.idx]; a.stats = s; a.t = 0; a.hitDone = false; a.active = true; a.buffer = 0; a.n++; a.auto = false;
    // AUTO-TARGET: snap to the best enemy (instant turn + gap-close lunge); no enemy -> face the stick / keep facing
    const snap = ctx && ctx.targeting ? ctx.targeting.snapForAction(this, s.range + (this.reachBonus || 0), T.gapClose, ctx.input) : { target: null };
    a.snapTarget = snap.target;
    if (!snap.target && this.speedFrac > 0.1) this.yaw = Math.atan2(this.moveDirX, this.moveDirZ);
    if (!this.encumbered && !snap.closed && !snap.inReach) this.impulse(s.lunge, Math.sin(this.yaw), Math.cos(this.yaw));
    bus.emit('swing', { idx: a.idx });
  }

  // skill slots (c1, c2, c3, ult): same targeting hook as the basic attack. Real kits plug in through CFG.skills[id].run
  useSkill(id, ctx, showArc = true) {
    const def = CFG.skills[id]; if (!def || !this.alive || this.locked || this.dodging) return false;
    if ((this.skillCd[id] || 0) > 0) return false;
    this.skillCd[id] = def.cooldown;
    const snap = ctx && ctx.targeting ? ctx.targeting.snapForAction(this, def.reach, def.gapClose, ctx.input) : { target: null };
    if (!snap.target && this.speedFrac > 0.1) this.yaw = Math.atan2(this.moveDirX, this.moveDirZ);
    if (showArc) this.tele.flashArc(this.x, this.z, this.yaw, def.reach, 90);
    bus.emit('skillUsed', { id, def, target: snap.target });
    if (def.run) def.run(this, ctx, snap.target);
    this.onSkillTap();
    return true;
  }

  // A weapon / class skill was tapped: it fires right away (skills never wait on the swing), the basic swing's recovery
  // is cut short so the skill weaves in, and auto-attack resumes by itself once the skill's short beat is over.
  onSkillTap() {
    const A = this.auto, a = this.atk; A.skills++;
    if (a.active && a.auto && a.hitDone) { a.active = false; a.comboT = this.cfg.attack.comboReset; A.weaves++; }
    A.hold = Math.max(A.hold, 0.3);
    A.on = true;
  }

  // Auto-attack: nearest alive targetable hostile within melee reach (edge distance). Starts when the player closes into
  // reach, taps a skill, or trades hits; keeps going while something stays in reach; stops out of reach, while dodging,
  // while steering away to disengage, when dead / locked / in dialogue, or once the enemies are cleared.
  tickAutoAttack(dt, input, ctx) {
    const A = this.auto, a = this.atk;
    A.cd = Math.max(0, A.cd - dt); A.hold = Math.max(0, A.hold - dt);
    const blocked = !this.alive || this.rescuing || this.locked || window.__introActive || (ctx && ctx.ui && ctx.ui.dialogueOpen);
    const list = ctx && ctx.foes && ctx.foes.list;
    if (blocked || !list) { A.target = null; if (blocked) A.on = false; return; }
    const reach = this.cfg.attack.combo[0].range + 0.35 + (this.reachBonus || 0);
    let best = null, bd = Infinity;
    const lock = ctx.targeting && ctx.targeting.locked ? ctx.targeting.current : null;
    for (const f of list) {
      if (!f || !f.targetable || f.alive === false) continue;
      const d = Math.hypot(f.x - this.x, f.z - this.z) - (f.radius || 0.4);
      if (d < bd) { bd = d; best = f; }
    }
    if (lock && lock.targetable && lock.alive !== false) { const d = Math.hypot(lock.x - this.x, lock.z - this.z) - (lock.radius || 0.4); if (d <= reach) { best = lock; bd = d; } }
    if (!best || bd > reach) { A.target = null; if (!best || bd > reach + 4) A.on = false; return; }
    // steering away from the target (stick pushed away) = disengaging: hold the swings until the player stops or turns back
    let away = false;
    if (input && input.move && input.move.mag > 0.3) {
      const dx = best.x - this.x, dz = best.z - this.z, l = Math.hypot(dx, dz) || 1;
      away = (input.move.x * dx + input.move.y * dz) / l < -0.35;
    }
    A.away = away; A.target = best;
    if (away || this.dodging || a.active || A.hold > 0 || A.cd > 0) return;
    A.on = true;
    this.startAutoAttack(best);
  }

  startAutoAttack(target) {
    const A = this.cfg.attack, a = this.atk;
    a.idx = a.comboT > 0 ? (a.idx + 1) % A.combo.length : 0;
    const s = A.combo[a.idx]; a.stats = s; a.t = 0; a.hitDone = false; a.active = true; a.buffer = 0; a.n++; a.auto = true;
    a.snapTarget = target;   // hit leniency on the auto target, same as a snapped manual swing
    this.auto.swings++;
    bus.emit('swing', { idx: a.idx, auto: true });
  }

  // returns true if hit
  takeHit(dmg, fromX, fromZ, knock) {
    if (!this.alive) return false;
    if (this.iframes || this.invuln > 0) return false;
    this.invuln = this.cfg.hitInvuln; this.flash = 0.18; this.sinceHurt = 0; this.hitReact = 0.36; this.animN.hit++;
    if (!this.god) this.hp = Math.max(0, this.hp - dmg);
    this.impulse(knock !== undefined ? Math.min(knock, 2.2) * 0.6 : this.cfg.hitKnock, this.x - fromX, this.z - fromZ);
    dmgNumber(this.x, this.cfg.height + 0.2, this.z, this.god ? 'god' : String(Math.round(dmg)), 'player');
    bus.emit('playerHit', { dmg });
    if (this.hp <= 0) bus.emit('playerZeroHp');
    return true;
  }

  forceKill() { this.hp = 0; this.invuln = 0; if (this.state === 'normal') bus.emit('playerZeroHp'); }

  update(dt, input, ctx) {
    const P = this.cfg, A = P.attack, D = P.dodge;
    this.time += dt; for (const k in this.skillCd) this.skillCd[k] = Math.max(0, this.skillCd[k] - dt); this.dodgeCd -= dt; this.invuln -= dt; this.flash -= dt; this.sinceHurt += dt;
    if (this.dodgeEl < D.time) this.dodgeEl += dt; else this.dodgeEl = Math.max(this.dodgeEl, D.time);
    const a = this.atk;
    if (!a.active && a.comboT > 0) a.comboT -= dt;
    a.buffer -= dt;
    this.tickAutoAttack(dt, input, ctx);

    // ---- intent ----
    let mx = 0, mz = 0, m = 0;
    if (!this.locked && this.state !== 'downed' && input) { mx = input.move.x; mz = input.move.y; m = input.move.mag; }
    if (m > 0.01) { this.moveDirX = mx / m; this.moveDirZ = mz / m; }
    this.steerMag = m;
    let speed = 0;
    if (m > 0.01) {   // (downed: m is forced to 0 above, so no movement at all)
      if (this.encumbered && m > P.walkStick) speed = P.walkSpeed;
      else if (m <= P.walkStick) speed = P.walkSpeed * Math.max(0.4, m / P.walkStick);
      else speed = lerp(P.walkSpeed, P.runSpeed, smooth((m - P.walkStick) / (P.runStick - P.walkStick)));
      if (this.slowMul > 0 && this.slowMul < 1) speed *= this.slowMul;
      if (this.moveSpeedMul && this.moveSpeedMul !== 1) speed *= this.moveSpeedMul;
      if (this.worldBuffMoveMul && this.worldBuffMoveMul !== 1) speed *= this.worldBuffMoveMul;
      if (this.encumbered) speed = Math.min(speed, P.walkSpeed);
    }

    // ---- attack timeline ----
    if (a.active) {
      a.t += dt * (this.swingSpeedMul || 1);
      if (!a.hitDone && a.t >= a.stats.hitAt) { a.hitDone = true; this.resolveSwing(ctx); }
      if (a.t >= a.stats.time) { a.active = false; a.comboT = A.comboReset; if (a.buffer > 0 && this.alive && !this.locked) this.startAttack(ctx); }
    } else if (a.buffer > 0 && this.alive && !this.dodging && !this.locked) this.startAttack(ctx);

    // ---- velocity ----
    let vx = 0, vz = 0;
    if (this.dodging) {
      const p = this.dodgeEl / D.time, s = D.speed * (1 - 0.45 * p * p);
      vx = this.ddx * s; vz = this.ddz * s;
    } else if (!this.locked) {
      // Movement priority over auto-attack: while the player is steering (stick held), an auto-attack swing never slows
      // or roots the movement, so kiting / pulling / running away keeps full speed. Standing still, and manual swings, keep moveMul.
      const steering = m > 0.01;
      let mul = a.active && !(a.auto && steering) ? A.moveMul : 1;
      vx = mx / (m || 1) * speed * mul; vz = mz / (m || 1) * speed * mul;
      if (m <= 0.01) { vx = 0; vz = 0; }
    }
    this.speedFrac = clamp(Math.hypot(vx, vz) / P.runSpeed, 0, 1);
    const kd = Math.exp(-10 * dt); this.kx *= kd; this.kz *= kd;
    this.level.moveCircle(this, (vx + this.kx) * dt, (vz + this.kz) * dt, P.radius);

    // facing
    const autoSteer = a.active && a.auto && m > 0.01;   // steering through an auto swing: face where you move, no turn-lock
    if (!this.dodging && (!a.active || autoSteer) && Math.hypot(vx, vz) > 0.15 && this.state !== 'dead') this.yaw = dampAngle(this.yaw, Math.atan2(vx, vz), P.turnRate, dt);
    if (a.active && Math.hypot(vx, vz) > 0.3) { /* keep the aimed facing during a swing */ }
    // auto-attack swings turn smoothly toward their target (not while dodging or steering away to disengage)
    { const t = a.active && a.auto ? a.snapTarget : (!a.active && this.auto.target && this.auto.on ? this.auto.target : null);
      if (t && t.targetable && !this.dodging && !this.auto.away && this.state === 'normal' && m <= 0.01 && !(Math.hypot(vx, vz) > 0.3)) this.yaw = dampAngle(this.yaw, Math.atan2(t.x - this.x, t.z - this.z), 14, dt); }

    // out-of-combat regen (alive only)
    if (this.state === 'normal' && this.sinceHurt > P.regen.delay && this.hp < this.maxHp && !(ctx && ctx.foes && ctx.foes.engaged(this.x, this.z, 11))) this.hp = Math.min(this.maxHp, this.hp + P.regen.perSec * (this.regenMul || 1) * (this.worldBuffRegenMul || 1) * dt);

    this.animate(dt, speed);
  }

  resolveSwing(ctx) {
    const s = this.atk.stats; let hits = 0;
    const range = s.range + (this.reachBonus || 0);
    this.tele.flashArc(this.x, this.z, this.yaw, range, s.arcDeg);
    if (ctx && ctx.foes) for (const f of ctx.foes.list) {
      if (!f.targetable) continue;
      if (inSector(this.x, this.z, this.yaw, range + (this.atk.snapTarget === f ? CFG.targeting.hitLeniency : 0), s.arcDeg, f.x, f.z, f.radius)) { f.takeHit(s.dmg, this.x, this.z, s.knock); hits++; }
    }
    // no hit-stop freeze while steering through an auto-attack swing (movement keeps priority); otherwise unchanged
    if (hits) { if (!(this.atk.auto && this.steerMag > 0.01)) this.hitStop = P_HITSTOP(); bus.emit('playerLanded', { hits }); }
  }

  // Burden: pick the clip for the current state; locomotion timeScale = actual ground speed / authored speed
  animateRig(dt) {
    this.skillPresentation?.restore();
    const inst = dt > 1e-5 ? Math.hypot(this.x - this._ax, this.z - this._az) / dt : 0;
    // dodge / swing lunges / knockback are not locomotion: ignore them so the legs don't flash Walk/Run when the clip ends
    const free = !this.dodging && !this.atk.active && this.hitReact <= 0;
    this.gspeed = free ? damp(this.gspeed, inst > 25 ? 0 : inst, 18, dt) : 0; this._ax = this.x; this._az = this.z;
    this.hitReact = Math.max(0, this.hitReact - dt);
    const c = pickClip(this), an = this.rig.animator;
    if (c.key !== this.animKey) { this.animKey = c.key; an.play(c.name, { fade: c.fade, speed: c.speed || 1, restart: true }); if (this.animLog.length < 400) this.animLog.push([+this.time.toFixed(3), c.name]); }
    else if (c.speed) an.setSpeed(c.speed);
    an.update(dt);
  }

  animate(dt, speed) {
    const P = this.cfg, A = this.actor, a = this.atk;
    if (this.rig) { this.animateRig(dt); this.weapon.visible = false; }
    else {
    const lyT = this.state === 'downed' ? 1 : 0; this.lie = damp(this.lie, lyT, 10, dt); A.setLying(this.lie);
    this.stride += dt * (2 + speed * 2.6);
    let bob = speed > 0.1 ? Math.sin(this.stride * 3.2) * 0.045 * Math.min(1, speed / 2) : 0, lean = this.speedFrac * 0.16;
    A.roll.position.y = P.height / 2 + bob; A.roll.rotation.x = lean; A.roll.scale.set(1, 1, 1);
    if (this.dodging) { const p = this.dodgeEl / P.dodge.time; A.roll.rotation.x = Math.PI * 2 * smooth(p); A.roll.scale.set(1.05, 0.72, 1.05); A.roll.position.y = P.height * 0.36; }
    // weapon swing: raise -> smash -> recover
    let wa = this.weaponRest;
    if (a.active && a.stats) {
      const t = a.t, h = a.stats.hitAt, T = a.stats.time;
      if (t < h) wa = lerp(this.weaponRest, -2.5, smooth(t / h)); else if (t < h + 0.12) wa = lerp(-2.5, 0.7, smooth((t - h) / 0.12)); else wa = lerp(0.7, this.weaponRest, smooth((t - h - 0.12) / Math.max(0.05, T - h - 0.12)));
    }
    this.weapon.rotation.x = wa; this.weapon.visible = this.state !== 'downed';
    }
    const f = this.flash > 0 ? 0.7 * this.flash / 0.18 : 0;
    const blink = (this.invuln > 0 && this.state === 'normal' && Math.floor(this.time * 20) % 2 === 0) ? 0.12 : 0;
    A.setFlash(Math.max(f, blink));
    const y = this.level.terrainY(this.x, this.z);
    A.place(this.x, y, this.z, this.yaw);
  }
}

function P_DODGE() { return CFG.player.dodge; }
function P_HITSTOP() { return CFG.player.hitStop; }
