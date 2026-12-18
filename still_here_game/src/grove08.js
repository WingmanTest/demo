// Prologue forestry. Only the render representation changes. Level data and
// the entire original collider registration path live outside this module.
import * as T from 'three';
import { rng } from 'sh/util';
const V = (x, y, z) => new T.Vector3(x, y, z),
  pi = Math.PI,
  tau = pi * 2;
const up = V(0, 1, 0),
  cl = (x) => Math.min(1, Math.max(0, x));
const will = 0,
  pine = 1,
  plank = 2,
  end = 3,
  leaf = 4;
export const woodsOn = new URLSearchParams(location.search).get('timber') !== '0';
export const replaced = (p) =>
  woodsOn && /^(h_tree_dead_|n_deadtree_|h_tree_pine_|d_trunk_medium_A$)/.test(p.a);

// Parallel-transport rings let grain follow a fork or bent root without
// projecting vertical stripes across horizontal limbs.
function stream() {
  let pivot = null;
  const P = [],
    C = [],
    U = [],
    D = [],
    I = [],
    B = [],
    tc = new T.Color();
  const vert = (p, col, gain, u, v, kind, moss = 0, sway = 0, fade = 0) => {
    P.push(p.x, p.y, p.z);
    tc.set(col).multiplyScalar(gain);
    C.push(tc.r, tc.g, tc.b);
    U.push(u, v);
    D.push(kind, moss, sway, pivot ? 1 : 0);
    B.push(...(pivot || [0, 0, 0]));
    return U.length / 2 - 1;
  };
  function tube(path, radii, opts = {}) {
    const {
      sink = false,
      startCut = false,
      kind = will,
      wood = 0x72564a,
      sides = 7,
      steps = path.length - 1,
      phase = 0,
      reach = 0.46,
      scale = 1.7,
      rib = 0.1,
      cut = false,
      broken = 0,
      moss = 0,
      flat = 1,
      dim = 1,
    } = opts;
    const curve = new T.CatmullRomCurve3(path, false, 'centripetal'),
      base = U.length / 2;
    let axis,
      dist = 0,
      prev,
      last,
      first;
    for (let j = 0; j <= steps; j++) {
      const t = j / steps,
        at = t * (path.length - 1),
        ix = Math.min(path.length - 2, Math.floor(at)),
        r = T.MathUtils.lerp(radii[ix], radii[ix + 1], at - ix);
      const p = curve.getPoint(t),
        n = curve.getTangent(t);
      if (!axis) axis = Math.abs(n.y) > 0.94 ? V(1, 0, 0) : up.clone().cross(n).normalize();
      axis.addScaledVector(n, -n.dot(axis)).normalize();
      const bin = n.clone().cross(axis).normalize();
      if (prev) dist += prev.distanceTo(p);
      prev = p;
      const ring = [];
      for (let k = 0; k <= sides; k++) {
        const u = k / sides,
          a = tau * u,
          b = a + 0.13 * Math.sin(t * 2 + phase);
        const groove =
          Math.sin(5 * a + phase + t * 1.2) * 0.6 +
          Math.sin(3 * a + t + phase) * 0.7 +
          0.35 * Math.cos(11 * a + phase);
        const w = r * (1 + rib * groove),
          point = p
            .clone()
            .addScaledVector(axis, w * Math.cos(b))
            .addScaledVector(bin, w * Math.sin(b) * flat);
        if (j === 0 && startCut) point.addScaledVector(n, r * 0.25 * Math.sin(5 * a + 0.9));
        if (j === steps && broken)
          point.addScaledVector(n, broken * (0.15 + 0.65 * Math.sin(3 * a + phase) + 0.32 * Math.cos(7 * a)));
        const damp = moss * (0.8 + 0.25 * Math.sin(5 * a + t * 4)) * (1 - 0.58 * t);
        vert(
          point,
          wood,
          dim * (0.94 + 0.13 * groove) * (sink ? 1 - 0.88 * t : 1),
          phase + u * reach,
          0.21 * phase + dist / scale,
          kind,
          damp,
        );
        ring.push(point);
        if (k < sides && j < steps) {
          const l = base + j * (sides + 1) + k,
            h = l + sides + 1;
          I.push(l, l + 1, h, l + 1, h + 1, h);
        }
      }
      if (j === 0) first = { ring, n, p };
      if (j === steps) last = { ring, n, p };
    }
    for (const e of [cut && last, startCut && first]) {
      if (!e) continue;
      const { ring, n, p } = e;
      const first = vert(p, 0xb88c5d, dim, 0.5, 0.5, end);
      for (let i = 0; i <= sides; i++) {
        const a = (tau * i) / sides + phase;
        vert(ring[i], 0x986d46, dim, 0.5 + 0.421 * Math.cos(a), 0.5 + 0.421 * Math.sin(a), end);
        if (i < sides) {
          if (e === last) I.push(first, first + 1 + i, first + 2 + i);
          else I.push(first, first + 2 + i, first + 1 + i);
        }
      }
    }
  }
  function frond(p, q, width, col, wind, fade = 0) {
    const d = q.clone().sub(p),
      right = V(d.z, 0, -d.x).normalize().multiplyScalar(width);
    const m = p.clone().addScaledVector(d, 0.47),
      peak = m.clone().addScaledVector(up, width * 0.46);
    const i = vert(p, col, 0.43, 0, 0, leaf, 0, wind * 0.35, fade);
    vert(m.clone().add(right), col, 0.86, 0, 0.5, leaf, 0, wind * 0.8, fade);
    vert(q, col, 1.36, 1, 1, leaf, 0, wind, fade);
    vert(m.clone().sub(right), col, 0.68, 1, 0.5, leaf, 0, wind * 0.8, fade);
    vert(peak, col, 1.14, 0.5, 0.5, leaf, 0, wind * 0.7, fade);
    I.push(i, i + 1, i + 4, i + 1, i + 2, i + 4, i + 2, i + 3, i + 4, i + 3, i, i + 4);
  }
  function board(a, b, w, h, col, seed) {
    const n = b.clone().sub(a),
      len = n.length();
    n.normalize();
    const i = Math.abs(n.y) > 0.83 ? V(1, 0, 0) : V(0, 1, 0);
    i.addScaledVector(n, -n.dot(i)).normalize();
    const k = n.clone().cross(i).normalize();
    const rectangle = (p) =>
      [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([x, z]) =>
        p
          .clone()
          .addScaledVector(i, w * x)
          .addScaledVector(k, h * z),
      );
    const low = rectangle(a),
      high = rectangle(b);
    function face(points, uvs, kind) {
      const m = U.length / 2;
      points.forEach((p, j) => vert(p, col, 1, ...uvs[j], kind));
      I.push(m, m + 1, m + 2, m, m + 2, m + 3);
    }
    for (let j = 0; j < 4; j++) {
      const t = (j + 1) % 4,
        y = ((Math.floor(seed * 20 + j) % 12) + 0.12) / 12;
      face(
        [low[j], low[t], high[t], high[j]],
        [
          [seed, y],
          [seed, y + 0.056],
          [seed + len / 1.9, y + 0.056],
          [seed + len / 1.9, y],
        ],
        plank,
      );
    }
    const uv = [
      [0.24, 0.24],
      [0.76, 0.24],
      [0.76, 0.76],
      [0.24, 0.76],
    ];
    face(high, uv, end);
    face(low.reverse(), uv, end);
  }
  function geometry() {
    const g = new T.BufferGeometry();
    for (const [name, a, n] of [
      ['position', P, 3],
      ['color', C, 3],
      ['uv', U, 2],
      ['timber', D, 4],
      ['pivot', B, 3],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(a, n));
    g.setIndex(I);
    g.computeVertexNormals();
    return g;
  }
  return { cluster: (x) => (pivot = x), tube, frond, board, geometry, index: () => I.length };
}

// Woodland floor clusters: a few curved fern rachises and small shelf fungi.
// Positions use the level's native height function.
function understory(S, L, x, z, density, seed) {
  const R = rng(seed);
  for (let j = 0; j < density; j++) {
    const a = R() * tau,
      w = 0.52 + 0.88 * R(),
      X = x + Math.cos(a) * w,
      Z = z + Math.sin(a) * w;
    const origin = V(X, L.terrainY(X, Z) - 0.078, Z),
      h = 0.16 + 0.21 * R();
    for (let k = 0; k < 4; k++) {
      const phi = k * 2.4 + j,
        dir = V(Math.cos(phi), 0, Math.sin(phi)),
        side = V(-dir.z, 0, dir.x);
      const at = (t) =>
        origin
          .clone()
          .addScaledVector(dir, t * h)
          .addScaledVector(up, h * (1.92 * t - 1.27 * t * t));
      const col = [0x757a42, 0x45603c, 0x64774d, 0x405a45][k % 4];
      S.frond(origin, at(0.97), h * 0.068, col, 0.011);
      for (let s = 1; s <= 4; s++)
        for (const sign of [-1, 1]) {
          const v = at(0.18 * s);
          S.frond(
            v,
            at(0.18 * s + 0.23).addScaledVector(side, sign * h * (0.31 - 0.04 * s)),
            h * 0.062,
            col,
            0.015,
          );
        }
    }
  }
}
function brackets(S, x, y, z, scale) {
  for (let k = 0; k < 5; k++) {
    const r = scale * [0.68, 1.2, 0.55, 0.95, 0.68][k];
    const p = V(x + Math.cos(k * 1.9) * 0.078, y + 0.078 * k, z + 0.032 * Math.sin(k * 1.37));
    S.tube(
      [p, p.clone().add(V(0, 0.014, 0.006)), p.clone().add(V(0, 0.041, 0.002))],
      [r * 0.76, r, r * 0.38],
      { sides: 10, kind: plank, wood: 0xae7346, flat: 0.7, cut: true, dim: 0.71, phase: k * 0.222 },
    );
  }
}

function ash(S, L) {
  const R = rng(997),
    x = -5.18,
    z = -2.8,
    Y = L.terrainY(x, z),
    v = (a, b, c) => V(x + a, Y + b, z + c);
  const bark = { sides: 14, steps: 13, phase: 0.72, rib: 0.135, reach: 1.0, scale: 2.38, wood: 0x685043 };
  S.tube(
    [
      v(0, -0.25, 0),
      v(0.05, 0.38, 0.03),
      v(0.23, 1.23, 0.06),
      v(0.14, 1.93, 0.03),
      v(-0.13, 2.58, -0.15),
      v(0.08, 3.17, -0.1),
      v(0.41, 3.92, 0),
      v(0.16, 4.84, -0.25),
    ],
    [0.77, 0.54, 0.375, 0.34, 0.32, 0.27, 0.2, 0.105],
    { ...bark, steps: 25, sides: 21, moss: 0.95, cut: true, broken: 0.09 },
  );
  // Windward roots dip below the sampled terrain at their outer tips.
  for (let i = 0; i < 8; i++) {
    const a = (tau * i) / 8 + 0.36 * R(),
      rad = 0.93 + 0.94 * R(),
      h = 0.41 + R() * 0.66;
    const foot = (s, l, y) => {
      const X = x + s * rad * Math.cos(a) - l * Math.sin(a),
        Z = z + s * rad * Math.sin(a) + l * Math.cos(a);
      return V(X, L.terrainY(X, Z) + y, Z);
    };
    const j = (R() - 0.5) * 0.81;
    S.tube(
      [
        v(0.11, h, 0.02),
        foot(0.23, j * 0.35, 0.39),
        foot(0.43, j, 0.081),
        foot(0.69, j * 0.75, -0.01),
        foot(0.83, j * 1.08, -0.064),
        foot(1, j * 1.6, -0.181),
      ],
      [0.181, 0.211, 0.142, 0.094, 0.042, 0.012],
      { ...bark, sides: 8, steps: 9, phase: i * 0.473, sink: true, moss: 1.52, reach: 0.63 },
    );
    S.tube(
      [foot(0.43, j, 0.075), foot(0.65, j + 0.26, -0.024), foot(0.84, j + 0.33, -0.147)],
      [0.084, 0.057, 0.007],
      { sides: 6, steps: 4, phase: i * 0.47, sink: true, moss: 1.25 },
    );
  }
  understory(S, L, x, z, 9, 7764);
  brackets(S, x + 0.348, Y + 0.47, z + 0.37, 0.118);
  // The low bough cradles the existing iron hanger at x+2.13.
  S.tube(
    [
      v(-0.1, 2.42, -0.16),
      v(0.38, 2.84, -0.03),
      v(0.79, 3.06, 0.09),
      v(1.32, 3.09, 0.15),
      v(1.78, 3.26, 0.055),
      v(2.13, 3.37, 0),
      v(2.56, 3.43, -0.13),
      v(2.95, 3.71, -0.16),
    ],
    [0.285, 0.236, 0.181, 0.149, 0.12, 0.098, 0.065, 0.026],
    { ...bark, reach: 0.72, steps: 18, phase: 0.21, moss: 0.31 },
  );
  for (const [a, b, c, r] of [
    [[0.8, 3, 0.08], [1.02, 3.51, 0.18], [0.91, 3.92, 0.26], 0.102],
    [[1.02, 3.51, 0.18], [1.34, 3.64, 0.22], [1.48, 3.81, 0.25], 0.062],
    [[2.26, 3.4, -0.02], [2.39, 3.89, 0.07], [2.73, 4.11, 0.1], 0.058],
    [[2.44, 3.9, 0.08], [2.38, 4.13, 0.14], [2.23, 4.24, 0.17], 0.029],
    [[1.6, 3.23, 0.09], [1.92, 3.32, -0.33], [2.01, 3.58, -0.56], 0.053],
    [[2.51, 3.44, -0.13], [2.84, 3.4, -0.04], [3.18, 3.51, 0.06], 0.061],
    [[0.17, 1.65, 0.09], [0.49, 1.89, 0.26], [0.59, 2.06, 0.32], 0.141],
  ]) {
    S.tube([v(...a), v(...b), v(...c)], [r, r * 0.74, r > 0.12 ? 0.074 : 0.012], {
      steps: 6,
      reach: 0.36,
      phase: R(),
      cut: true,
      broken: 0.024,
    });
  }
  // Recessed knot, rings of wound wood and climbing tendrils.
  const wound = [v(0.24, 1.43, 0.368), v(0.24, 1.47, 0.425)];
  S.tube(wound, [0.142, 0.137], { sides: 14, cut: true, dim: 0.14 });
  for (let k = 0; k < 3; k++) {
    const ps = [],
      rs = [];
    for (let j = 0; j <= 22; j++) {
      let a = (j * tau) / 22;
      ps.push(
        v(
          0.24 + (0.15 + k * 0.033) * Math.sin(a) - 0.042 * Math.cos(a),
          1.47 + (0.198 + k * 0.06) * Math.cos(a),
          0.398 - k * 0.017,
        ),
      );
      rs.push(0.034 + 0.01 * Math.cos(2 * a));
    }
    S.tube(ps, rs, { sides: 5, reach: 0.22, phase: k * 0.38, wood: 0x916b4a });
  }
  for (let j = 0; j < 5; j++) {
    const ps = [],
      rs = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12,
        a = 0.24 + j * 1.22 + t * 2.28,
        r = 0.32 + 0.31 * Math.pow(1 - t, 4);
      ps.push(v(0.01 + 0.18 * Math.sin(t * 4) + r * Math.sin(a), 0.04 + 2.62 * t, r * Math.cos(a)));
      rs.push(0.044 * (1 - t * 0.89));
    }
    S.tube(ps, rs, { sides: 5, reach: 0.2, wood: 0x484632, moss: 0.81 });
  }
  const greens = [0x414b36, 0x27372e, 0x4a4827, 0x313d39, 0x384038];
  function spray(p, h, canopy) {
    let q = p.clone().add(V(0.13 * R(), -h, 0.08 * R()));
    S.tube([p, q], [0.011, 0.003], { sides: 3, wood: 0x504536 });
    for (let j = 0; j < 10; j++) {
      const at = p.clone().lerp(q, j / 10),
        a = j * 2.39,
        t = 0.06 + 0.091 * R();
      S.frond(
        at,
        at.clone().add(V(Math.cos(a) * t, -0.08 - 0.1 * R(), Math.sin(a) * t)),
        0.017 + 0.016 * R(),
        greens[j % 5],
        0.034,
        canopy,
      );
    }
  }
  for (const [a, b, c] of [
    [0.93, 3.89, 0.25],
    [1.48, 3.81, 0.25],
    [2.73, 4.11, 0.1],
    [3.18, 3.51, 0.06],
    [2.24, 4.24, 0.13],
    [0.73, 2.98, 0.12],
    [2.64, 3.52, -0.08],
  ])
    spray(v(a, b, c), 0.21 + R() * 0.38, 0);
  for (let j = 0; j < 9; j++) {
    let a = j * 2.4,
      dx = Math.cos(a),
      dz = Math.sin(a),
      p = v(0.32, 3.81, 0),
      q = v(0.34 + 1.14 * dx, 4.43 + R() * 0.51, 1.17 * dz),
      r = v(0.31 + dx * (1.98 + R() * 0.64), 4.81 + R() * 0.79, 2.27 * dz);
    S.tube([p, q, r], [0.158, 0.091, 0.023], { steps: 7, sides: 7, phase: R(), reach: 0.43 });
    for (let k = 0; k < 6; k++) {
      const at = q.clone().lerp(r, k / 6),
        tip = at.clone().add(V(R() - 0.43, 0.2 + R() * 0.5, R() - 0.5));
      S.tube([at, tip], [0.039, 0.009], { sides: 4, phase: R() });
      S.cluster(tip);
      for (let m = 0; m < 21; m++) {
        const a = m * 2.4,
          w = 0.23 + R() * 0.31;
        const e = tip.clone().add(V(w * Math.cos(a), R() * 0.57 - 0.35, w * Math.sin(a)));
        S.frond(tip, e, 0.047 + R() * 0.061, greens[m % 5], 0.079, 1);
        if (m === 2) spray(e, 0.29 + R() * 0.69, 1);
      }
      S.cluster(null);
    }
  }
}

