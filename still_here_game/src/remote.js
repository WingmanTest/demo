// Remote players: a full Burden (cloned skeleton) per other player in the room, driven by snapshots with ~120 ms interpolation,
// plus the clock-offset estimator both remote players and the enemy replicas use.
import { Box3, InstancedMesh, Matrix4, DynamicDrawUsage } from 'three';
import { CFG } from 'sh/config';
import { clamp, lerp, damp, angDiff } from 'sh/util';
import {freeLook} from './visage33.js?v=34fit';
import { makeActor } from 'sh/actor';
import { pickClip } from 'sh/burden';

// Maps a sender's clock onto ours: offset = (arrival - sentTs), tracked as a slowly-relaxing lower envelope (= the fastest packets), so
// rt(now) = "the sender's clock, delay seconds ago" stays smooth even though packets arrive in bursts.
export class Stream {
  constructor() { this.off = null; }
  reset() { this.off = null; }
  sample(ts, now) { const a = now - ts; if (this.off === null || a < this.off) this.off = a; else this.off += (a - this.off) * 0.01; }
  rt(now, delay) { return this.off === null ? 0 : now - this.off - delay; }
}

export const PSTATE = ['normal', 'downed', 'dead'];

// One contact-shadow draw and one torch decal draw for the whole room.
// The existing bend shader supports instancing. Keep the torch material
// linked to the local day/night cycle and the original nearest-player light.
export function crowdFeet(gfx, capacity) {
  const matrix = new Matrix4();
  function batch(source, material) {
    const mesh = new InstancedMesh(source.geometry, material, capacity);
    mesh.name = 'Peer footprints';
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.frustumCulled = false;
    mesh.visible = false;
    mesh.count = 0;
    gfx.scene.add(mesh);
    return mesh;
  }
  function put(mesh, pos, source) {
    const s = source.scale;
    matrix.makeScale(s.x,s.y,s.z);
    matrix.setPosition(pos.x, pos.y + source.position.y, pos.z);
    mesh.setMatrixAt(mesh.count++, matrix);
  }
  function flush(mesh) {
    if (!mesh) return;
    mesh.visible = mesh.count > 0;
    if (mesh.visible) mesh.instanceMatrix.needsUpdate = true;
  }
  let shadows, lights;
  return {
    reset() {
      if (shadows) shadows.count = 0;
      if (lights) lights.count = 0;
    },
    add(actor) {
      shadows ??= batch(actor.shadow, gfx.bend(actor.shadow.material.clone()));
      put(shadows, actor.root.position, actor.shadow);
      if (gfx.pool?.visible) {
        lights ??= batch(gfx.pool, gfx.pool.material);
        matrix.makeScale(gfx.pool.scale.x, gfx.pool.scale.y, gfx.pool.scale.z);
        const p = actor.root.position;
        matrix.setPosition(p.x,p.y+.04,p.z);
        lights.setMatrixAt(lights.count++,matrix);
      }
    },
    finish() { flush(shadows); flush(lights); }
  };
}

const bounds = new Box3();
export class RemotePlayer {
  constructor(g, nr, name) {
    const P = CFG.player; this.g = g; this.nr = nr; this.name = name || ('Stonebearer-' + nr); this.cfg = P;
    this.actor = makeActor(g.gfx, { radius: P.radius, height: P.height, color: 0x9fb0c9, noseColor: 0x6a8cc9, noseEmissive: 0x0a1426, shadow: 0.75 });
    this.rig = null;
    const inst = g.makeBurden && g.makeBurden();
    if (inst) { this.rig = inst; this.actor.attachModel(inst.root, inst.mats); }
    this.pool = !g.feet && g.gfx.makePool ? g.gfx.makePool() : null;
    if (g.feet) this.actor.shadow.visible = false;
    this.animElapsed = 0;
    this.carryElapsed = 0;
    // nameplate + tiny hp bar (DOM, placed every frame)
    this.lbl = g.ui.makeLabel(this.name, false); this.lbl.classList.add('pl');
    this.lbl.insertAdjacentHTML('beforeend', '<span class="pb"><i></i></span>'); this.hpEl = this.lbl.querySelector('.pb i');
    this.stream = new Stream(); this.buf = []; this.applied = null;
    this.x = 0; this.z = 0; this.yaw = Math.PI; this.state = 'normal'; this.hp = P.hp; this.maxHp = P.hp; this.have = false;
    this.atk = { n: 0, active: false, t: 0, idx: -1, hitDone: true, stats: null }; this.atkN = 0; this.dodgeEl = 99; this.animN = { dodge: 0, hit: 0 }; this.dn = 0; this.hn = 0; this.sn = 0; this.tp = 0;
    this.hitReact = 0; this.gspeed = 0; this.locoMode = 'idle'; this.animKey = ''; this._ax = 0; this._az = 0; this.flash = 0; this.time = 0; this.vx = 0; this.vz = 0; this.clip = '';
    this.actor.root.visible = false;
  }

