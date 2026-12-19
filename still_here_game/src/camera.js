// Locked follow camera: pitch 50, FOV 47, 13.5 m, character in the lower third. Shake + projection helpers.
// Yaw starts at 0 (the original fixed view). Sustained left/right movement turns the yaw toward that direction (see updateTurn).
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { damp } from 'sh/util';

// Sustained-turn feel: hold = seconds of consistent left/right before the camera starts turning; rate = top turn speed (rad/s)
// at full sideways input; ramp = how fast the turn speed eases in; stop = how fast it eases out; minLat = minimum sideways input.
export const TURN = { hold: 0.65, rate: 1.25, ramp: 3.2, stop: 6.0, minLat: 0.35 };

export class CameraRig {
  constructor(gfx) {
    this.gfx = gfx; this.cam = gfx.camera; this.tmp = new THREE.PerspectiveCamera();
    this.ahead = 3; this.y = 0; this.w = 390; this.h = 844;
    this.shakeAmp = 0; this.shakeDur = 0; this.shakeT = 0; this.v = new THREE.Vector3();
    this.horizonNdc = 0.8;
    // sustained-turn yaw
    this.yaw = 0; this.turnOmega = 0; this.holdT = 0; this.holdSign = 0; this.tpN = undefined;
  }

  // Input (ix, iz) is screen-relative: +ix = screen right, +iz = screen down (toward the camera).
  // Rotate it into world space by the current yaw. At yaw 0 this returns (ix, iz) unchanged.
  rotateInput(ix, iz, out) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    out.x = ix * c - iz * s; out.z = ix * s + iz * c;
    return out;
  }

  // Sustained left/right: while the (screen-relative) input is clearly lateral (|ix| >= 0.35 and |ix| > |iz|) in the same
  // direction and the character is moving, count the hold. After TURN.hold seconds, ease the angular speed up toward
  // TURN.rate * |ix| in that direction (right => yaw increases => camera turns right / clockwise from above).
  // Releasing, reversing, or pushing forward/back eases the turn to a stop and resets the hold.
  updateTurn(dt, ix, iz, moving) {
    const T = TURN;
    const lateral = moving && Math.abs(ix) >= T.minLat && Math.abs(ix) > Math.abs(iz);
    const sign = ix > 0 ? 1 : -1;
    if (lateral && sign === this.holdSign) this.holdT += dt;
    else if (lateral) { this.holdSign = sign; this.holdT = dt; }
    else { this.holdSign = 0; this.holdT = 0; }
    const active = lateral && this.holdT >= T.hold;
    const target = active ? sign * T.rate * Math.min(1, Math.abs(ix)) : 0;
    const lambda = active ? T.ramp : T.stop;
    this.turnOmega += (target - this.turnOmega) * (1 - Math.exp(-lambda * dt));
    if (!active && Math.abs(this.turnOmega) < 1e-4) this.turnOmega = 0;
    if (this.turnOmega !== 0) {
      this.yaw += this.turnOmega * dt;
      this.yaw = Math.atan2(Math.sin(this.yaw), Math.cos(this.yaw));
    }
  }

  // a teleport / respawn / zone jump returns to the original fixed view
  syncTeleport(tpN) {
    if (this.tpN === undefined) { this.tpN = tpN; return; }
    if (tpN !== this.tpN) { this.tpN = tpN; this.yaw = 0; this.turnOmega = 0; this.holdT = 0; this.holdSign = 0; }
  }

  place(cam, fx, fy, fz, ahead) {
    const C = CFG.camera, p = C.pitch * Math.PI / 180, yw = this.yaw || 0, sy = Math.sin(yw), cy = Math.cos(yw);
    // yaw 0: look target ahead (-Z) of the focus, camera behind it (+Z). Yaw rotates that whole rig around the focus.
    const lx = fx + sy * ahead, lz = fz - cy * ahead, back = C.dist * Math.cos(p);
    cam.position.set(lx - sy * back, fy + C.dist * Math.sin(p), lz + cy * back);
    cam.lookAt(lx, fy, lz);
    cam.updateMatrixWorld(true);
  }

  solveAhead() {
    const C = CFG.camera, t = this.tmp;
    t.fov = C.fov; t.aspect = this.cam.aspect; t.near = 0.5; t.far = 400; t.updateProjectionMatrix();
    const keepYaw = this.yaw; this.yaw = 0;
    let lo = 0, hi = 20; const pt = new THREE.Vector3(0, 0.95, 0);
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2; this.place(t, 0, 0, 0, mid);
      const y = pt.clone().project(t).y;
      if (y > C.cy) lo = mid; else hi = mid;
    }
    this.ahead = (lo + hi) / 2;
    this.yaw = keepYaw;
  }

  resize(w, h) {
    this.w = w; this.h = h;
    this.cam.aspect = w / h; this.cam.fov = CFG.camera.fov; this.cam.updateProjectionMatrix();
    this.solveAhead();
    this.computeHorizon();
    this.gfx.backdropU.uAspect.value = w / h;
  }

  // highest screen row that still hits the bent ground -> sky anchor + backdrop base
  computeHorizon() {
    const cam = this.cam, BU = this.gfx.BU, k = CFG.camera.k, ds = CFG.camera.ds;
    const keep = BU.uPlayer.value.clone(); BU.uPlayer.value.set(0, 0);
    const keepYaw = this.yaw; this.yaw = 0;
    this.place(cam, 0, 0, 0, this.ahead);
    cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
    const o = new THREE.Vector3().copy(cam.position), d = new THREE.Vector3();
    const hit = (ndcY) => {
      d.set(0, ndcY, 0.5).unproject(cam).sub(o).normalize();
      for (let t = 0.5; t < 320; t += 0.1 * (1 + t * 0.02)) {
        const x = o.x + d.x * t, y = o.y + d.y * t, z = o.z + d.z * t;
        const dd = Math.max(Math.hypot(x, z) - ds, 0);
        if (y <= -k * dd * dd) return true;
      }
      return false;
    };
    let lo = -1, hi = 1;
    if (hit(1)) lo = 1; else for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (hit(m)) lo = m; else hi = m; }
    d.set(0, lo + 0.002, 0.5).unproject(cam).sub(o).normalize().transformDirection(cam.matrixWorldInverse);
    this.gfx.skyU.uY0.value = lo >= 1 ? 0.99 : d.y;
    this.horizonNdc = lo;
    const bu = this.gfx.backdropU;
    bu.uBase.value = Math.min(0.97, lo - 0.02);
    bu.uTop.value = 0.995;
    BU.uPlayer.value.copy(keep);
    this.yaw = keepYaw;
  }

  shake(amp, dur) { if (amp >= this.shakeAmp * (this.shakeT / (this.shakeDur || 1))) { this.shakeAmp = amp; this.shakeDur = dur; this.shakeT = dur; } }

  update(dt, x, y, z) {
    this.y = damp(this.y, y, 8, dt);
    if (Math.abs(this.y - y) > 3) this.y = y;
    this.place(this.cam, x, this.y, z, this.ahead);
    if (this.shakeT > 0) {
      this.shakeT -= dt;
      const a = this.shakeAmp * Math.max(0, this.shakeT / this.shakeDur);
      this.cam.position.x += (Math.random() - 0.5) * 2 * a;
      this.cam.position.y += (Math.random() - 0.5) * 2 * a;
      this.cam.position.z += (Math.random() - 0.5) * 2 * a * 0.6;
      this.cam.updateMatrixWorld(true);
    }
    this.gfx.BU.uPlayer.value.set(x, z);
  }

  // world point -> NDC + view depth (for the see-through fade holes); out = {x,y,d}
  worldToNdc(x, y, z, out) {
    this.v.set(x, y - this.gfx.bendDrop(x, z), z);
    out.d = -this.v.clone().applyMatrix4(this.cam.matrixWorldInverse).z;
    this.v.project(this.cam); out.x = this.v.x; out.y = this.v.y;
    return out;
  }

  // world point -> CSS pixels (accounts for the world bend); out = {x,y,vis}
  worldToScreen(x, y, z, out) {
    this.v.set(x, y - this.gfx.bendDrop(x, z), z).project(this.cam);
    out.x = (this.v.x * 0.5 + 0.5) * this.w; out.y = (-this.v.y * 0.5 + 0.5) * this.h;
    out.vis = this.v.z < 1 && Math.abs(this.v.x) < 1.25 && Math.abs(this.v.y) < 1.25;
    return out;
  }
}