function snag(S, L, x, z, h, a, R, near) {
  const y = L.terrainY(x, z),
    w = Math.min(0.45, h * 0.058),
    offset = R() * 0.8 - 0.4;
  const at = (s, r, angle) =>
    V(
      x + r * Math.sin(angle) + Math.sin(7 * s) * s * w * 1.2,
      y + s * h,
      z + r * Math.cos(angle) + s * offset,
    );
  const wood = R() > 0.5 ? 0x735846 : 0x655853;
  const o = {
    wood,
    kind: pine,
    phase: R(),
    moss: 1,
    rib: 0.14,
    scale: 2.2,
    reach: 0.77,
    broken: 0.105,
    cut: true,
    sides: near ? 11 : 6,
  };
  const p = [
    at(-0.035, 0, a),
    at(0.11, w * 0.38, a),
    at(0.32, w * 0.94, a),
    at(0.53, w * 0.4, a),
    at(0.76, w * 1.4, a + 2),
    at(0.91, w * 2, a + 1),
  ];
  S.tube(p, [w * 1.58, w * 1.03, w * 0.87, w * 0.68, w * 0.47, w * 0.27], { ...o, steps: near ? 14 : 6 });
  for (let i = 0; i < (near ? 7 : 4); i++) {
    const u = a + i * 2.4,
      base = p[2 + (i % 3)],
      d = h * (0.096 + R() * 0.162),
      bend = base.clone().add(V(d * 0.66 * Math.sin(u), d * (0.14 + R() * 0.54), d * 0.66 * Math.cos(u)));
    const tip = bend
      .clone()
      .add(V(Math.sin(u - 0.45) * d * 0.48, d * (0.39 + 0.6 * R()), Math.cos(u - 0.45) * d * 0.48));
    S.tube([base, bend, tip], [w * 0.46, w * 0.28, w * 0.11], {
      ...o,
      sides: 5,
      reach: 0.4,
      broken: 0.07,
      moss: 0,
      steps: near ? 5 : 2,
    });
    const end = bend.clone().add(V(d * 0.62 * Math.sin(u + 0.6), d * 0.19, d * 0.6 * Math.cos(u + 0.6)));
    S.tube([bend, end], [w * 0.16, 0.013], { kind: pine, sides: 4, reach: 0.27, wood });
    if (near) {
      S.tube([tip.clone().lerp(bend, 0.41), tip.clone().add(V(0.15, 0.33, 0.13))], [0.052, 0.008], {
        kind: pine,
        sides: 4,
        wood: 0x8a735b,
      });
      const q = at(0.003, w * (2.28 + R() * 1.48), u);
      q.y = L.terrainY(q.x, q.z) - 0.151;
      S.tube([p[1], at(0.02, w * 1.72, u), q], [w * 0.63, w * 0.38, 0.016], {
        ...o,
        cut: false,
        sink: true,
        broken: 0,
        sides: 6,
        steps: 4,
        reach: 0.33,
      });
    }
  }
  if (near) {
    // Torn strips of exposed sapwood below the broken crown.
    for (let i = 0; i < 7; i++) {
      const b = p[5].clone().add(V(w * 0.18 * Math.cos(i), 0, w * 0.18 * Math.sin(i)));
      S.tube(
        [b.clone().add(V(0, -0.23, 0)), b.clone().add(V(0.045, 0.07 + 0.35 * R(), -0.07))],
        [w * 0.128, 0.007],
        { sides: 4, kind: plank, wood: 0xa28360 },
      );
    }
  }
}