  get alive() { return this.state === 'normal'; }
  get dodging() { return this.dodgeEl < this.cfg.dodge.time; }

  setName(n) { if (n && n !== this.name) { this.name = n; this.lbl.firstChild.textContent = n; } }

  push(m, now) {
    this.stream.sample(m.ts, now);
    const last = this.buf[this.buf.length - 1];
    if (last && last.tp !== m.tp) this.buf.length = 0;   // teleport / respawn: don't slide across the map
    this.buf.push({ t: m.ts, x: m.x, z: m.z, yaw: m.y, s: m.s, hp: m.h, mh: m.m, an: m.a, ai: m.i, dn: m.d, hn: m.n, sn: m.k, sid: m.q, tp: m.tp, sk: m.sk, tx: m.tx, tz: m.tz, mk: m.mk, bw: m.bw, bf: m.bf });
    if (this.buf.length > 40) this.buf.shift();
  }

  // the master (or whoever the foe targets) hit this remote player: tell its owner, who applies it with his own i-frames
  takeHit(dmg, fx, fz, knock) {
    if (!this.alive) return false;
    if (this.g.onHurt) this.g.onHurt(this, dmg, fx, fz, knock);
    return true;
  }

  applyDiscrete(a, ctx) {
    const first = !this.applied; this.applied = a;
    this.state = PSTATE[a.s] || 'normal'; this.hp = a.hp; this.maxHp = a.mh || this.maxHp;
    if (first) { this.atkN = a.an; this.dn = a.dn; this.hn = a.hn; this.sn = a.sn; this.tp = a.tp; this.animN.dodge = a.dn; this.animN.hit = a.hn; this.bw = a.bw ? 1 : 0; this.bwf = a.bf || 0; return; }
    if (a.an !== this.atkN) {
      this.atkN = a.an; const s = this.cfg.attack.combo[a.ai];
      if (s) { this.atk.n++; this.atk.idx = a.ai; this.atk.stats = s; this.atk.t = 0; this.atk.active = true; this.atk.hitDone = false; }
    }
    if (a.dn !== this.dn) { this.dn = a.dn; this.animN.dodge++; this.dodgeEl = 0; this.atk.active = false; }
    if (a.hn !== this.hn) { this.hn = a.hn; this.animN.hit++; this.hitReact = 0.36; this.flash = 0.18; this.atk.active = false; }
    this.bw = a.bw ? 1 : 0; this.bwf = a.bf || 0;
    if (a.sn !== this.sn) {
      this.sn = a.sn;this.poseUntil=this.time+1.6;
      // open-world skill art (burden15) is drawn for this remote player by ow_combat; older clients only sent the slot, which keeps the generic arc
      if (a.sk) this.skillCast = { n: (this.skillCast ? this.skillCast.n : 0) + 1, id: a.sk, sid: a.sid, tx: a.tx, tz: a.tz, mk: a.mk };
      else { const d = CFG.skills[a.sid]; if (d) this.g.tele.flashArc(this.x, this.z, this.yaw, d.reach, 90); }
    }
    this.tp = a.tp;
    if (this.state !== 'normal') this.atk.active = false;
  }

  update(dt, now, ctx) {
    const N = CFG.net, buf = this.buf; this.time += dt;
    if (buf.length) {
      const rt = this.stream.rt(now, N.interpDelay);
      let i = buf.length - 1; while (i > 0 && buf[i].t > rt) i--;
      const a = buf[i], b = buf[i + 1];
      if (a !== this.applied) this.applyDiscrete(a, ctx);
      let nx = a.x, nz = a.z, ny = a.yaw;
      if (b && b.t > a.t && rt > a.t) { const k = clamp((rt - a.t) / (b.t - a.t), 0, 1); nx = lerp(a.x, b.x, k); nz = lerp(a.z, b.z, k); ny = a.yaw + angDiff(a.yaw, b.yaw) * k; }
      else if (!b && i > 0 && this.state === 'normal') {   // ran out of snapshots: extrapolate a little along the last velocity
        const p = buf[i - 1], dtt = a.t - p.t;
        if (dtt > 0.001) { const e = Math.min(Math.max(0, rt - a.t), N.maxExtrap); nx = a.x + (a.x - p.x) / dtt * e; nz = a.z + (a.z - p.z) / dtt * e; }
      }
      if (!this.have) { this.have = true; this._ax = nx; this._az = nz; this.actor.root.visible = true; }
      this.x = nx; this.z = nz; this.yaw = ny;
      while (buf.length > 3 && buf[1].t < rt - 0.5) buf.shift();
    }
    if (!this.have) return;
    // timelines driven locally from the discrete events
    if (this.dodgeEl < this.cfg.dodge.time) this.dodgeEl += dt; else this.dodgeEl = 99;
    const at = this.atk;
    if (at.active) {
      at.t += dt;
      if (!at.hitDone && at.t >= at.stats.hitAt) { at.hitDone = true; this.g.tele.flashArc(this.x, this.z, this.yaw, at.stats.range, at.stats.arcDeg); }
      if (at.t >= at.stats.time) at.active = false;
    }
    this.flash -= dt;
    this.animElapsed += dt;
    this.carryElapsed = Math.min(6, this.carryElapsed + dt);
    if (!this.g.feet) this.present(dt);
  }

