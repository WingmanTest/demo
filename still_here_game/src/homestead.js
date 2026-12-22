// The orchard. All distances are world metres. No simulation state is written here.
import * as T from 'three';
import { rng } from 'sh/util';
const V = (...a) => new T.Vector3(...a),
  up = V(0, 1, 0),
  tau = Math.PI * 2;
const cube = new T.BoxGeometry(),
  rock = new T.DodecahedronGeometry(1),
  gem = new T.IcosahedronGeometry(1);
const tubes = new Map();
// Bake flat-coloured facets into a single vertex stream per material.
export function paint(gfx) {
  const P = [],
    C = [],
    v = V(),
    q = new T.Quaternion(),
    col = new T.Color();
  let paused=false;
  function stamp(g, p, s, c, r) {
    if(paused)return;
    col.set(c);
    const a = g.attributes.position,
      I = g.index;
    if (Array.isArray(r)) q.setFromEuler(new T.Euler(...r));
    else if (r) q.copy(r);
    else q.identity();
    for (let i = 0; i < (I ? I.count : a.count); i++) {
      v.fromBufferAttribute(a, I ? I.getX(i) : i)
        .multiply(s)
        .applyQuaternion(q)
        .add(p);
      P.push(v.x, v.y, v.z);
      C.push(col.r, col.g, col.b);
    }
  }
  const box = (x, y, z, w, h, d, c, r) => stamp(cube, V(x, y, z), V(w, h, d), c, r);
  const oval = (x, y, z, w, h, d, c, r, fine = false) => stamp(fine ? rock : gem, V(x, y, z), V(w, h, d), c, r);
  function beam(a, b, w, h, c, n = 6) {
    const d = V(...b).sub(V(...a)),
      l = d.length(),
      k = n + '_' + Math.round((20 * h) / w);
    if (!tubes.has(k)) tubes.set(k, new T.CylinderGeometry(h / w, 1, 1, n));
    stamp(
      tubes.get(k),
      V(...a).lerp(V(...b), 0.5),
      V(w, l, w),
      c,
      new T.Quaternion().setFromUnitVectors(up, d.normalize()),
    );
  }
  function tri(a, b, d, c) {
    P.push(...a, ...b, ...d);
    col.set(c);
    for (let i = 0; i < 3; i++) C.push(col.r, col.g, col.b);
  }
  function mesh(mat = gfx.lambertFade(0xffffff, { vertexColors: true, side: T.DoubleSide })) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.computeVertexNormals();
    const m = new T.Mesh(g, mat);
    m.frustumCulled = false;
    return m;
  }
  return { box, oval, beam, tri, mesh, pause:v=>paused=v, count:()=>P.length/3 };
}
export function orchard(gfx, L) {
  const R = rng(7931),
    pick = (a) => a[Math.floor(R() * a.length)],
    H = (x, z) => L.terrainY(x, z);
  const group = new T.Group();
  gfx.scene.add(group);
  const { box, beam, oval, tri, mesh, count, pause } = paint(gfx),
    fire = paint(gfx);
  const bark = 0x493032,
    iron = 0x221e28,
    gold = 0xb58850;
  const slate = [0x413e42, 0x383537, 0x353136, 0x414039],
    wood = [0x694238, 0x804635, 0x523733];
  const grass = [0x364136, 0x485649, 0x354137, 0x58604a, 0x354948, 0x655b48];
  const canopy = [0x1f3030, 0x314141, 0x32413a, 0x192728, 0x252936];
  const lamps = [],
    crown = paint(gfx);
  // Keep exactly the same seeded choices for all adjacent ground dressing.
  const grove=!!gfx.groveTick;
  pause(grove);
  // Short irregular runs of weathered rails at the existing north boundary.
  for (let i = 0; i < 7; i++) {
    const x = -5.04 - i * 0.58,
      z = -2.79,
      y = H(x, z);
    box(x, y + 0.56, z, 0.139, 1.16 + 0.18 * R(), 0.134, pick(wood), [0.02, 0, (R() - 0.5) * 0.12]);
    for (let j = 0; j < 2; j++)
      box(x - 0.29, y + 0.37 + j * 0.44, z + 0.094, 0.654, 0.12, 0.078, pick(wood), [
        0,
        0.06,
        (R() - 0.5) * 0.19,
      ]);
  }
  pause(false);
  const firstStone=count();
  // Split flagstones marking the footpath from the lane to the doorstep.
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 3; j++) {
      const x = -1.35 - i * 0.48 + (j % 2) * 0.17,
        z = 4.56 + j * 0.36 - 0.29 * Math.sin(i * 0.54) + R() * 0.09;
      oval(
        x,
        H(x, z) - 0.007,
        z,
        0.24 + R() * 0.11,
        0.056 + R() * 0.033,
        0.22,
        pick(slate),
        [0.04, R() * 0.46, 0.03],
        true,
      );
    }
  const endStone=count();
  function lantern(x, y, z, s) {
    const bar = (a, b, w, h, c) => beam([x, y + a * s, z], [x, y + b * s, z], s * w, s * h, c, 6);
    bar(-0.36, -0.23, 0.06, 0.235, iron);
    bar(-0.23, -0.19, 0.24, 0.22, gold);
    bar(0.18, 0.26, 0.23, 0.26, iron);
    bar(0.26, 0.43, 0.28, 0.05, bark);
    bar(0.42, 0.53, 0.055, 0.03, gold);
    fire.beam([x, y - 0.2 * s, z], [x, y + 0.19 * s, z], s * 0.17, s * 0.21, 0xffa339);
    for (let i = 0; i < 6; i++) {
      const a = (i * tau) / 6;
      beam(
        [x + 0.18 * s * Math.cos(a), y - 0.22 * s, z + 0.18 * s * Math.sin(a)],
        [x + 0.22 * s * Math.cos(a), y + 0.21 * s, z + 0.22 * s * Math.sin(a)],
        0.019 * s,
        0.019 * s,
        iron,
        4,
      );
    }
    lamps.push([x, y, z, s]);
  }
  // Timber frame and fish-scale roof on the existing house footprint.
  const base = H(-7.8, 4.5);
  for (let i = 0; i < 14; i++) box(-5.24, base + 1.15, 2.49 + i * 0.31, 0.22, 2.66, 0.303, pick(wood));
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 9; i++)
      box(-5.09, base + 0.1 + j * 0.2, 2.6 + i * 0.48 + (j % 2) * 0.15, 0.31, 0.205, 0.46, pick(slate), [
        0.04 * R(),
        0.08 * R(),
        0,
      ]);
  for (const z of [2.32, 3.78, 5.09, 6.62]) box(-5.06, base + 1.5, z, 0.23, 2.96, 0.18, iron);
  box(-5.06, base + 2.46, 4.48, 0.31, 0.23, 4.75, bark);
  for (let j = 0; j < 8; j++)
    for (let i = 0; i < 12; i++)
      box(
        -4.95 - j * 0.345,
        base + 2.6 + j * 0.36,
        2.13 + i * 0.43 + (j % 2) * 0.19,
        0.62,
        0.11,
        0.42,
        pick([0x743039, 0x913b39, 0x592532, 0x873637]),
        [0, 0.02 * R(), -0.78],
      );
  for (const z of [3.1, 5.82]) {
    box(-5.06, base + 1.52, z, 0.15, 1.18, 0.99, iron);
    fire.box(-4.97, base + 1.52, z, 0.04, 1, 0.82, 0xffbc5e);
    for (let i = -1; i <= 1; i++) box(-4.93, base + 1.52, z + i * 0.26, 0.06, 1.02, 0.035, bark);
    box(-4.93, base + 1.52, z, 0.055, 0.06, 0.86, bark);
    box(-4.97, base + 0.95, z, 0.36, 0.11, 1.15, bark);
  }
  // Old ash anchored in the north fence, a hanging lantern on its low bough.
  function ash(x, z, dir, s) {
    const y = H(x, z),
      at = (a, b, c) => [x + dir * a * s, y + b * s, z + c * s];
    function limb(a, b, w, end) {
      if (grove) return;
      beam(a, b, w * s, end * s, bark, 8);
      beam(
        [a[0], a[1], a[2] + w * s * 0.88],
        [b[0], b[1], b[2] + end * s * 0.88],
        w * s * 0.19,
        end * s * 0.12,
        0x73493f,
        4,
      );
    }
    let a = at(0, -0.18, 0),
      b = at(0.22, 1.45, 0),
      c = at(-0.12, 2.6, -0.25),
      d = at(0.34, 3.72, 0);
    limb(a, b, 0.43, 0.32);
    limb(b, c, 0.34, 0.27);
    limb(c, d, 0.29, 0.22);
    limb(c, at(1, 3.16, 0.1), 0.19, 0.13);
    limb(at(1, 3.16, 0.1), at(2.45, 3.38, 0), 0.14, 0.045);
    for (let j = 0; j < 7; j++) {
      const a = j * 2.4,
        dx = Math.cos(a),
        dz = Math.sin(a);
      let p = at(0.4 + dx * 1.35, 4.25 + R(), dz * 1.5);
      limb(d, p, 0.17, 0.085);
      for (let k = 0; k < 3; k++) {
        let u = at(0.5 + dx * 2.6 + R() - 0.5, 5 + R() * 1.25, dz * 2.6 + R() - 0.5);
        limb(p, u, 0.09, 0.014);
        for (let i = 0; i < 5; i++)
          crown.oval(
            u[0] + (R() - 0.5) * 1.5,
            u[1] + R() * 0.65,
            u[2] + R() - 0.5,
            s * (0.32 + R() * 0.47),
            s * 0.29,
            s * 0.68,
            pick(canopy),
            [R() * 0.4, R() * 3, R() * 0.5],
          );
      }
    }
    // Two uneven forks leave clear space for the lamp and quest text.
    limb(at(0.84, 3.09, 0.08), at(1.11, 3.54, 0.04), 0.064, 0.034);
    limb(at(1.11, 3.54, 0.04), at(1.64, 3.8, -0.1), 0.037, 0.008);
    limb(at(1.11, 3.54, 0.04), at(1.18, 3.95, 0.12), 0.033, 0.006);
    limb(at(1.84, 3.29, 0.04), at(2.19, 3.51, 0.1), 0.044, 0.023);
    limb(at(2.19, 3.51, 0.1), at(2.28, 3.74, 0.1), 0.026, 0.006);
    limb(at(2.19, 3.51, 0.1), at(2.58, 3.53, 0.07), 0.021, 0.004);
    beam(at(2.13, 3.37, 0), at(2.13, 2.8, 0), 0.019, 0.019, iron);
    lantern(...at(2.13, 2.42, 0), s * 0.83);
  }
  crown.pause(grove);
  ash(-5.18, -2.8, 1, 1);
  // Only generate the cone forest in the greybox fallback. Keep seeded picks stable.
  pause(grove);
  for (let i = 0; i < 22; i++) {
    const z = 9 - R() * 50,
      x = L.pathXAtZ(z) + (i % 2 ? 1 : -1) * (9.2 + R() * 5),
      y = H(x, z),
      h = 6 + R() * 8;
    beam([x, y - 0.5, z], [x, y + h, z], 0.37, 0.06, bark);
    for (let k = 0; k < 4; k++)
      beam(
        [x, y + h * (0.2 + k * 0.14), z],
        [x + 0.25, y + h * (0.55 + k * 0.14), z],
        2.1 - k * 0.29,
        0.04,
        pick([0x294545, 0x223235, 0x39303e]),
        7,
      );
  }
  pause(false);
  // Low split stones, grass and seed heads are passable dressing.
  for (let i = 0; i < 965; i++) {
    const z = 8 - R() * 34,
      x = L.pathXAtZ(z) + (R() > 0.5 ? 1 : -1) * (1.48 + R() ** 1.6 * 4.9),
      y = H(x, z) - 0.055;
    if (Math.hypot(x + 3.9, z - 3) < 1.53 || Math.hypot(x + 2.5, z - 4) < 1.44) continue;
    if (L.data.surfaces.some(s => s.kind === "pool" && Math.hypot((x-s.x)/s.rx,(z-s.z)/s.rz)<1.08)) continue;
    let size = (0.115 + 0.33 * R()) * (0.73 + 0.28 * Math.sin(z * 2 + x));
    if (i % 8 === 0) oval(x, y, z, size * 1.17, size * 0.53, size, pick(slate), [R(), R(), R()]);
    for (let j = 0; j < 9; j++) {
      const a = R() * tau,
        dx = Math.cos(a),
        dz = Math.sin(a),
        w = 0.02 + size * 0.075,
        h = size * (0.5 + R());
      const X = x + dx * 0.13,
        Z = z + dz * 0.13;
      tri(
        [X - dz * w, y, Z + dx * w],
        [X + dz * w, y, Z - dx * w],
        [X + dx * h * 0.48, y + h, Z + dz * h * 0.48],
        pick(grass),
      );
    }
    if (i % 9 === 0) {
      beam([x, y, z], [x + 0.07, y + size * 1.58, z], 0.012, 0.006, 0x867e4b, 3);
      oval(x + 0.07, y + size * 1.58, z, 0.054, 0.08, 0.05, pick([0xb49a6c, 0xba854b, 0x8e89a1]));
    }
  }
  // Ferns echo the curved silhouettes above the road.
  for (let j = 0; j < 84; j++) {
    const z = 6 - R() * 26,
      x = L.pathXAtZ(z) + (R() > 0.5 ? 1 : -1) * (1.75 + R() * 2.6),
      y = H(x, z) - 0.03;
    if (Math.hypot(x + 3.8, z - 3.1) < 2.35 || Math.hypot(x + 2.6, z - 4) < 1.45) continue;
    for (let i = 0; i < 6; i++) {
      const a = i * 1.047 + R() * 0.5,
        w = 0.22 + R() * 0.45,
        u = Math.cos(a) * w,
        v = Math.sin(a) * w,
        c = pick([0x4e593c, 0x32463b, 0x465441, 0x34403d]);
      for (let k = 0; k < 5; k++) {
        const t = k * 0.2,
          X = x + t * u,
          Y = y + w * (1.46 * t - t * t),
          Z = z + t * v;
        for (const d of [-1, 1])
          tri(
            [X, Y, Z],
            [X + u * 0.21, y + w * (1.46 * (t + 0.21) - (t + 0.21) ** 2), Z + 0.21 * v],
            [
              X + 0.22 * u - d * v * (0.22 - t * 0.18),
              Y + w * (0.21 - 0.16 * t),
              Z + 0.22 * v + d * u * (0.22 - t * 0.18),
            ],
            c,
          );
      }
    }
  }
  const crownMesh = crown.mesh();
  const foliage = crownMesh.material,
    compile = foliage.onBeforeCompile;
  foliage.userData.cover = { value: 1 };
  foliage.customProgramCacheKey = () => 'highBoughs';
  foliage.onBeforeCompile = (sh) => {
    compile(sh);
    sh.uniforms.cover = foliage.userData.cover;
    sh.fragmentShader =
      'uniform float cover;\n' +
      sh.fragmentShader.replace(
        'void main() {',
        `void main() {
     if(cover<1. && fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))))>cover)discard;`,
      );
  };
  const dressing=mesh();
  group.add(crownMesh, dressing, fire.mesh(gfx.basic(0xffd494, { vertexColors: true })));
  const light = new T.PointLight(0xff9239, 17, 6.1, 1.7);
  light.position.set(...lamps[0].slice(0, 3));
  gfx.scene.add(light);
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 128;
  const ctx = glowCanvas.getContext('2d'),
    grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [n, a] of [
    [0, 1],
    [0.17, 0.46],
    [0.42, 0.13],
    [1, 0],
  ])
    grad.addColorStop(n, 'rgba(255,185,85,' + a + ')');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const halo = new T.Sprite(
    new T.SpriteMaterial({
      map: new T.CanvasTexture(glowCanvas),
      blending: T.AdditiveBlending,
      depthWrite: false,
      opacity: 0.68,
    }),
  );
  halo.scale.set(2.9, 2.9, 1);
  group.add(halo);
  const motes = new T.BufferGeometry(),
    xyz = new Float32Array(180),
    seeds = Array.from(xyz, () => R());
  motes.setAttribute('position', new T.BufferAttribute(xyz, 3));
  const dust = new T.Points(
    motes,
    new T.PointsMaterial({
      color: 0xffcf84,
      size: 0.045,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      blending: T.AdditiveBlending,
    }),
  );
  dust.frustumCulled = false;
  group.add(dust);
  gfx.orchardTick = (t, x, z) => {
    group.visible = z > -44;
    crownMesh.visible = !grove && z > -0.5;

    // Fade high foliage in screen space before it can pass between player and lens.
    crownMesh.material.userData.cover.value = T.MathUtils.smoothstep(z, -0.5, 2.65);
    light.intensity = Math.max(0, Math.min(1, (z + 13) / 5)) * (17 + 0.7 * Math.sin(t * 4));
    if (!group.visible) return;
    const [lx, ly, lz] = lamps[0];
    halo.position.set(lx, ly - gfx.bendDrop(lx, lz) + 0.14, lz + 0.2);
    for (let i = 0; i < 180; i += 3) {
      const X = -6 + seeds[i] * 11 + 0.22 * Math.sin(i + t * 0.74),
        Z = 6 - seeds[i + 1] * 15;
      xyz[i] = X;
      xyz[i + 1] = H(X, Z) + 0.23 + 2.1 * seeds[i + 2] + 0.17 * Math.cos(t + i) - gfx.bendDrop(X, Z);
      xyz[i + 2] = Z;
    }
    motes.attributes.position.needsUpdate = true;
  };
  return {dust,dressing,firstStone,endStone};
}