function spruce(S, L, x, z, h, a, R) {
  const y = L.terrainY(x, z),
    w = h * 0.028;
  S.tube([V(x, y - 0.3, z), V(x + 0.12, y + h * 0.61, z), V(x - 0.1, y + h, z)], [w, w * 0.52, 0.023], {
    kind: pine,
    phase: R(),
    wood: 0x4c3930,
    sides: 6,
    reach: 1,
    scale: 2.5,
  });
  for (let j = 0; j < 7; j++) {
    const t = j / 7,
      r = h * (0.036 + 0.174 * (1 - t)),
      p = V(x + 0.07, y + h * (0.31 + t * 0.72), z);
    for (let i = 0; i < 7; i++) {
      const q = a + (i * tau) / 7 + j * 2.3,
        dx = Math.cos(q),
        dz = Math.sin(q),
        size = r * (0.72 + 0.39 * R());
      const tip = p.clone().add(V(dx * size, -r * (0.65 + 0.3 * R()), dz * size));
      const col = [0x1b3432, 0x253b3b, 0x314b44, 0x2a4041, 0x384a41][Math.floor(R() * 5)];
      S.frond(p, tip, r * 0.39, col, 0.048);
      if (j % 2 === 0)
        for (const sign of [-1, 1]) {
          const start = p.clone().lerp(tip, 0.4);
          S.frond(
            start,
            tip.clone().add(V(-dz * sign * r * 0.29, -r * 0.21, dx * sign * r * 0.29)),
            r * 0.167,
            col,
            0.072,
          );
        }
    }
  }
}
function winterLog(S, L, x, z, r, az, len, R, stack = 0) {
  // The forward end is sawn. Far end carries a ragged break and a split spur.
  const dir = V(Math.sin(az), 0, Math.cos(az)),
    p = V(x, L.terrainY(x, z) + r * 0.75 + stack, z);
  const A = p.clone().addScaledVector(dir, -len * 0.5),
    B = p.clone().addScaledVector(dir, len * 0.5);
  A.y = L.terrainY(A.x, A.z) + r * 0.65 + stack;
  B.y = L.terrainY(B.x, B.z) + r * 0.84 + stack;
  const mid = p.clone().add(V(-0.031, 0.032, 0.013)),
    wood = 0x775741,
    kind = pine;
  const o = { wood, kind, sides: 14, cut: true, moss: 1.08, reach: 0.94, phase: R(), scale: 1.68 };
  S.tube([A, mid, B], [r * 1.14, r, r * 0.96], {
    ...o,
    kind: will,
    startCut: true,
    phase: 0.13,
    scale: 1.52,
    steps: 8,
    moss: 0.42,
    wood: 0x705540,
  });
  // Raised, peeling runs of bark with a broken rim and soft moss cap.
  const tangent = V(dir.z, 0, -dir.x);
  for (let k = 0; k < 8; k++) {
    const az = 0.41 * k + 0.09 * R();
    const surface = (t, dr) =>
      A.clone()
        .lerp(B, t)
        .addScaledVector(tangent, Math.cos(az) * dr * r)
        .addScaledVector(up, Math.sin(az) * dr * r);
    const st = 0.01 + R() * 0.29,
      fn = 0.54 + 0.43 * R();
    S.tube([surface(st, 1.04), surface((st + fn) * 0.5, 1.04), surface(fn, 0.98)], [0.026, 0.039, 0.01], {
      kind: will,
      wood: k % 3 ? 0x44342b : 0x685947,
      reach: 0.15,
      sides: 5,
      moss: k > 1 && k < 7 ? 1.4 : 0,
    });
    if (k > 2 && k < 6)
      for (let j = 0; j < 4; j++) {
        const pos = surface(0.1 + 0.7 * R(), 1.08);
        S.frond(
          pos,
          pos
            .clone()
            .addScaledVector(dir, 0.12 + 0.12 * R())
            .addScaledVector(up, 0.028),
          0.065,
          0x666638,
          0.007,
        );
      }
  }
  for (let i = 0; i < 6; i++) {
    const q = R() * tau,
      h = A.clone().add(V(r * 0.6 * Math.cos(q), r * 0.67 * Math.sin(q), 0));
    S.tube(
      [h.clone().addScaledVector(dir, r * 0.5), h.clone().addScaledVector(dir, -R() * r * 0.94)],
      [0.057, 0.004],
      { wood: 0x986744, kind: plank, sides: 4 },
    );
  }
  brackets(S, mid.x + 0.098, mid.y - 0.1, mid.z + r * 0.64, 0.092);
  const n = mid.clone().add(V(0.56 * r, r * 1.38, -0.73 * r));
  S.tube([mid, n], [r * 0.51, r * 0.28], { ...o, sides: 7, reach: 0.43, broken: 0.038 });
  for (let i = 0; i < 17; i++) {
    const near = p.clone().lerp(A, R() * 0.76);
    near.y += r * (0.76 + 0.22 * R());
    S.frond(near, near.clone().add(V(0.11 * R(), 0.035 + R() * 0.08, 0.077 * R())), 0.035, 0x647042, 0.013);
  }
}
function stump(S, L, x, z, r, h, R) {
  const at = V(x, L.terrainY(x, z), z),
    q = at.clone().add(V(0.025, h, -0.02));
  understory(S, L, x, z, 3, 254);
  brackets(S, x + 0.12, q.y - 0.42, z + r * 0.934, 0.127);
  const opts = {
    sides: 15,
    kind: pine,
    cut: true,
    reach: 0.9,
    moss: 0.95,
    rib: 0.074,
    wood: 0x835e46,
    phase: R(),
  };
  S.tube([at.clone().add(V(0, -0.13, 0)), at.clone().add(V(0, 0.22, 0)), q], [r * 1.34, r * 1.03, r], opts);
  for (let i = 0; i < 6; i++) {
    const end = at.clone().add(V(Math.cos(i * 1.04) * r * 1.9, -0.19, Math.sin(i * 1.04) * r * 1.9));
    S.tube(
      [
        at.clone().lerp(q, 0.57),
        at
          .clone()
          .lerp(end, 0.49)
          .add(V(0, 0.19, 0)),
        end,
      ],
      [r * 0.36, r * 0.34, 0.013],
      { ...opts, sink: true, cut: false, sides: 6, steps: 5 },
    );
  }
}
function fence(S, L) {
  const R = rng(9612);
  for (let i = 0; i < 7; i++) {
    const x = -5.04 - i * 0.58,
      z = -2.79,
      y = L.terrainY(x, z),
      a = V(x, y - 0.08, z),
      b = V(x + 0.055 * R(), y + 1.09 + R() * 0.19, z);
    S.board(a, b, 0.072, 0.071, 0x806046, R());
    for (let j = 0; j < 2; j++) {
      const start = V(x + 0.026, y + 0.37 + j * 0.44, z + 0.09);
      S.board(start, start.clone().add(V(-0.64, 0.06 * R() - 0.04, 0.029)), 0.068, 0.038, 0x8c6c56, R());
      const nail = start.clone().add(V(-0.034, 0.0, 0.04));
      S.tube([nail, nail.clone().add(V(0, 0, 0.019))], [0.017, 0.019], {
        kind: plank,
        wood: 0x2a2021,
        cut: true,
        dim: 0.14,
        sides: 5,
      });
    }
  }
}
function woodMaterial(gfx) {
  const m = gfx.lambertFade(0xffffff, { flatShading: false, vertexColors: true, side: T.DoubleSide });
  m.forceSinglePass = true;
  m.name = 'Timber · willow, pine, planks, end grain';
  const before = m.onBeforeCompile,
    atlas = { value: null },
    normalTex = { value: null },
    ready = { value: 0 },
    time = { value: 0 };
  const loader = new T.TextureLoader();
  gfx.groveReady = Promise.all(
    ['wood', 'relief'].map(async (id) => {
      const t = await loader.loadAsync('./assets/grove08/' + id + '.jpg');
      t.flipY = false;
      t.anisotropy = 2;
      return t;
    }),
  )
    .then(([a, b]) => {
      atlas.value = a;
      normalTex.value = b;
      ready.value = 1;
      return true;
    })
    .catch(() => {
      console.warn('[grove] atlas not available, using base pigments');
      return false;
    });
  gfx.groveClock = time;
  m.customProgramCacheKey = () => 'timber08';
  m.onBeforeCompile = (s) => {
    before(s);
    Object.assign(s.uniforms, { barkSheet: atlas, grain: normalTex, timberLoaded: ready, gust: time });
    s.vertexShader =
      'attribute vec3 pivot;attribute vec4 timber;uniform float gust;varying vec4 growth;varying vec2 grainUv;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
  #include <begin_vertex>
  growth=timber;grainUv=uv;
  if(timber.z>0.){
   float sway=sin(position.x*1.29+position.z*.55+gust*1.42)*.83+.22*sin(position.y*3.3+gust*3.61);
   transformed.x+=timber.z*sway;transformed.z+=timber.z*sway*.41;
  }
  if(timber.w>.5)transformed=mix(pivot,transformed,smoothstep(-1.55,.93,uPlayer.y));`,
      );
    s.fragmentShader =
      'varying vec4 growth;varying vec2 grainUv;uniform sampler2D barkSheet,grain;uniform float timberLoaded;\n' +
      s.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
   #include <normal_fragment_maps>
   if(growth.x<3.5&&timberLoaded>.5){
    vec2 pos=grainUv;
    vec2 dx=dFdx(pos),dy=dFdy(pos);
    vec2 offset=vec2(mod(floor(.5+growth.x),2.),floor((.5+growth.x)*.5));
    vec2 st=(offset+.013+.974*fract(pos))*.5;
    vec3 tex=textureGrad(barkSheet,st,dx*.487,dy*.487).rgb;
    vec3 bump=textureGrad(grain,st,dx*.487,dy*.487).xyz;
    float rock=dot(tex,vec3(.3,.55,.15));
    float lum=growth.x<.5?.41:(growth.x<2.5?.30:.596);
    float tone=clamp(1.+(rock-lum)*(growth.x>2.5?3.3:5.2),.13,1.93);
    diffuseColor.rgb*=tone*vec3(.94,.98,1.015);
    float moss=clamp((rock-.213)*4.19*growth.y,0.,.88);
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.049,.068,.018)*tone,moss);
    // Geometric tangent frame in view space, including slope and horizon deformation.
    vec3 vx=dFdx(-vViewPosition),vy=dFdy(-vViewPosition);
    vec3 p=cross(vy,normal),q=cross(normal,vx);
    vec3 t=p*dx.x+q*dy.x,b=p*dx.y+q*dy.y;
    float inv=inversesqrt(max(1.e-10,max(dot(t,t),dot(b,b))));
    normal=normalize(normal+(t*(bump.x-.5)-b*(bump.y-.5))*inv*1.32);
    diffuseColor.rgb*=1.15-.24*bump.z;
   }
   if(growth.x>3.5)normal=normalize(normal+.5*mat3(viewMatrix)*vec3(0.,1.,0.));
  `,
      );
  };
  return m;
}

