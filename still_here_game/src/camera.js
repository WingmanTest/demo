// Locked follow camera: pitch 50, FOV 47, 13.5 m, character in the lower third. Shake + projection helpers.
// Yaw starts at 0 (the original fixed view). A sustained (> 1.25 s) Left, Right or Down hold turns the yaw to exact +-90 / 180 degrees; forward never turns it (see updateTurn).
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { damp } from 'sh/util';

// Sustained-turn feel.
// HOLD_DELAY = seconds of steady Left / Right / Down before the camera starts turning (> 1 s).
// fwdDeg = forward cone: input within +-55 deg of screen-up never turns or latches the camera.
// sideMin / sideMax = Right zone 80..100 deg, Left zone -100..-80 deg (+-10 deg around full left/right); backDeg = Down zone (|angle| >= 165 deg). Everything else never turns.
// minMag = minimum stick magnitude for a turn zone; releaseMag = below this the stick counts as released.
// turn90 / turn180 = seconds for a 90 / 180 degree camera turn; ramp = fraction of the turn spent easing in/out.
// ECH-77 camera feel: shorter hold before a turn (1.25 s -> 0.45 s), faster 90/180 degree turns, and wider turn margins
// (side zones 60..125 deg instead of 80..100, back zone from 150 deg instead of 165) so turning is easier on touch.
export const HOLD_DELAY = 0.45;
export const TURN = {
  hold: HOLD_DELAY, minMag: 0.35, releaseMag: 0.15,
  fwdDeg: 50, sideMin: 60, sideMax: 125, backDeg: 150,
  turn90: 0.30, turn180: 0.50, ramp: 0.15
};
// Drag-to-orbit (slow drag on the world; a quick flick is still a dodge): degrees per CSS pixel, pitch and distance margins.
export const GROUP_ZOOM_CAP = 5.4;   // m: max additive zoom-out from nearby players / party
export const ORBIT = { yawPerPx: 0.42, pitchPerPx: 0.10, distPerPx: 0.035, pitchMin: 30, pitchMax: 68, distMin: 9, distMax: 24, baseDist: 16 };
const D2R = Math.PI / 180;
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// exact true cardinals: 0 = North (0), 1 = East (+PI/2), 2 = South (PI), 3 = West (-PI/2)
const CARD_YAW = [0, Math.PI / 2, Math.PI, -Math.PI / 2];

export class CameraRig {
  constructor(gfx) {
    this.gfx = gfx; this.cam = gfx.camera; this.tmp = new THREE.PerspectiveCamera();
    this.ahead = 3; this.y = 0; this.w = 390; this.h = 844;
    this.shakeAmp = 0; this.shakeDur = 0; this.shakeT = 0; this.v = new THREE.Vector3();
    this.horizonNdc = 0.8;
    // sustained-turn yaw
    this.yaw = 0; this.tpN = undefined;
    this.cardinal = 0; this.targetCardinal = 0;   // resting heading is always an exact cardinal
    this.moveRefYaw = 0; this.latched = false;      // movement is relative to moveRefYaw (== yaw unless latched)
    this.holdT = 0; this.zone = 0;                  // zone: +1 right, -1 left, 2 down, 0 none
    this.turning = false; this.committed = false;  // committed: a turn started and its latch is still held
    this.targetYaw = 0; this.turnFrom = 0; this.turnDelta = 0; this.turnT = 0; this.turnDur = 1;
    this.releaseAfterTurn = false;
    // free orbit from dragging the world (touch)
    this.free = false; this.pitchOff = 0; this.distOff = 0; this.orbiting = false;
    // dynamic multiplayer zoom-out (nearby players / party), eased
    this.groupZoom = 0; this.groupZoomTarget = 0;
  }

  // Nearby players within 20 m push the camera out proportionally (closer = more), plus a small bonus per party member.
  // The party bonus adds on top of the nearby-crowd zoom; hard-capped so the player never gets tiny on portrait.
  setGroupZoom({ nearby = [], partyMembers = 0 } = {}) {
    let crowd = 0;
    for (const d of nearby) if (d < 20) crowd += 2.0 * (1 - Math.max(0, d) / 20) + 0.3;
    crowd = Math.min(crowd, 2.8);
    const party = partyMembers > 0 ? Math.min(3, partyMembers) * 0.85 : 0;
    this.groupZoomTarget = Math.min(GROUP_ZOOM_CAP, crowd + party);   // party bonus stacks on top of the nearby-crowd zoom
  }

