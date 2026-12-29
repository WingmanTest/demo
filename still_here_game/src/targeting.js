// Auto-targeting (core feature). Every attack and every skill slot calls snapForAction(): it picks the best enemy in range
// (score = distance + how far it is from the aim direction), turns the player to face it instantly and, if it is slightly out of reach,
// closes the gap with a lunge. The target is sticky (until it dies / leaves range), can be locked by tapping the enemy, and is shown by a marker.
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { clamp, yawOf, angDiff } from 'sh/util';

export class Targeting {
  constructor(gfx, level) {
    this.gfx = gfx; this.level = level; this.current = null; this.locked = false; this.t = 0; this.sc = { x: 0, y: 0, vis: false };
    const mk = (a, b, col, op) => { const g = new THREE.RingGeometry(a, b, 32); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, gfx.basic(col, { transparent: true, opacity: op, depthTest: true, depthWrite: false, side: THREE.DoubleSide })); m.renderOrder = 2; m.frustumCulled = false; return m; };
    this.ring = mk(0.695, 0.744, 0xe8c070, 0.55); this.lockRing = mk(0.855, 0.908, 0xff6a4a, 0.85);
    this.group = new THREE.Group(); this.group.add(this.ring, this.lockRing); this.group.visible = false; this.group.frustumCulled = false; gfx.scene.add(this.group);
  }

  edgeDist(p, f) { return Math.hypot(f.x - p.x, f.z - p.z) - f.radius; }
  valid(p, f) { return f && f.targetable && p.alive && this.edgeDist(p, f) <= CFG.targeting.keepRange; }

  // lower is better
  score(p, f, aimYaw) {
    const T = CFG.targeting, d = Math.max(0, this.edgeDist(p, f));
    if (d > T.range) return Infinity;
    const ang = Math.abs(angDiff(aimYaw, yawOf(f.x - p.x, f.z - p.z)));
    return T.wDist * d / T.range + T.wAngle * ang / Math.PI;
  }
  aimYaw(p, input) { return input && input.move.mag > 0.2 ? Math.atan2(input.move.x, input.move.y) : p.yaw; }

  best(p, foes, aimYaw) { let b = null, bs = Infinity; for (const f of foes.list) { if (!f.targetable) continue; const s = this.score(p, f, aimYaw); if (s < bs) { bs = s; b = f; } } return { foe: b, score: bs }; }

  // per frame: keep / drop / auto-retarget, and place the marker
  update(dt, p, foes, input) {
    this.t += dt;
    if (this.current && !this.valid(p, this.current)) { this.current = null; this.locked = false; }
    if (p.alive) {
      const aim = this.aimYaw(p, input), b = this.best(p, foes, aim);
      if (!this.current) this.current = b.foe;
      else if (!this.locked && b.foe && b.foe !== this.current && b.score + CFG.targeting.switchMargin < this.score(p, this.current, aim)) this.current = b.foe;
    } else { this.current = null; this.locked = false; }
    const f = this.current;
    this.group.visible = !!f;
    if (f) {
      const s = f.radius / 0.45 * (1 + 0.05 * Math.sin(this.t * 5));
      this.group.position.set(f.x, this.level.terrainY(f.x, f.z) + 0.102, f.z); this.group.scale.set(s, 1, s); this.group.rotation.y = this.t * 0.8;
      this.group.rotation.x = -Math.atan((this.level.terrainY(f.x, f.z + 1) - this.level.terrainY(f.x, f.z - 1)) / 2);
      this.lockRing.visible = this.locked; this.ring.material.opacity = this.locked ? 0.85 : 0.5;
    }
  }

  lock(f) { if (this.current === f && this.locked) { this.locked = false; return false; } this.current = f; this.locked = true; return true; }

  // tap an enemy on screen to lock it (tap it again to release). returns true if a foe was hit
  tapLock(x, y, p, foes, camera) {
    let b = null, bd = CFG.targeting.tapRadiusPx;
    for (const f of foes.list) {
      if (!f.targetable || this.edgeDist(p, f) > CFG.targeting.lockRange) continue;
      camera.worldToScreen(f.x, this.level.terrainY(f.x, f.z) + (f.tapY ?? f.height * 0.5), f.z, this.sc);
      const d = Math.hypot(this.sc.x - x, this.sc.y - y); if (d < bd) { bd = d; b = f; }
    }
    if (!b) return false; this.lock(b); return true;
  }

  // The shared hook: face the target instantly and close the gap if it is slightly out of reach.
  // returns { target, d (edge distance before the snap), inReach, closed }
  snapForAction(p, reach, gapClose, input) {
    const T = CFG.targeting; let f = this.current;
    if (!this.valid(p, f)) { const b = this.best(p, this.foes || { list: [] }, this.aimYaw(p, input)); f = b.foe; if (f) { this.current = f; this.locked = false; } }
    if (!f) return { target: null, d: Infinity, inReach: false, closed: false };
    const dx = f.x - p.x, dz = f.z - p.z, d = Math.max(0, Math.hypot(dx, dz) - f.radius);
    p.yaw = yawOf(dx, dz);
    let closed = false;
    if (!p.encumbered && d > reach * 0.85 && d <= reach + (gapClose === undefined ? T.gapClose : gapClose)) { p.impulse(Math.max(0, d - reach * T.closeTo), dx, dz); closed = true; }
    return { target: f, d, inReach: d <= reach * 0.85, closed };
  }
}
