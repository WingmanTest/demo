import { paint } from './homestead.js?v=23';
const ink = 0x241d24,
  oak = 0x58372a,
  ash = 0x996442,
  brass = 0xc99042,
  lip = 0xb58756,
  flax = 0xd5ae70;
const { PI, sin, cos } = Math;
export const courses = [
  [1.709, 0.155],
  [1.507, 0.313],
  [1.295, 0.47],
];
// The three radii are also used for the walking surface.
export function well(P) {
  const { box: B, beam: L, oval: O } = P;
  const stone = [0x6a6662, 0x716464, 0x86776d, 0x615959, 0x897c70];
  // Individual wedge-shaped coping stones, tapered towards the shaft.
  function ring(r, w, y, h, n, phase) {
    const v = (a, d, u) => [d * sin(a), u, d * cos(a)];
    for (let i = 0; i < n; i++) {
      const t = phase + (2 * PI * i) / n,
        a = t + 0.009,
        b = t + (2 * PI) / n - 0.009;
      const c = stone[(i * 7 + Math.floor(y * 20)) % 5];
      const top = [v(a, r, y), v(b, r, y), v(b, r - w, y), v(a, r - w, y)];
      const bottom = top.map(([x, _, z]) => [x, y - h, z]);
      function face(A, B, C, D) {
        P.tri(A, B, C, c);
        P.tri(C, D, A, c);
      }
      face(...top);
      for (let j = 0; j < 4; j++) {
        let k = (j + 1) % 4;
        face(top[j], bottom[j], bottom[k], top[k]);
      }
    }
  }
  let level = 0;
  for (const [r, y] of courses) {
    L([0, -0.33, 0], [0, y - 0.018, 0], r - 0.031, r - 0.031, ink, 32);
    ring(r, 0.5, y, level ? 0.182 : 0.49, 32, level++ * 0.103);
  }
  for (let j = 0; j < 4; j++) ring(0.78, 0.22, 0.652 + j * 0.18, 0.179, 15, 0.21 * (j % 2));
  ring(0.849, 0.329, 1.31, 0.133, 15, 0);
  L([0, 0.65, 0], [0, 0.69, 0], 0.569, 0.569, 0x20373a, 18);
  for (const a of [-1, 1]) {
    B(0.706 * a, 1.695, 0, 0.144, 2.55, 0.186, oak);
    for (const y of [1.37, 2.18, 2.66]) B(0.706 * a, y, 0, 0.186, 0.093, 0.216, ink);
    L([0.71 * a, 1.37, 0], [0.71 * a, 1.423, 0], 0.129, 0.129, brass, 8);
    for (const k of [-1, 1]) {
      L([0.71 * a, 2.29, 0], [0.71 * a, 2.685, k * 0.58], 0.058, 0.051, ash, 5);
      L([0.71 * a, 3.229, 0], [0.71 * a, 2.615, k * 0.86], 0.075, 0.069, oak, 5);
      O(brass, 0.71 * a, 2.23, k * 0.111, 0.04, 0.037, 0.028);
    }
    for (let j = -5; j <= 5; j++) {
      for (let q = 0; q < 3; q++)
        B(
          j * 0.198,
          3.25 - q * 0.198,
          a * (0.15 + q * 0.286),
          0.2,
          0.075,
          0.432,
          [0x373547, 0x484353, 0x393743, 0x474252][(q * 17 + j + 8) % 4],
          [a * 0.66, 0, 0],
        );
    }
    B(0, 2.668, a * 0.871, 2.26, 0.146, 0.128, oak);
    B(0, 2.713, a * 0.934, 2.25, 0.042, 0.039, lip);
  }
  B(0, 3.373, 0, 2.28, 0.138, 0.146, ash);
  for (const a of [-1, 1]) O(brass, a * 1.084, 3.449, 0, 0.072, 0.14, 0.077);
  L([-0.92, 2.184, 0], [0.96, 2.184, 0], 0.092, 0.092, ash, 9);
  for (let j = -4; j <= 4; j++)
    L([j * 0.043, 2.184, 0], [j * 0.043 + 0.04, 2.184, 0], 0.125, 0.125, j % 2 ? lip : flax, 9);
  L([0.926, 2.184, 0], [0.926, 1.876, 0.157], 0.039, 0.044, ink);
  L([0.92, 1.876, 0.157], [1.139, 1.876, 0.157], 0.048, 0.047, ash);
  L([0, 2.184, 0.121], [0, 1.713, 0.116], 0.018, 0.018, flax);
  for (const a of [-1, 1]) L([0, 1.724, 0.116], [a * 0.16, 1.556, 0.116], 0.016, 0.014, ink);
  L([0, 1.288, 0.116], [0, 1.562, 0.116], 0.135, 0.179, ash, 10);
  for (const j of [0, 1])
    L([0, 1.32 + j * 0.176, 0.116], [0, 1.358 + j * 0.176, 0.116], 0.15 + j * 0.029, 0.15 + j * 0.029, ink, 10);
  // Small offerings of light and fresh stems on the lip.
  for (const [x, z, h] of [
    [0.28, 0.614, 0.178],
    [0.42, 0.562, 0.109],
    [-0.56, 0.368, 0.157],
  ]) {
    L([x, 1.304, z], [x, 1.31 + h, z], 0.049, 0.049, flax);
    O(0xff9b22, x, 1.361 + h, z, 0.026, 0.064, 0.023);
  }
  for (let j = 0; j < 4; j++) {
    const s = 1.9 * j + 0.28;
    for (let k = 0; k < 8; k++) {
      const a = s + 0.12 * sin(k * 0.83),
        r = 0.832 + 0.023 * sin(3 * k);
      O(k % 2 ? 0x475729 : 0x65723c, r * sin(a), 1.245 - 0.075 * k, r * cos(a), 0.085, 0.121, 0.047, [
        0.26,
        a,
        0.63 * cos(k * 4),
      ]);
    }
  }
}
export function cart(P) {
  const { box: B, beam: L, oval: O } = P;
  B(0, 0.556, 0, 1.17, 0.13, 1.76, oak);
  L([-0.923, 0.492, 0], [0.923, 0.492, 0], 0.09, 0.085, ink, 8);
  for (const a of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      B(a * (0.559 + i * 0.025), 0.648 + 0.142 * i, 0, 0.061, 0.121, 1.806, i === 1 ? ash : oak);
      B(0, 0.648 + 0.142 * i, -0.866, 1.132, 0.123, 0.081, ash);
      if (i === 0) B(0, 0.652, 0.882, 1.183, 0.119, 0.07, ash);
    }
    for (const z of [-0.807, 0.807]) {
      B(a * 0.575, 0.798, z, 0.104, 0.61, 0.097, oak);
      O(brass, 0.638 * a, 0.948, z, 0.037, 0.034, 0.03);
    }
    L([a * 0.435, 0.485, -0.833], [a * 0.463, 0.248, 1.874], 0.07, 0.052, ash, 5);
    L([a * 0.441, 0.446, 0.777], [a * 0.446, -0.129, 0.85], 0.07, 0.062, oak);
    for (let i = 0; i < 14; i++) {
      const edge = (n, r) => [a * 0.744, 0.497 + r * sin((n * PI) / 7), r * cos((n * PI) / 7)];
      L(edge(i, 0.465), edge(i + 1, 0.465), 0.066, 0.067, ink, 6);
      L(edge(i, 0.423), edge(i + 1, 0.423), 0.056, 0.053, ash, 6);
      if (!(i % 2)) L(edge(i, 0), edge(i, 0.436), 0.042, 0.027, lip, 5);
    }
    L([0.663 * a, 0.497, 0], [0.881 * a, 0.497, 0], 0.115, 0.103, ash, 8);
    O(brass, a * 0.898, 0.497, 0, 0.062, 0.087, 0.086);
    for (let j = 0; j < 2; j++) {
      const x = a * 0.279,
        z = j * 0.59 - 0.503,
        h = 0.35 + 0.046 * a + 0.052 * j;
      O(j ? 0xa48059 : 0xc6a674, x, 0.905, z, 0.332, h, 0.334, [0, 0.26, j * 0.1], true);
      L([x, 1.031, z], [x + 0.074 * a, 0.976 + h, z], 0.154, 0.076, lip, 8);
      L([x + 0.074 * a, 0.975 + h, z], [x + 0.096 * a, 1.094 + h, z], 0.061, 0.114, flax, 7);
      O(ink, x + 0.07 * a, 0.99 + h, z, 0.091, 0.031, 0.093);
    }
  }
  B(0, 0.836, 0.634, 0.971, 0.394, 0.416, 0x763142);
  for (const x of [-0.353, 0.35]) B(x, 0.854, 0.637, 0.071, 0.39, 0.439, flax);
  for (let i = 0; i < 12; i++) {
    const x = 0.084 * sin(i * 4.3),
      z = 0.055 * cos(i * 1.3);
    L([x, 0.78, 0.317], [x * 3 + 0.13, 1.539 + i * 0.022, z * 2 + 0.325], 0.014, 0.017, flax, 4);
    O(i % 2 ? 0xdfad48 : 0xc59543, x * 3 + 0.13, 1.575 + i * 0.022, z * 2 + 0.325, 0.042, 0.118, 0.035, [
      0,
      0,
      -x * 3,
    ]);
  }
}
export function prop(parish, ch, name, build, x, z, yaw) {
  const key = 'market_' + name;
  if (!parish.models.has(key)) {
    const p = paint(parish.world.gfx);
    build(p);
    parish.models.set(key, p.mesh(parish.town));
  }
  const m = parish.models.get(key).clone();
  m.name = 'parish_' + name;
  m.position.set(x, parish.ground(x, z), z);
  m.rotation.y = yaw;
  ch.group.add(m);
  parish.world.sight?.track(m, ch.key);
  return m;
}