// Local portraits, placed via the existing actor root so quest logic retains control.
export function resident(gfx, dog) {
  const { oval, beam, box, mesh } = paint(gfx);
  const ear = paint(gfx);
  const dark = 0x211924,
    skin = 0xc88864,
    fur = 0x9f572e,
    flax = 0xc29d76,
    boot = 0x392328;
  if (dog) {
    // Curled, with one white forepaw over the worn wicker rim.
    oval(0, -0.06, 0, 0.46, 0.118, 0.66, 0x523439, [], true);
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 24; i++) {
        const pt = (a) => [
          0.41 * Math.cos(a),
          -0.114 + j * 0.048 + Math.sin(12 * a) * 0.009,
          0.59 * Math.sin(a),
        ];
        beam(pt((i * tau) / 24), pt(((i + 1) * tau) / 24), 0.034, 0.034, j % 2 ? 0x925e3a : 0xb6814d, 5);
      }
    oval(0.02, 0.012, 0, 0.367, 0.084, 0.525, 0x802c34, [], true);
    // Hind leg tucked into the blanket, brindled saddle, white ruff.
    oval(0.033, 0.154, -0.314, 0.219, 0.15, 0.198, fur, [0, -0.45, 0], true);
    oval(0.125, 0.113, -0.179, 0.12, 0.098, 0.189, 0xbf7841, [0, -0.12, 0]);
    oval(-0.064, 0.16, -0.084, 0.26, 0.19, 0.38, fur, [0, 0.4, 0], true);
    oval(-0.12, 0.248, -0.09, 0.19, 0.131, 0.32, boot, [0, 0.36, 0], true);
    oval(-0.05, 0.165, 0.195, 0.19, 0.17, 0.18, flax);
    for (let i = -2; i <= 2; i++) {
      beam(
        [-0.085, 0.28, 0.07 + i * 0.046],
        [0.036, 0.3, 0.148 + i * 0.044],
        0.053,
        0.008,
        i % 2 ? 0xbb753a : 0x97522e,
        5,
      );
    }
    beam([-0.02, 0.229, 0.127], [0.04, 0.221, 0.198], 0.151, 0.147, 0x732435, 10);
    oval(0.084, 0.254, 0.244, 0.181, 0.155, 0.184, fur, [], true);
    oval(0.205, 0.212, 0.327, 0.13, 0.092, 0.097, flax);
    oval(0.307, 0.239, 0.368, 0.05, 0.041, 0.064, dark);
    for (const k of [-1, 1]) {
      const side = k > 0 ? ear.oval : oval;
      side(0.019, 0.318, 0.24 + k * 0.113, 0.099, 0.06, 0.079, boot, [k * 0.46, 0.43, 0.22]);
      side(-0.044, 0.273, 0.25 + k * 0.151, 0.078, 0.058, 0.057, 0x291d25, [k * 0.47, 0.54, 0.31]);
      oval(0.153, 0.326, 0.229 + k * 0.098, 0.05, 0.021, 0.031, 0xcd8f50, [0, 0, -0.21]);
      for (let j = -1; j <= 1; j++)
        oval(0.324, 0.111, 0.302 + k * 0.124 + j * 0.032, 0.045, 0.037, 0.021, 0xe8c095);
      oval(0.217, 0.229, 0.31 + k * 0.071, 0.067, 0.06, 0.04, 0xd1a474);
      oval(0.178, 0.293, 0.242 + k * 0.115, 0.036, 0.012, 0.013, dark);
      oval(0.16, 0.115, 0.27 + k * 0.124, 0.183, 0.051, 0.059, flax, [0, -0.23, 0]);
    }
    beam([0.01, 0.138, -0.37], [0.25, 0.118, -0.23], 0.083, 0.066, fur);
    beam([0.25, 0.118, -0.23], [0.26, 0.127, 0.036], 0.07, 0.035, flax);
  } else {
    const coat = 0x2b414b,
      trim = 0xb5824c,
      grey = 0x817069;
    for (const k of [-1, 1]) {
      const x = k * 0.145,
        z = k * 0.09;
      oval(x, 0.105, z + 0.054, 0.116, 0.102, 0.201, boot, [0, k * 0.14, 0], true);
      beam([x, 0.1, z], [x, 0.47, z], 0.09, 0.117, boot);
      beam([x, 0.395, z], [x, 0.46, z], 0.128, 0.13, 0x724736);
      beam([x, 0.448, z], [x * 0.77, 0.87, 0], 0.11, 0.155, 0x443643);
    }
    beam([0, 0.55, -0.025], [0, 1.03, 0], 0.35, 0.222, coat, 10);
    beam([0, 0.55, -0.025], [0, 0.582, -0.02], 0.352, 0.35, trim, 10);
    beam([0, 0.91, 0], [0, 1.362, 0.089], 0.24, 0.31, 0x66493c, 9);
    beam([0, 0.898, 0], [0, 0.99, 0.007], 0.273, 0.27, boot, 10);
    box(0, 0.945, 0.268, 0.112, 0.08, 0.032, trim);
    oval(0.275, 0.88, 0.083, 0.103, 0.145, 0.087, 0x895838);
    // Heavy sheepskin collar, hunched shoulders, hands joined below the chest.
    oval(0, 1.36, 0.067, 0.421, 0.158, 0.32, 0x45323b, [], true);
    for (let i = 0; i < 15; i++) {
      const a = (i * tau) / 15;
      oval(
        0.295 * Math.cos(a),
        1.415 + 0.023 * Math.sin(5 * a),
        0.079 + 0.238 * Math.sin(a),
        0.116,
        0.093,
        0.127,
        i % 3 ? grey : flax,
      );
    }
    for (const k of [-1, 1]) {
      beam([k * 0.305, 1.317, 0.115], [k * 0.326, 1.038, 0.25], 0.153, 0.115, coat);
      beam([k * 0.326, 1.038, 0.25], [k * 0.083, 1.07, 0.402], 0.117, 0.08, 0x36484b);
      beam([k * 0.16, 1.057, 0.354], [k * 0.104, 1.065, 0.391], 0.103, 0.097, trim);
      oval(k * 0.052, 1.065, 0.407, 0.083, 0.071, 0.093, skin);
    }
    oval(0, 1.588, 0.224, 0.182, 0.21, 0.18, skin, [0.32, 0, 0], true);
    oval(0, 1.482, 0.33, 0.16, 0.19, 0.123, grey, [0.22, 0, 0]);
    oval(0, 1.55, 0.402, 0.048, 0.055, 0.061, skin);
    for (const k of [-1, 1]) {
      oval(k * 0.084, 1.598, 0.372, 0.05, 0.018, 0.023, dark, [0, 0, k * 0.2]);
      oval(k * 0.15, 1.56, 0.198, 0.068, 0.157, 0.129, grey);
    }
    oval(0, 1.68, 0.188, 0.208, 0.148, 0.206, grey, [0.22, 0, 0], true);
    for (let i = 0; i < 12; i++) {
      const a = (tau * i) / 12;
      oval(
        0.156 * Math.cos(a),
        1.677 + 0.035 * Math.sin(a),
        0.18 + 0.156 * Math.sin(a),
        0.067,
        0.124,
        0.068,
        i % 2 ? 0x847975 : grey,
        [0.4, 0, 0],
      );
    }
    // Fur-lined work coat, two faded reinforcements, and an old satchel strap.
    for (const k of [-1, 1]) {
      beam([k * 0.096, 0.61, 0.287], [k * 0.062, 0.91, 0.251], 0.02, 0.014, 0x91654a);
      beam([k * 0.313, 1.228, 0.164], [k * 0.319, 1.184, 0.196], 0.151, 0.14, boot, 9);
      beam([k * 0.025, 1.633, 0.394], [k * 0.13, 1.61, 0.352], 0.024, 0.016, 0x543d34);
      beam([k * 0.018, 1.502, 0.443], [k * 0.127, 1.446, 0.39], 0.03, 0.017, 0xb39d81);
      beam([k * 0.097, 1.493, 0.365], [k * 0.043, 1.322, 0.429], 0.077, 0.023, 0x897365);
      oval(k * 0.135, 1.553, 0.316, 0.032, 0.046, 0.018, 0xb27053);
      beam([k * 0.244, 1.36, 0.318], [k * 0.092, 1.28, 0.39], 0.033, 0.019, 0x553328);
      oval(k * 0.24, 1.34, 0.324, 0.039, 0.039, 0.024, trim);
    }
    beam([-0.21, 1.395, -0.2], [0.185, 0.925, -0.215], 0.047, 0.049, boot);
    box(0.16, 0.864, -0.248, 0.225, 0.205, 0.102, 0x643a2b, [0, 0.27, 0.05]);
    box(0.155, 0.915, -0.304, 0.237, 0.107, 0.023, 0x885035, [0, 0.27, 0.05]);
    box(0.161, 0.869, -0.328, 0.039, 0.055, 0.014, trim, [0, 0.27, 0.05]);
    for (let i = 0; i < 7; i++) {
      const x = (i - 3) * 0.046;
      beam(
        [x, 1.75, 0.215],
        [x * 0.89, 1.668 + Math.abs(x) * 0.25, 0.386 - Math.abs(x) * 0.42],
        0.042,
        0.006,
        i % 2 ? 0x978478 : 0x695957,
      );
    }
  }
  const m = mesh(gfx.lambert(0xffffff, { vertexColors: true }));
  m.material.emissive.setHex(dog ? 0x0d0806 : 0x0e0c10);
  m.name = dog ? 'Basket' : 'Homesteader';
  if (dog) {
    m.rotation.y = -1.03;
    const flap = ear.mesh(m.material);
    flap.geometry.translate(-0.024, -0.32, -0.354);
    flap.position.set(0.024, 0.32, 0.354);
    m.add(flap);
    // A brief ear twitch. Keep the basket, paws and torso still.
    gfx.earTick = (t) => {
      const u = t % 7.1;
      flap.rotation.x = u < 0.46 ? 0.33 * Math.sin((Math.PI * u) / 0.46) ** 2 * Math.sin(24 * u) : 0;
    };
  } else {
    const rest = new T.Group();
    rest.name = 'HomesteaderIdle';
    rest.add(m);
    gfx.coatTick = (t) => {
      const breath = Math.sin(2.05 * t);
      m.scale.y = 1 + 0.006 * breath;
      m.rotation.x = 0.016 * breath + 0.009 * Math.sin(0.69 * t);
      m.rotation.y = 0.035 * Math.sin(1.1 * t);
    };
    return rest;
  }
  return m;
}