  // Touch drag on the world: horizontal = orbit yaw (free, any angle), vertical = pitch + distance within wider margins.
  orbitDrag(dx, dy) {
    const O = ORBIT;
    this.free = true; this.orbiting = true;
    this.yaw = wrapPi(this.yaw - dx * O.yawPerPx * D2R * 1); 
    this.turning = false; this.latched = false; this.committed = false; this.releaseAfterTurn = false;
    const pitch = CFG.camera.pitch + this.pitchOff + dy * O.pitchPerPx;
    this.pitchOff = Math.max(O.pitchMin, Math.min(O.pitchMax, pitch)) - CFG.camera.pitch;
    const dist = O.baseDist + this.distOff - dy * O.distPerPx;
    this.distOff = Math.max(O.distMin, Math.min(O.distMax, dist)) - O.baseDist;
    this.moveRefYaw = this.yaw;
  }
  endOrbit() {
    this.orbiting = false;
    if (!this.free) return;
    // settle the cardinal reference to the nearest cardinal so the next joystick turn steps from here
    let best = 0, bd = Infinity;
    for (let i = 0; i < 4; i++) { const d = Math.abs(wrapPi(CARD_YAW[i] - this.yaw)); if (d < bd) { bd = d; best = i; } }
    this.cardinal = best; this.targetCardinal = best;
  }
  viewParams() { return { groupZoom: Math.round(this.groupZoom * 100) / 100, groupZoomTarget: Math.round(this.groupZoomTarget * 100) / 100, yawDeg: Math.round((this.yaw || 0) / D2R * 10) / 10, pitch: CFG.camera.pitch + this.pitchOff, dist: Math.min(ORBIT.distMax + GROUP_ZOOM_CAP, ORBIT.baseDist + this.distOff + this.groupZoom), free: this.free }; }

