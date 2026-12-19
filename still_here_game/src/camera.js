// Locked follow camera: pitch 50, FOV 47, 13.5 m, character in the lower third. Shake + projection helpers.
// Yaw starts at 0 (the original fixed view). Sustained non-forward movement (left, right, diagonal, back) turns the yaw to that exact heading (see updateTurn).
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { damp } from 'sh/util';

// Sustained-turn feel (exact heading target + movement reference yaw latch).
// hold / holdBack = seconds of steady non-forward input before the camera commits to a turn (back/down waits a touch longer).
// minMag = minimum stick magnitude to count; releaseMag = below this the stick counts as released.
// offDeg = degrees away from screen-up before input counts as non-forward; fwdDeg = within this of screen-up counts as forward.
// steadyDeg = stick may drift this far from the hold's start angle and still count as the same steady hold.
// changeDeg = a stick change bigger than this starts a new hold (and unlatches movement).
// snapDeg = within this of pure right / left / down, the target snaps to exactly 90 / 90 / 180 degrees.
// turn90 / turn180 = seconds for a 90 / 180 degree camera turn (other angles interpolated); ramp = fraction of the turn spent easing in/out.
export const TURN = {
  hold: 0.60, holdBack: 0.65, minMag: 0.35, releaseMag: 0.15,
  offDeg: 22, fwdDeg: 25, steadyDeg: 20, changeDeg: 35, snapDeg: 12,
  turn90: 0.62, turn180: 1.05, ramp: 0.18
};
const D2R = Math.PI / 180;
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class CameraRig {
  constructor(gfx) {
    this.gfx = gfx; this.cam = gfx.camera; this.tmp = new THREE.PerspectiveCamera();
    this.ahead = 3; this.y = 0; this.w = 390; this.h = 844;
    this.shakeAmp = 0; this.shakeDur = 0; this.shakeT = 0; this.v = new THREE.Vector3();
    this.horizonNdc = 0.8;
    // sustained-turn yaw
    this.yaw = 0; this.tpN = undefined;
    this.moveRefYaw = 0; this.latched = false;      // movement is relative to moveRefYaw (== yaw unless latched)
    this.holdT = 0; this.holdAng = 0; this.holding = false; this.committed = false;
    this.turning = false; this.targetYaw = 0; this.turnFrom = 0; this.turnDelta = 0; this.turnT = 0; this.turnDur = 1;
  }

  // Input (ix, iz) is screen-relative: +ix = screen right, +iz = screen down (toward the camera).
  // Rotate movement into world space by the movement reference yaw (latched during a sustained sideways/back hold,
  // otherwise the live camera yaw). At yaw 0 this returns (ix, iz) unchanged.
  rotateInput(ix, iz, out) {
    const yaw = this.latched ? this.moveRefYaw : (this.turning ? this.targetYaw : this.yaw);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    out.x = ix * c - iz * s; out.z = ix * s + iz * c;
    return out;
  }

  // Screen-space directions (dodge flicks) are always relative to the live camera view.
  rotateScreen(ix, iz, out) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw);
    out.x = ix * c - iz * s; out.z = ix * s + iz * c;
    return out;
  }

  _startTurn(target, ix) {
    let d = wrapPi(target - this.yaw);
    if (Math.PI - Math.abs(d) < 1e-3) d = Math.abs(ix) > 0.05 ? (ix > 0 ? Math.PI : -Math.PI) : Math.PI; // 180: follow tiny sideways lean, else right
    this.targetYaw = wrapPi(target);
    if (Math.abs(d) < 1e-6) { this.yaw = this.targetYaw; this.turning = false; return; }
    const T = TURN, a = Math.abs(d);
    this.turnFrom = this.yaw; this.turnDelta = d; this.turnT = 0;
    this.turnDur = a <= Math.PI / 2 ? T.turn90 * a / (Math.PI / 2) + 0.12 * (1 - a / (Math.PI / 2))
      : T.turn90 + (T.turn180 - T.turn90) * (a - Math.PI / 2) / (Math.PI / 2);
    this.turning = true;
  }

  _advanceTurn(dt) {
    if (!this.turning) return;
    this.turnT += dt;
    const u = Math.min(1, this.turnT / this.turnDur), f = TURN.ramp;
    // trapezoidal speed profile: linear ease-in over f, cruise, linear ease-out over f -> exact arrival, no overshoot
    let p;
    if (u < f) p = u * u / (2 * f);
    else if (u < 1 - f) p = f / 2 + (u - f);
    else { const w = 1 - u; p = (1 - f) - w * w / (2 * f); }
    p /= (1 - f);
    if (u >= 1) { this.yaw = this.targetYaw; this.turning = false; }
    else this.yaw = wrapPi(this.turnFrom + this.turnDelta * p);
  }

  // Sustained non-forward movement (left, right, diagonal, down/back):
  //  - as soon as a steady non-forward hold starts, movement latches to the yaw at that moment, so the character walks a
  //    straight world heading while the camera swings around behind them (no arc, no U-turn on back).
  //  - after the hold threshold the camera commits to targetYaw = the exact world heading being walked (snapped to exact
  //    90 / 180 when the stick is within snapDeg of a cardinal), and turns all the way there even if the stick is released
  //    or rolled forward mid-turn.
  //  - releasing, or rolling the thumb to forward after a turn committed, unlatches movement onto the target heading.
  updateTurn(dt, ix, iz, moving) {
    const T = TURN;
    const mag = Math.hypot(ix, iz);
    const ang = Math.atan2(ix, -iz);            // 0 = screen up, + = right, +-PI = down
    const released = mag < T.releaseMag || !moving;
    const nonForward = !released && mag >= T.minMag && Math.abs(ang) > T.offDeg * D2R;
    const forwardish = !released && Math.abs(ang) <= T.fwdDeg * D2R;

    if (this.holding) {
      const drift = Math.abs(wrapPi(ang - this.holdAng));
      if (nonForward && drift <= T.changeDeg * D2R) {
        if (drift <= T.steadyDeg * D2R) this.holdT += dt;
        if (!this.committed) {
          const back = Math.abs(this.holdAng) >= 135 * D2R;
          if (this.holdT >= (back ? T.holdBack : T.hold)) {
            // exact world heading the character is walking, from the latched reference
            let a = ang;
            if (Math.abs(a - Math.PI / 2) <= T.snapDeg * D2R) a = Math.PI / 2;
            else if (Math.abs(a + Math.PI / 2) <= T.snapDeg * D2R) a = -Math.PI / 2;
            else if (Math.PI - Math.abs(a) <= T.snapDeg * D2R) a = Math.PI;
            this.committed = true;
            this._startTurn(this.moveRefYaw + a, ix);
          }
        }
      } else if (nonForward) {
        // abrupt direction change: unlatch and begin a new hold below
        this.holding = false; this.holdT = 0; this.latched = false;
      } else {
        // released, or rolled toward forward: end the hold and unlatch movement (onto the target heading if a turn committed)
        this.holding = false; this.holdT = 0; this.latched = false;
      }
    }
    if (!this.holding && nonForward) {
      // start a new hold; latch movement to the heading the camera is on (or heading to, if still settling)
      this.holding = true; this.committed = false; this.holdT = dt; this.holdAng = ang;
      this.moveRefYaw = this.turning ? this.targetYaw : this.yaw;
      this.latched = true;
    }
    if (!this.latched) this.moveRefYaw = this.turning ? this.targetYaw : this.yaw;

    this._advanceTurn(dt);
    if (!this.latched && !this.turning) this.moveRefYaw = this.yaw;
  }

  // a teleport / respawn / zone jump returns to the original fixed view
  syncTeleport(tpN) {
    if (this.tpN === undefined) { this.tpN = tpN; return; }
    if (tpN !== this.tpN) {
      this.tpN = tpN; this.yaw = 0; this.moveRefYaw = 0; this.latched = false;
      this.holdT = 0; this.holding = false; this.committed = false; this.turning = false;
    }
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
