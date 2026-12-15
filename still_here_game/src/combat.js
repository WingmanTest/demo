// Shared combat helpers: hit-test shapes, ground telegraphs, the player's swing-arc flash, damage resolution.
import * as THREE from 'three';
import { bus } from 'sh/events';
import { sectorGeo, rectGeo } from 'sh/actor';
import { angDiff } from 'sh/util';

const RAD = Math.PI / 180;

export function inSector(ox, oz, yaw, r, arcDeg, tx, tz, tr) {
  const dx = tx - ox, dz = tz - oz, d = Math.hypot(dx, dz);
  if (d > r + tr) return false;
  if (d < tr + 0.05) return true;
  const slack = Math.asin(Math.min(1, tr / Math.max(d, 0.001)));      // forgiving at the edges
  return Math.abs(angDiff(yaw, Math.atan2(dx, dz))) <= arcDeg * RAD / 2 + slack;
}
export function inCircle(ox, oz, r, tx, tz, tr) { return Math.hypot(tx - ox, tz - oz) <= r + tr; }
export function inRect(ox, oz, yaw, w, len, tx, tz, tr) {
  const dx = tx - ox, dz = tz - oz, s = Math.sin(yaw), c = Math.cos(yaw);
  const lz = dx * s + dz * c, lx = dx * c - dz * s;               // local frame: +Z forward
  return lz >= -tr && lz <= len + tr && Math.abs(lx) <= w / 2 + tr;
}

let mats = null;
export class Telegraphs {
  constructor(gfx, level) {
    this.gfx = gfx; this.level = level; this.active = new Set();
    mats = mats || {
      out: gfx.basic(0xff3a2a, { transparent: true, opacity: 0.22, depthTest: false, depthWrite: false, side: THREE.DoubleSide }),
      fill: gfx.basic(0xff3a2a, { transparent: true, opacity: 0.38, depthTest: false, depthWrite: false, side: THREE.DoubleSide }),
      arc: gfx.basic(0xf2e4c0, { transparent: true, opacity: 0.4, depthTest: false, depthWrite: false, side: THREE.DoubleSide })
    };
    this.arc = new THREE.Mesh(sectorGeo(120), mats.arc); this.arc.visible = false; this.arc.renderOrder = 3; this.arc.frustumCulled = false; gfx.scene.add(this.arc); this.arcT = 0; this.arcDur = 0.14;
  }

  // shape: {shape:'circle'|'sector'|'rect', radius, arcDeg, width, length}
  create(def) {
    const g = new THREE.Group(); let geo, outS, fillS;
    if (def.shape === 'rect') { geo = rectGeo(def.width); } else geo = sectorGeo(def.shape === 'circle' ? 360 : def.arcDeg);
    const out = new THREE.Mesh(geo, mats.out), fill = new THREE.Mesh(geo, mats.fill);
    out.renderOrder = 2; fill.renderOrder = 2; out.frustumCulled = false; fill.frustumCulled = false;
    const full = def.shape === 'rect' ? [1, 1, def.length] : [def.radius, 1, def.radius];
    out.scale.set(full[0], 1, full[2]); g.add(out, fill);
    const t = { group: g, fill, full, def };
    t.set = (x, z, yaw, p) => {
      g.position.set(x, this.level.terrainY(x, z) + 0.1, z); g.rotation.y = yaw;
      if (def.shape === 'rect') fill.scale.set(1, 1, Math.max(0.001, full[2] * p)); else fill.scale.set(Math.max(0.001, full[0] * p), 1, Math.max(0.001, full[2] * p));
    };
    this.gfx.scene.add(g); this.active.add(t);
    return t;
  }
  remove(t) { if (!t) return; this.gfx.scene.remove(t.group); this.active.delete(t); }

  flashArc(x, z, yaw, range, arcDeg) {
    this.arc.geometry = sectorGeo(arcDeg); this.arc.scale.set(range, 1, range);
    this.arc.position.set(x, this.level.terrainY(x, z) + 0.12, z); this.arc.rotation.y = yaw; this.arc.visible = true; this.arcT = this.arcDur; mats.arc.opacity = 0.4;
  }
  update(dt) {
    if (this.arc.visible) { this.arcT -= dt; mats.arc.opacity = Math.max(0, 0.4 * this.arcT / this.arcDur); if (this.arcT <= 0) this.arc.visible = false; }
  }
}

export function dmgNumber(x, y, z, text, kind) { bus.emit('damageNumber', { x, y, z, text, kind }); }