export function grow(gfx, L, props) {
  if (!woodsOn) return;
  const jobs = [],
    add = (z, fn) => jobs.push({ z, fn }),
    S = stream();
  add(-2.8, () => {
    ash(S, L);
    fence(S, L);
  });
  for (const [i, p] of props.entries()) {
    if (!replaced(p)) continue;
    const { x, z, a } = p,
      r = p.r || 0,
      s = Array.isArray(p.s) ? p.s[0] : (p.s ?? 1),
      R = rng(8734 + i * 47);
    add(z, () => {
      if (a.startsWith('d_trunk')) {
        if (x < -11 && z > 5) winterLog(S, L, x, z, 0.253, r, 1.26, R, p.y || 0);
        else stump(S, L, x, z, s * 0.445, s * 0.73, R);
      } else if (a.includes('pine')) spruce(S, L, x, z, s * (a.endsWith('medium') ? 5.87 : 7.48), r, R);
      else {
        const h = a.startsWith('n_')
          ? [0, 9.5, 10.78, 13.2, 12.7, 16.43][Number(a.slice(-1))]
          : a.endsWith('large')
            ? 5.07
            : a.endsWith('medium')
              ? 4.19
              : 2.99;
        snag(S, L, x, z, s * h, r, R, Math.abs(x - L.pathXAtZ(z)) < 10.9);
      }
    });
  }
  // Short, passable fallen wood, well clear of the road centre and encounter pockets.
  for (const [x, z, w, a, len] of [
    [-3.49, -10.29, 0.254, 0.51, 1.87],
    [-7.98, -21.51, 0.221, 0.48, 1.42],
    [4.42, -33.76, 0.22, -0.82, 1.67],
    [5.2, -50.7, 0.174, 0.47, 1.82],
    [-3.72, -72.1, 0.207, 0.61, 1.96],
    [-4.64, -93, 0.2, 0.38, 2.15],
  ]) {
    add(z, () => winterLog(S, L, x, z, w, a, len, rng(Math.floor(5067 - z * 15))));
  }
  // Young conifers are rooted in the existing verges, clear of the path.
  for (const [x, z, h] of [
    [-4.27, -11.67, 1.88],
    [3.25, -16.65, 2.8],
    [-5.51, -24.09, 2.12],
    [4.35, -35.11, 2.53],
    [-4.38, -52.33, 2.91],
    [-3.64, -62.21, 2.16],
    [5.01, -77, 1.84],
    [-3.94, -93.76, 1.74],
  ]) {
    add(z, () => spruce(S, L, x, z, h, z, rng(7533 + Math.floor(z * 18))));
  }
  const rows = jobs
    .sort((a, b) => a.z - b.z)
    .map(({ z, fn }) => {
      const start = S.index();
      fn();
      return { z, start, stop: S.index() };
    });
  const geo = S.geometry(),
    mat = woodMaterial(gfx),
    mesh = new T.Mesh(geo, mat);
  mesh.name = 'Prologue woodlands';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  // Update the contiguous index range only. Never allocate new trees during play.
  gfx.groveTick = (t, z) => {
    gfx.groveClock.value = t;
    let start = -1,
      stop = 0;
    for (const row of rows) {
      if (row.z < z - 30) continue;
      if (row.z > z + 11) break;
      if (start < 0) start = row.start;
      stop = row.stop;
    }
    if (start < 0) geo.setDrawRange(0, 0);
    else geo.setDrawRange(start, stop - start);
  };
  gfx.groveTick(0, 3.9);
  gfx.scene.add(mesh);
}
