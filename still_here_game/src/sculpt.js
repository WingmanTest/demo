// Build one indexed, skinned surface per costume. Sections run bottom to top,
// +Z is forward. All colors are sRGB paint swatches, converted before blending.
import * as T from 'three';
export const V = (...a) => new T.Vector3(...a),
  TAU = Math.PI * 2;
const { sin, cos } = Math;
export function sculpt(paints = null) {
  const p = [],
    c = [],
    idx = [],
    skin = [],
    wt = [],
    surfaces = [],
    bones = [],
    bind = [],
    vcol = new T.Color();
  let current = 0,
    seed = 9917;
  function rnd() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function joint(name, parent, x, y, z) {
    const b = new T.Bone();
    b.name = name;
    const n = bones.length,
      pt = V(x, y, z);
    b.position.copy(pt);
    if (parent != null) {
      b.position.sub(bind[parent]);
      bones[parent].add(b);
    }
    bones.push(b);
    bind.push(pt);
    return n;
  }
  const use = (j) => {
    current = j;
  };
  function vert(a, col, gain = 1, mix = 0) {
    const i = p.length / 3;
    p.push(...a);
    if (paints) surfaces.push(...(paints.get(col) || [4, 218, 0, 0]));
    vcol.setHex(col).multiplyScalar(gain * (0.94 + rnd() * 0.12));
    c.push(vcol.r, vcol.g, vcol.b);
    const parent = bones[current].parent;
    skin.push(current, mix && parent ? bones.indexOf(parent) : 0, 0, 0);
    wt.push(1 - mix, mix, 0, 0);
    return i;
  }
  function rings(rows, n, col, form, cap = true) {
    let prev, first;
    rows.forEach((row, j) => {
      const ring = [];
      for (let i = 0; i < n; i++) {
        const t = (TAU * i) / n,
          q = form(row, t, i, j);
        ring.push(vert(q.p, q.color ?? col, q.gain ?? 1, q.mix));
      }
      if (prev)
        for (let i = 0; i < n; i++) {
          const k = (i + 1) % n;
          idx.push(prev[i], prev[k], ring[i], ring[i], prev[k], ring[k]);
        }
      if (!j) first = ring;
      prev = ring;
    });
    if (cap)
      for (let i = 1; i < n - 1; i++) idx.push(first[0], first[i + 1], first[i], prev[0], prev[i], prev[i + 1]);
  }
  // Each profile section is [height, width radius, depth radius, depth offset, X offset, shade, parent weight].
  function shape(col, rows, n = 12, edit, cap = true) {
    if (paints && !edit && n < 18 && !(paints.get(col)?.[3])) n += 4;
    rings(
      rows,
      n,
      col,
      ([y, w, d, z = 0, x = 0, g = 1, mix = 0], t, i, j) => {
        const v = {
          p: [x + w * sin(t), y, z + d * cos(t)],
          gain: g * (0.86 + 0.14 * cos(t) + 0.08 * sin(3 * t + 0.3)),
          mix,
        };
        if (edit) edit(v, t, i, j);
        return v;
      },
      cap,
    );
  }
  function oval(col, x, y, z, w, h, d, tilt = 0, n = 9) {
    shape(
      col,
      [
        [-0.98, 0.13],
        [-0.65, 0.77],
        [0, 1],
        [0.69, 0.75],
        [0.985, 0.115],
      ].map(([dy, k]) => [y + h * dy, w * k, d * k, z, x, 1 + dy * 0.22]),
      n,
      (v) => {
        const a = v.p[0] - x,
          b = v.p[1] - y;
        v.p[0] = x + a * cos(tilt) - b * sin(tilt);
        v.p[1] = y + b * cos(tilt) + a * sin(tilt);
      },
    );
  }
  // Tapered stroke with an arbitrary spine. Last two fields control the radii.
  function sweep(col, path, n = 6) {
    let last;
    const frames = path.map((a, i) => {
      const next = path[Math.min(i + 1, path.length - 1)],
        prev = path[Math.max(0, i - 1)];
      const tangent = V(next[0] - prev[0], next[1] - prev[1], next[2] - prev[2]).normalize();
      const u = last || (Math.abs(tangent.x) < 0.91 ? V(1, 0, 0) : V(0, 0, 1));
      const w = u.clone().cross(tangent).normalize();
      last = tangent.clone().cross(w).normalize();
      return [last, w];
    });
    rings(path, n, col, ([x, y, z, r, h = r, g = 1], t, i, j) => {
      const [u, w] = frames[j];
      const a = V(x, y, z)
        .addScaledVector(u, r * sin(t))
        .addScaledVector(w, h * cos(t));
      return { p: a.toArray(), gain: g * (0.85 + 0.15 * cos(t)) };
    });
  }
  function strip(col, path) {
    let a, b;
    for (const [l, r, g = 1] of path) {
      const x = vert(l, col, 0.78 * g),
        y = vert(r, col, 1.14 * g);
      if (a !== undefined) idx.push(a, b, x, x, b, y);
      a = x;
      b = y;
    }
  }
  function finish() {
    const geo = new T.BufferGeometry();
    for (const [k, l, data] of [
      ['position', 3, p],
      ['color', 3, c],
      ['skinWeight', 4, wt],
    ])
      geo.setAttribute(k, new T.Float32BufferAttribute(data, l));
    geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(skin, 4));
    if (paints) geo.setAttribute('_surface', new T.Uint8BufferAttribute(surfaces, 4, true));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return { geo, bones };
  }
  return { joint, use, shape, oval, sweep, strip, finish };
}
