// The pile collapse: after the boss dies the pile face slumps south over the arena, grey blocks rain down, and the player is crushed (scripted).
import * as THREE from 'three';
import { CFG } from 'sh/config';
import { rng, lerp, smooth } from 'sh/util';

export class Collapse {
  constructor(gfx, level, world, player, camera, ui) {
    this.gfx = gfx; this.level = level; this.world = world; this.player = player; this.camera = camera; this.ui = ui;
    this.N = CFG.collapse.blocks; this.active = false; this.t = 0; this.impacted = false; this.cb = null;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    this.mesh = new THREE.InstancedMesh(geo, gfx.lambert(0xffffff), this.N); this.mesh.frustumCulled = false; this.mesh.visible = false; gfx.scene.add(this.mesh);
    this.b = []; const c = new THREE.Color(), R = rng(42);
    for (let i = 0; i < this.N; i++) { this.b.push({ x: 0, y: -50, z: 0, vx: 0, vy: 0, vz: 0, s: 1, rx: R() * 6, ry: R() * 6, spin: (R() - 0.5) * 5, delay: 0, landed: false, target: false }); c.set(R() < 0.5 ? 0x8f8a78 : 0x6f6b5c); this.mesh.setColorAt(i, c); }
    this.d = new THREE.Object3D();
  }

  start(onImpact) {
    this.active = true; this.t = 0; this.impacted = false; this.cb = onImpact; this.mesh.visible = true;
    const R = rng((Math.random() * 1e6) | 0), K = CFG.collapse, pl = this.player;
    this.b.forEach((b, i) => {
      const targeted = i < 10;
      b.s = targeted ? lerp(1.6, 2.8, R()) : lerp(0.7, 2.4, R()); b.landed = false; b.target = targeted;
      b.delay = K.rumble * 0.55 + R() * (K.rumble + K.fall * 0.7) * (targeted ? 0.9 : 1);
      b.x = targeted ? 0 : lerp(-11, 11, R()); b.z = lerp(-124, -114, R()); b.y = this.level.terrainY(b.x, b.z) + lerp(16, 30, R());
      b.vx = (R() - 0.5) * 1.5; b.vz = lerp(2, 6, R()); b.vy = 0;
      if (targeted) { b.pending = true; } // aimed at wherever the player stands when it is released
    });
    this.camera.shake(0.07, K.rumble);
  }

  update(dt) {
    if (!this.active) return;
    const K = CFG.collapse, pl = this.player, lvl = this.level; this.t += dt;
    // pile face slumps south
    const k = smooth(this.t / (K.rumble + K.fall)); this.world.setMound('waiting_pile', 0, k * 7, 1 - 0.22 * k); this.world.setMound('waiting_pile_w', 0, k * 4, 1 - 0.12 * k); this.world.setMound('waiting_pile_e', 0, k * 4, 1 - 0.12 * k);
    if (this.t < K.rumble) this.camera.shake(0.05 + 0.1 * this.t / K.rumble, 0.2);
    else if (!this.impacted) this.camera.shake(0.18, 0.2);
    let landed = 0;
    for (let i = 0; i < this.N; i++) {
      const b = this.b[i];
      if (this.t < b.delay) { this.d.position.set(0, -60, 0); this.d.scale.set(0.001, 0.001, 0.001); this.d.updateMatrix(); this.mesh.setMatrixAt(i, this.d.matrix); continue; }
      if (b.pending) { b.pending = false; const sp = 14; b.x = pl.x + (Math.random() - 0.5) * 1.2; b.z = pl.z + (Math.random() - 0.5) * 1.0 - 2.4; b.y = lvl.terrainY(b.x, b.z) + 18; b.vx = 0; b.vz = 2.4 / ((2 * 18 / 24) ** 0.5); b.vy = 0; }
      if (!b.landed) {
        b.vy -= 24 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.z += b.vz * dt;
        const gy = lvl.terrainY(b.x, b.z) + b.s * 0.45;
        if (b.y <= gy) { b.y = gy; b.landed = true; if (b.s > 1.6) this.camera.shake(0.22, 0.25); }
      }
      if (b.landed) landed++;
      b.rx += b.spin * dt * (b.landed ? 0 : 1);
      this.d.position.set(b.x, b.y, b.z); this.d.rotation.set(b.rx, b.ry, 0); this.d.scale.set(b.s, b.s * 0.85, b.s); this.d.updateMatrix(); this.mesh.setMatrixAt(i, this.d.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    // impact on the player: when the first aimed block lands
    if (!this.impacted && this.b.slice(0, 10).some((b) => b.landed && this.t >= b.delay)) {
      this.impacted = true; this.camera.shake(0.7, 0.9); this.ui.flash(0.85, 0.7);
      if (this.cb) this.cb();
    }
  }
}