  // Input (ix, iz) is screen-relative: +ix = screen right, +iz = screen down (toward the camera).
  // Movement is rotated by moveRefYaw, which equals the live camera yaw except while a committed Left/Right/Down turn
  // swings the camera around (then it stays at the pre-turn yaw so the character keeps walking straight).
  rotateInput(ix, iz, out) {
    // unlocked while a turn is still landing (e.g. forward pressed mid-turn): walk along the exact target cardinal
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
    this.turnDur = a <= Math.PI / 2 ? T.turn90 : T.turn90 + (T.turn180 - T.turn90) * (a - Math.PI / 2) / (Math.PI / 2);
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

  _unlatch() { this.latched = false; this.committed = false; this.releaseAfterTurn = false; this.moveRefYaw = this.yaw; }

  resetTurn() {
    this.free = false; this.pitchOff = 0; this.distOff = 0; this.orbiting = false;
    this.cardinal = 0; this.targetCardinal = 0; this.yaw = 0; this.moveRefYaw = 0; this.latched = false;
    this.holdT = 0; this.zone = 0; this.committed = false; this.turning = false; this.releaseAfterTurn = false;
  }

  // Only deliberate, sustained Left / Right / Down holds turn the camera, and only to exact +-90 / 180 degrees.
  // Forward (within +-55 deg of screen-up) never turns the camera and always walks straight along the camera heading.
  updateTurn(dt, ix, iz, moving) {
    const T = TURN;
    const mag = Math.hypot(ix, iz);
    const deg = Math.atan2(ix, -iz) / D2R;        // 0 = screen up, + = right, +-180 = down
    const adeg = Math.abs(deg);
    const released = mag < T.releaseMag || !moving;
    const forward = !released && adeg <= T.fwdDeg;
    let zone = 0;
    if (!released && mag >= T.minMag) {
      if (deg >= T.sideMin && deg <= T.sideMax) zone = 1;
      else if (deg <= -T.sideMin && deg >= -T.sideMax) zone = -1;
      else if (adeg >= T.backDeg) zone = 2;
    }

    if (forward) {
      // forward never moves a resting camera. Mid-turn it does NOT freeze the camera at an in-between angle: the turn keeps
      // landing on its exact target cardinal. The latch unlocks onto that target cardinal so forward walks true N/E/S/W.
      this.holdT = 0; this.zone = 0;
      this.latched = false; this.committed = false; this.releaseAfterTurn = false;
      this._advanceTurn(dt);
      if (!this.turning && !this.free) { this.cardinal = this.targetCardinal; this.yaw = CARD_YAW[this.cardinal]; }
      this.moveRefYaw = this.turning ? this.targetYaw : this.yaw;
      return;
    }

    if (zone !== 0 && zone === this.zone) {
      if (!this.committed) {
        this.holdT += dt;
        if (this.holdT >= T.hold) {
          // always an exact true cardinal: right = next clockwise, left = next counter-clockwise, down = opposite
          if (this.free) {   // coming from a free drag orbit: step from the nearest cardinal to the current view
            let best = 0, bd = Infinity;
            for (let i = 0; i < 4; i++) { const d = Math.abs(wrapPi(CARD_YAW[i] - this.yaw)); if (d < bd) { bd = d; best = i; } }
            this.cardinal = best; this.free = false;
          }
          const ref = CARD_YAW[this.cardinal];
          this.targetCardinal = (this.cardinal + (zone === 2 ? 2 : zone === 1 ? 1 : 3)) & 3;
          this.moveRefYaw = ref; this.latched = true; this.committed = true; this.releaseAfterTurn = false;
          this._startTurn(CARD_YAW[this.targetCardinal], ix);
          this.holdT = 0;
        }
      }
    } else if (zone !== 0) {
      // entered a (new) turn zone: start counting; a finished turn's latch releases so steering is normal again
      if (this.committed && !this.turning) this._unlatch();
      else if (this.committed && this.turning) this.releaseAfterTurn = true; // old turn finishes, then unlock; new zone counts fresh
      this.zone = zone; this.holdT = dt;
    } else {
      // released, or in a gap / weak input
      this.zone = 0; this.holdT = 0;
      if (this.committed) {
        if (this.turning) this.releaseAfterTurn = true;   // let the committed turn finish, then unlock
        else this._unlatch();
      }
    }

    this._advanceTurn(dt);
    if (!this.turning && !this.free) { this.cardinal = this.targetCardinal; this.yaw = CARD_YAW[this.cardinal]; } // rest exactly on the cardinal
    if (this.committed && !this.turning && this.releaseAfterTurn) this._unlatch();
    if (!this.latched) this.moveRefYaw = this.turning ? this.targetYaw : this.yaw;
  }

  // a teleport / respawn / zone jump returns to the original fixed view
  syncTeleport(tpN) {
    if (this.tpN === undefined) { this.tpN = tpN; return; }
    if (tpN !== this.tpN) {
      this.tpN = tpN; this.resetTurn();
    }
  }

  place(cam, fx, fy, fz, ahead) {
    const C = CFG.camera, p = (C.pitch + (this.pitchOff || 0)) * Math.PI / 180, yw = this.yaw || 0, sy = Math.sin(yw), cy = Math.cos(yw);
    const dist = Math.min(ORBIT.distMax + GROUP_ZOOM_CAP, ORBIT.baseDist + (this.distOff || 0) + this.groupZoom);
    // yaw 0: look target ahead (-Z) of the focus, camera behind it (+Z). Yaw rotates that whole rig around the focus.
    const lx = fx + sy * ahead, lz = fz - cy * ahead, back = dist * Math.cos(p);
    cam.position.set(lx - sy * back, fy + dist * Math.sin(p), lz + cy * back);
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
    // eased group zoom: no snaps when players enter / leave the 20 m radius or join / leave the party
    this.groupZoom += (this.groupZoomTarget - this.groupZoom) * (1 - Math.exp(-2.2 * Math.max(0, dt)));
    if (Math.abs(this.groupZoomTarget - this.groupZoom) < 0.002) this.groupZoom = this.groupZoomTarget;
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
