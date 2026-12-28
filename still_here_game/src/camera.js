// Lateral stick deflection steers continuously. A deliberate full pull
// backwards still commits one half-turn while the player runs straight.
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { damp } from 'sh/util';

export const HOLD_DELAY = 0.45;
export const TURN = {
  hold: HOLD_DELAY, turn180: 0.50, ramp: 0.15,
  backDeg: 150, backStart: .85, backKeep: .70,
  deadX: .10, minMag: .16, maxDegPerSec: 100,
  response: 10, brake: 15, curve: 1.35
};
// Drag-to-orbit (slow drag on the world; a quick flick is still a dodge): degrees per CSS pixel, pitch and distance margins.
export const GROUP_ZOOM_CAP = 5.4;   // m: max additive zoom-out from nearby players / party
export const ORBIT = { yawPerPx: 0.32, pitchPerPx: 0.080, distPerPx: 0.028, pitchMin: 30, pitchMax: 68, distMin: 9, distMax: 24, baseDist: 16 };
const D2R = Math.PI / 180;
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi,x));
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const smooth = t => t*t*(3-2*t);

export class CameraRig {
  constructor(gfx) {
    this.gfx = gfx; this.cam = gfx.camera; this.tmp = new THREE.PerspectiveCamera();
    this.focusX = this.focusZ = null;
    this.ahead = 3; this.y = 0; this.w = 390; this.h = 844;
    this.shakeAmp = 0; this.shakeDur = 0; this.shakeT = 0; this.v = new THREE.Vector3();
    this.horizonNdc = 0.8;
    this.tpN = undefined;
    this._resetSteering();
    // free orbit from dragging the world (touch)
    this.free = false; this.pitchOff = 0; this.distOff = 0; this.orbiting = false;
    this.pendingYaw = this.pitchGoal = this.distGoal = 0;
    // dynamic multiplayer zoom-out (nearby players / party), eased
    this.groupZoom = 0; this.groupZoomTarget = 0;
  }

  // Nearby players within 20 m push the camera out proportionally (closer = more), plus a small bonus per party member.
  // The party bonus adds on top of the nearby-crowd zoom; hard-capped so the player never gets tiny on portrait.
  setGroupZoom({ nearby = [], partyMembers = 0 } = {}) {
    let crowd = 0;
    for (const d of nearby) if (d < 20) crowd += 2.0 * (1 - Math.max(0, d) / 20) + 0.3 * Math.min(1, (20-d)/2);
    crowd = Math.min(crowd, 2.8);
    const party = partyMembers > 0 ? Math.min(3, partyMembers) * 0.85 : 0;
    this.groupZoomTarget = Math.min(GROUP_ZOOM_CAP, crowd + party);   // party bonus stacks on top of the nearby-crowd zoom
  }

  // Accumulate drag samples until the next game tick. Filter in seconds
  // so touch-event frequency does not change sensitivity. Limit the queued
  // angle on very fast drags to avoid coasting far past a lifted finger.
  orbitDrag(dx, dy) {
    const O = ORBIT;
    this.free = true; this.orbiting = true;
    this._resetSteering(this.yaw);
    this.pendingYaw = clamp(this.pendingYaw - dx * O.yawPerPx * D2R, -32*D2R, 32*D2R);
    this.pitchGoal = clamp(CFG.camera.pitch + this.pitchGoal + dy*O.pitchPerPx, O.pitchMin, O.pitchMax) - CFG.camera.pitch;
    this.distGoal = clamp(O.baseDist + this.distGoal - dy*O.distPerPx, O.distMin, O.distMax) - O.baseDist;
  }
  endOrbit() {
    this.orbiting = false;
  }
  _advanceOrbit(dt) {
    const fraction = -Math.expm1(-20*dt);
    if (this.pendingYaw) {
      const max = 210*D2R*dt;
      const step = clamp(this.pendingYaw*fraction,-max,max);
      this.yaw = wrapPi(this.yaw + step);
      this.pendingYaw -= step;
      if (Math.abs(this.pendingYaw)<.00025) {
        this.yaw = wrapPi(this.yaw + this.pendingYaw);
        this.pendingYaw = 0;
      }
    }
    this.pitchOff += (this.pitchGoal-this.pitchOff)*fraction;
    this.distOff += (this.distGoal-this.distOff)*fraction;
    if (Math.abs(this.pitchGoal-this.pitchOff)<.001) this.pitchOff=this.pitchGoal;
    if (Math.abs(this.distGoal-this.distOff)<.001) this.distOff=this.distGoal;
  }
  viewParams() { return { groupZoom: Math.round(this.groupZoom * 100) / 100, groupZoomTarget: Math.round(this.groupZoomTarget * 100) / 100, yawDeg: Math.round((this.yaw || 0) / D2R * 10) / 10, pitch: CFG.camera.pitch + this.pitchOff, dist: Math.min(ORBIT.distMax + GROUP_ZOOM_CAP, ORBIT.baseDist + this.distOff + this.groupZoom), free: this.free }; }