  // Defer open-world visibility until this frame's camera and terrain
  // horizon are known. Network interpolation and combat never sleep.
  present(dt, sight) {
    if (!this.have) return;
    const A = this.actor, y = this.g.level.terrainY(this.x, this.z);
    let show = true;
    if (sight?.enabled) {
      const p = this.g.gfx.BU.uPlayer.value;
      const d2 = (p.x-this.x)**2 + (p.y-this.z)**2;
      if (d2 > 8**2) {
        // Leave room for a full roll, a long weapon and the torch footprint.
        bounds.min.set(this.x-3.6,y-1.5,this.z-3.6);
        bounds.max.set(this.x+3.6,y+4.5,this.z+3.6);
        show = d2 < 100**2 && sight.visible(bounds);
      }
    }
    A.root.visible = show;
    if (show && !A.root.parent) this.g.gfx.scene.add(A.root);
    if (!show && A.root.parent) A.root.removeFromParent();
    A.place(this.x, y, this.z, this.yaw);
    if (this.rig) this.animateRig(dt);
    else A.setLying(this.state === 'normal' ? 0 : 1);
    A.setFlash(this.flash > 0 ? 0.7 * this.flash / 0.18 : 0);
    if (show) this.g.feet?.add(A);
    if (this.pool) this.pool.position.set(this.x, y + 0.04, this.z);
    if (!this.g.social) this.hpEl.style.width = (100 * clamp(this.hp / (this.maxHp || 1), 0, 1)) + '%';
  }

  // same clip logic as the local Burden (burden.js pickClip): locomotion timeScale = actual ground speed / authored speed
  animateRig(dt) {
    const inst = dt > 1e-5 ? Math.hypot(this.x - this._ax, this.z - this._az) / dt : 0;
    const free = !this.dodging && !this.atk.active && this.hitReact <= 0;
    this.gspeed = free ? damp(this.gspeed, inst > 25 ? 0 : inst, 18, dt) : 0; this._ax = this.x; this._az = this.z;
    this.hitReact = Math.max(0, this.hitReact - dt);
    const c = pickClip(this), an = this.rig.animator; this.clip = c.name;
    const changed = c.key !== this.animKey;
    if (changed) { this.animKey = c.key; an.play(c.name, { fade: c.fade, speed: c.speed || 1, restart: true }); }
    else if (c.speed) an.setSpeed(c.speed);
    if (this.actor.root.visible || changed || this.time < this.poseUntil || this.animElapsed >= .25) {
      an.update(this.animElapsed);
      this.animElapsed = 0;
    }
    if (!this.actor.root.visible && (this.time < this.poseUntil || this.state !== 'normal' || !free)) {
      this.rig.carry?.draw();
      this.carryElapsed = 0;
    }
  }

  placeLabel(camera, ui, sc, localX, localZ) {
    if (!this.have) { this.lbl.style.display = 'none'; return; }
    const far = Math.hypot(this.x - localX, this.z - localZ) > 40;
    camera.worldToScreen(this.x, this.g.level.terrainY(this.x, this.z) + this.cfg.height + 0.35, this.z, sc);
    ui.place(this.lbl, sc.x, sc.y, sc.vis && !far);
  }

  dispose() {
    const A = this.actor; A.root.parent && A.root.parent.remove(A.root);
    if(this.rig){
      freeLook(this.rig.inner);
      for(const m of this.rig.mats)m.dispose();
      if(this.rig.dress)this.rig.inner.traverse(m=>{if(m.geometry?.userData.fitted19)m.geometry.dispose()});
      const skins=new Set();
      this.rig.inner.traverse(m=>{if(m.skeleton)skins.add(m.skeleton)});
      for(const skin of skins)skin.dispose();
    }
    A.mat.dispose();
    A.nose.material.dispose();
    A.shadow.material.dispose();
    this.pool?.removeFromParent();
    this.lbl.remove();
  }
}