// Painted light/shade field on the ground. One lookup, no shadow-map pass.
export function wash(gfx, world) {
  if (gfx.orchardWash) return applyWash(world, gfx.orchardWash);
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 1024;
  const g = c.getContext('2d'),
    R = rng(3137);
  g.fillStyle = '#bbb9ba';
  g.fillRect(0, 0, 512, 1024);
  g.translate(256, 768);
  g.scale(32, 32);
  function dab(x, z, w, h, a, color) {
    g.save();
    g.translate(x, z);
    g.rotate(a);
    g.scale(w, h);
    const v = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    v.addColorStop(0, color);
    v.addColorStop(1, 'transparent');
    g.fillStyle = v;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  for (let i = 0; i < 2300; i++) {
    const x = R() * 16 - 8,
      z = R() * 32 - 24;
    dab(x, z, 0.08 + R() * 0.57, 0.03 + R() * 0.22, -0.46 + R() * 0.38, i % 3 ? '#1b182768' : '#fff2cf6a');
  }
  for (let i = 0; i < 95; i++)
    dab(R() * 14 - 7, R() * 30 - 23, 0.25 + R() * 2.5, 0.12 + R() * 0.48, 0.61, '#131329aa');
  dab(-4.95, -2.4, 1.55, 3, 0.65, '#151324');
  dab(-4.42, 1.6, 1.5, 0.79, 0.15, '#1d1724');
  dab(-3.8, 3.4, 1.04, 0.7, 0, '#241e22');
  dab(-2.93, -2.37, 2.1, 1.9, 0, '#ffdaa9');
  dab(-3.4, 4.1, 1.2, 1.3, 0, '#ffe4b7');
  const tex = new T.CanvasTexture(c);
  tex.flipY = false;
  gfx.orchardWash = tex;
  applyWash(world, tex);
}
function applyWash(world, tex) {
  for (const m of [world.ground, world.path]) {
    if (!m) continue;
    const mat = m.material,
      orig = mat.onBeforeCompile;
    mat.customProgramCacheKey = () => 'orchardWash' + m.id;
    mat.onBeforeCompile = (sh) => {
      orig(sh);
      sh.uniforms.orchardLight = { value: tex };
      sh.vertexShader =
        'varying vec2 fieldUV;\n' +
        sh.vertexShader.replace(
          'bw=modelMatrix*bw;',
          'bw=modelMatrix*bw;fieldUV=bw.xz/vec2(16.,32.)+vec2(.5,.75);',
        );
      sh.fragmentShader =
        'uniform sampler2D orchardLight; varying vec2 fieldUV;\n' +
        sh.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
       vec2 edge=min(fieldUV,1.-fieldUV);
       vec3 field=texture2D(orchardLight,fieldUV).rgb;
       diffuseColor.rgb*=mix(vec3(.73,.77,.83),.36+field*field*.83,smoothstep(0.,.095,min(edge.x,edge.y)));`,
        );
    };
  }
}

// Layered silhouettes in the far mist, keyed to the camera's existing horizon.
export function treeline() {
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 384;
  const g = c.getContext('2d'),
    R = rng(814);
  for (let k = 0; k < 3; k++) {
    g.fillStyle = ['#77728c', '#4b4965', '#252b43'][k];
    for (let i = 0; i < 120 - k * 42; i++) {
      const x = R() * 1536,
        h = (0.55 + R() * 0.5) * (131 + k * 23 + 51 * Math.sin(0.013 * x + k) + 28 * Math.cos(0.023 * x - k));
      g.save();
      g.translate(x, 382);
      g.rotate((R() - 0.5) * 0.14);
      g.fillRect(-1.5, -h, 3, h);
      for (let j = 0; j < 24; j++) {
        let y = -h + (j * h) / 25,
          w = (0.01 + (0.16 * j) / 24) * h * (R() * 0.6 + 0.65);
        for (const d of [-1, 1]) {
          g.beginPath();
          g.moveTo(0, y - 6);
          g.lineTo(d * w, y + w * 0.9);
          g.lineTo(0, y + w * 0.59);
          g.fill();
        }
      }
      g.restore();
    }
  }
  return new T.CanvasTexture(c);
}