  // Movement uses a compensated heading. Dodge and aim use the visible view.
  rotateInput(ix, iz, out) {
    const yaw = this.moveRefYaw;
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

  _resetSteering(yaw = 0) {
    this.yaw = this.moveRefYaw = this.targetYaw = this.turnFrom = yaw;
    this.steerRate = this.compensation = this.holdT = this.turnT = 0;
    this.turning = this.latched = false;
  }

  resetTurn() {
    this.focusX = this.focusZ = null;
    this.pendingYaw = this.pitchGoal = this.distGoal = 0;
    this.free = false; this.pitchOff = 0; this.distOff = 0; this.orbiting = false;
    this._resetSteering();
  }

  _advanceReversal(dt) {
    // Preserve the original half-turn's trapezoidal speed profile.
    this.turnT += dt;
    const u = Math.min(1, (this.turnT + 1e-10) / TURN.turn180);
    const f = TURN.ramp, w = Math.min(u, 1-u);
    const travel = (w >= f ? w-f/2 : w*w/(2*f)) / (1-f);
    const progress = u < .5 ? travel : 1-travel;
    this.yaw = u === 1 ? this.targetYaw : wrapPi(this.turnFrom + this.turnDelta * progress);
    this.turning = u < 1;
  }

  _steer(dt, ix, angle, active) {
    const T = TURN;
    // Soften backward diagonals before reaching the reversal cone.
    const fade = smooth(clamp((T.backDeg - angle) / 40, 0, 1));
    const pressure = active ? clamp((Math.abs(ix)-T.deadX)/(1-T.deadX), 0, 1) : 0;
    const target = Math.sign(ix) * T.maxDegPerSec * D2R * Math.pow(pressure,T.curve) * fade;
    // Integrate the exponential velocity response over this frame. This
    // gives the same turn for a held stick across different refresh rates.
    const k = target === 0 ? T.brake : T.response;
    const blend = -Math.expm1(-k*dt);
    const delta = target*dt + (this.steerRate-target)*blend/k;
    this.steerRate += (target-this.steerRate)*blend;
    if (!target && Math.abs(this.steerRate) < .001) this.steerRate = 0;
    this.yaw = wrapPi(this.yaw + delta);

    // Let the camera catch the initial movement heading before bending
    // the player's path. Ease this correction out as the thumb straightens.
    const limit = angle * D2R * .82 * fade;
    const sign = Math.sign(target);
    this.compensation = sign * clamp(sign*(this.compensation + delta), 0, limit);
    this.moveRefYaw = this.yaw - this.compensation;
  }

  updateTurn(dt, ix, iz, moving) {
    this._advanceOrbit(dt);
    if (this.orbiting) {
      this.moveRefYaw = this.yaw;
      return;
    }
    const T = TURN, mag = Math.hypot(ix,iz);
    const active = moving && mag >= T.minMag;
    // A dodge suspends steering without releasing a physically held stick.
    const angle = mag >= T.minMag ? Math.atan2(Math.abs(ix),-iz) / D2R : 0;

    // A little slack in both thresholds prevents thumb jitter from
    // restarting the timer. Once committed, finish even on early release.
    if (this.latched && angle < T.backDeg-10) this.latched = false;
    if (this.turning || this.latched) {
      if (this.turning) this._advanceReversal(dt);
      this.moveRefYaw = this.latched ? this.turnFrom : this.targetYaw;
      return;
    }

    const pullingBack = active && angle >= T.backDeg - (this.holdT ? 5 : 0)
      && mag >= (this.holdT ? T.backKeep : T.backStart);
    if (pullingBack) {
      this.steerRate = this.compensation = 0;
      this.moveRefYaw = this.yaw;
      this.holdT += dt;
      if (this.holdT + 1e-10 >= T.hold) {
        this.turnFrom = this.yaw;
        this.turnDelta = ix < -.05 ? -Math.PI : Math.PI;
        this.targetYaw = wrapPi(this.turnFrom + this.turnDelta);
        this.pendingYaw = this.holdT = 0;
        this.turning = this.latched = true;
        this.turnT = 0;
        this._advanceReversal(dt);
      }
      return;
    }
    this.holdT = 0;
    this._steer(dt, ix, angle, active);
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
    // Ease starts, stops and terrain steps while keeping a fast-moving
    // player within 35 cm of center. World bending follows the true player.
    const dx = x-this.focusX, dz = z-this.focusZ;
    const gap = Math.hypot(dx,dz);
    if (this.focusX === null || gap > 2 || Math.abs(this.y-y) > 3) {
      this.focusX=x; this.focusZ=z; this.y=y;
    } else {
      const lag = Math.min(Math.exp(-14*dt), .35 / Math.max(gap,.001));
      this.focusX=x-dx*lag; this.focusZ=z-dz*lag;
      this.y = damp(this.y,y,9,dt);
    }
    this.place(this.cam, this.focusX, this.y, this.focusZ, this.ahead);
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
