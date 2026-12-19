import {reserved,verge} from './lanes11.js?v=1';
// Measurements are in GLB space. Only the transforms change per streamed instance.
import * as T from 'three';
import { zoneAt } from 'sh/openworld_data';
import { trail, halfWidth } from './land10.js?v=5';
const profiles = new WeakMap();
function measure(tpl, name) {
  if (profiles.has(tpl)) return profiles.get(tpl);
  tpl.updateMatrixWorld(true);
  const trunk = name.startsWith('tree_'),
    cluster = name === 'ph_mossy_boulder_cluster';
  const pieces = [],
    all = new T.Box3(),
    v = new T.Vector3();
  tpl.traverse((m) => {
    if (!m.isMesh) return;
    const a = m.geometry.attributes.position,
      box = new T.Box3();
    for (let i = 0; i < a.count; i++) {
      v.fromBufferAttribute(a, i).applyMatrix4(m.matrixWorld);
      all.expandByPoint(v);
      if (v.y <= (trunk ? 0.85 : 1.6)) box.expandByPoint(v);
    }
    if (!box.isEmpty()) pieces.push(box);
  });
  const lower = pieces.reduce((b, k) => b.union(k), new T.Box3());
  if (lower.isEmpty()) lower.copy(all);
  const boxes = cluster ? pieces : [lower];
  const radius = Math.hypot(Math.max(-all.min.x, all.max.x), Math.max(-all.min.z, all.max.z));
  const data = { boxes, radius, cluster, trunk };
  profiles.set(tpl, data);
  return data;
}

// Check the entire depth of the rotated prop against the winding lane.
// Keep the same chunk owner, even when the preferred shoulder lies outside it.
export function scatterX(tpl, name, x, z, scale, size) {
  const zone = zoneAt(x, z);
  const r = measure(tpl, name).radius * scale;
  let lo = Infinity,
    hi = -Infinity;
  if (Math.abs(x - zone.spawn[0]) < r + 28) {
    for (let j = -Math.ceil(r); j <= Math.ceil(r); j++) {
      const [dist, fade] = trail(zone.spawn[0], z + j, zone);
      if (!fade) continue;
      const mid = zone.spawn[0] - dist;
      const pad = halfWidth(zone) + 1 + Math.sqrt(Math.max(0, r * r - j * j));
      lo = Math.min(lo, mid - pad);
      hi = Math.max(hi, mid + pad);
    }
  }
  const safe = (px) =>
    !reserved(px,z,r) && verge(px,z,zone)>r+1 &&
    Math.round(px / size) === Math.round(x / size) &&
    Math.hypot(px - zone.spawn[0], z - zone.spawn[1]) > r + 2 &&
    !zone.pois.some((p) => Math.hypot(px - p.x, z - p.z) < r + 6);
  if (x <= lo || x >= hi) return safe(x) ? x : null;
  const first = x - lo < hi - x ? lo : hi,
    other = first === lo ? hi : lo;
  return safe(first) ? first : safe(other) ? other : null;
}

// Each scanned boulder has its own local origin offset and support height.
// Avoid moving the entire group up to the highest side of a slope.
export function settle(tpl, inst, name, ground, x, z, angle, scale, y) {
  const { boxes, cluster } = measure(tpl, name);
  const c = Math.cos(angle) * scale,
    s = Math.sin(angle) * scale;
  for (let i = 0; i < boxes.length; i++) {
    const box = boxes[i],
      q = box.getCenter(new T.Vector3()),
      d = box.getSize(new T.Vector3());
    const sample = (u, v) => ground(x + c * u + s * v, z - s * u + c * v);
    const floor = Math.min(
      sample(q.x, q.z),
      sample(q.x - 0.24 * d.x, q.z),
      sample(q.x + 0.24 * d.x, q.z),
      sample(q.x, q.z - 0.24 * d.z),
      sample(q.x, q.z + 0.24 * d.z),
    );
    const target = floor - (box.min.y + (cluster ? 0.32 : 0.18)) * scale;
    if (!cluster) return target;
    inst.children[i].position.y += (target - y) / scale;
  }
  return y;
}

export function fit(level, tpl, name, key, x, z, angle, scale) {
  const { boxes, trunk, cluster } = measure(tpl, name);
  const c = Math.cos(angle),
    s = Math.sin(angle);
  for (const box of boxes) {
    const mid = box.getCenter(new T.Vector3()).multiplyScalar(scale);
    const size = box.getSize(new T.Vector3());
    const extent = (d) =>
      scale * (trunk ? Math.min(0.44, Math.max(0.16, d * 0.4)) : Math.max(0.11, d * (cluster ? 0.36 : 0.43)));
    const hx = extent(size.x),
      hz = extent(size.z);
    level.addCollider({
      chunkKey: key,
      x: x + c * mid.x + s * mid.z,
      z: z - s * mid.x + c * mid.z,
      c,
      s,
      hx,
      hz,
      ext: Math.hypot(hx, hz),
    });
  }
}
