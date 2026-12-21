// Single draw for soft contact shadows. Sample the real ground beneath each
// patch, so the low side of a slope doesn't swallow half of a footprint.
import * as T from 'three';
import { paint } from './homestead.js?v=23';
const { cos, sin, PI } = Math;
function shadows(parish, points) {
  const { world, ground } = parish;
  const pos = [],
    color = [],
    uv = [],
    ix = [];
  for (const [x, z, rx, rz, strength] of points) {
    const off = pos.length / 3;
    for (let j = 0; j <= 4; j++)
      for (let i = 0; i <= 4; i++) {
        const u = (i - 2) * 0.5,
          v = (j - 2) * 0.5,
          X = x + rx * u,
          Z = z + rz * v;
        pos.push(X, ground(X, Z) + 0.014, Z);
        uv.push(u, v);
        color.push(1, 1, 1, strength);
        if (i && j) {
          const b = off + j * 5 + i;
          ix.push(b - 6, b - 1, b - 5, b - 5, b - 1, b);
        }
      }
  }
  const geo = new T.BufferGeometry();
  geo.setIndex(ix);
  for (const [name, array, n] of [
    ['position', pos, 3],
    ['color', color, 4],
    ['uv', uv, 2],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(array, n));
  const mat = world.gfx.basic(0x100d1a, {
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const base = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'footfall12';
  mat.onBeforeCompile = (s) => {
    base(s);
    s.vertexShader =
      'varying vec2 contact;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncontact=uv;');
    s.fragmentShader =
      'varying vec2 contact;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'diffuseColor.a*=pow(max(0.,1.-dot(contact,contact)),2.6);\n#include <opaque_fragment>',
      );
  };
  const m = new T.Mesh(geo, mat);
  m.frustumCulled = false;
  m.name = 'Market shade';
  world.root.add(m);
  return m;
}
function chimneys(parish, layout) {
  const { world, ground } = parish;
  const sources = [[-637.45, ground(-635.97,1154.37)+7.02,1153.97]];
  for (const [name, x, z, a] of layout) {
    if (!/^(inn|house)/.test(name) || Math.abs(x + 650) > 31 || Math.abs(z - 1150) > 45) continue;
    const inn = name.startsWith('inn'),
      u = (name.endsWith('blue') ? -1 : 1) * (inn ? 5.1 : 4.45) * 0.296;
    sources.push([
      x + u * cos(a) - 1.08 * sin(a),
      ground(x, z) + (inn ? 9.04 : 6.63),
      z - u * sin(a) - 1.08 * cos(a),
    ]);
  }
  const mat = world.gfx.basic(0xa5978f, {
    transparent: true,
    opacity: 0.36,
    side: T.FrontSide,
    depthWrite: false,
  });
  const base = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'flue12';
  mat.onBeforeCompile = (s) => {
    base(s);
    s.vertexShader =
      'varying vec3 puff;\n' +
      s.vertexShader
        .replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\npuff=vec3(uv*2.-1.,instanceMatrix[0][0]);transformed=vec3(0.);',
        )
        .replace(
          'gl_Position=projectionMatrix*mvPosition;',
          'mvPosition.xy+=puff.xy*(.295+.933*puff.z);gl_Position=projectionMatrix*mvPosition;',
        );
    s.fragmentShader =
      'varying vec3 puff;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    vec2 q=puff.xy;
    float edge=dot(q,q)+.08*sin(7.*q.x+q.y*3.)+.09*sin(7.*q.y-5.*q.x);
    diffuseColor.a*=(1.-smoothstep(.04,.99,edge))*(1.-puff.z)*smoothstep(.0,.13,puff.z);
    #include <opaque_fragment>
  `,
      );
  };
  const fx = new T.InstancedMesh(new T.PlaneGeometry(), mat, sources.length * 10);
  fx.frustumCulled = false;
  fx.name = 'Chimney wisps';
  world.root.add(fx);
  const matrix = new T.Matrix4();
  return (t, on) => {
    fx.count = 0;
    if (on)
      for (const [x, y, z] of sources) {
        const p = world.gfx.BU.uPlayer.value;
        if ((p.x - x) ** 2 + (p.y - z) ** 2 > 35 ** 2) continue;
        for (let i = 0; i < 10; i++) {
          const u = (t * 0.192 + z * 0.376 + 0.1 * i) % 1,
            dx = 0.22 * sin(5.2 * u + t + x) + 2.48 * u * u;
          matrix
            .makeScale(u, 1, 1)
            .setPosition(x + dx, y + 4.34 * u, z + 0.19 * sin(x + t * 0.83 + u * 7) + 0.45 * u);
          fx.setMatrixAt(fx.count++, matrix);
        }
      }
    fx.visible = fx.count > 0;
    if (fx.visible) fx.instanceMatrix.needsUpdate = true;
  };
}
// Wing tips lift about the shoulders. The same five birds peck by the
// spilled grain, then flush to the fence when the lane is occupied.
function birds(parish) {
  const { world, ground } = parish;
  const P = paint(world.gfx),
    { oval: O, beam: L, tri: F } = P;
  const sky = 0x848b92,
    black = 0x2f2936;
  O(0x67697e, 0, 0.165, 0, 0.103, 0.111, 0.174, [0.23, 0, 0], true);
  O(0x395055, 0, 0.257, 0.092, 0.071, 0.093, 0.07);
  L([0, 0.168, -0.097], [0, 0.21, -0.258], 0.066, 0.037, black, 5);
  for (const a of [-1, 1]) {
    L([a * 0.042, 0.122, 0], [a * 0.051, 0.021, -0.025], 0.012, 0.01, 0xbf7958, 4);
    L([a * 0.05, 0.018, -0.024], [a * 0.05, 0.013, 0.037], 0.013, 0.009, 0xbf7958, 4);
  }
  const neck = P.count();
  O(black, 0, 0.328, 0.118, 0.067, 0.068, 0.065, [], true);
  L([0, 0.319, 0.158], [0, 0.303, 0.237], 0.024, 0.002, 0xe0b987, 5);
  for (const a of [-1, 1]) O(0xe7b061, a * 0.061, 0.332, 0.142, 0.009, 0.012, 0.011);
  const wing = P.count();
  for (const a of [-1, 1]) {
    O(sky, a * 0.084, 0.191, -0.029, 0.042, 0.072, 0.14, [-0.21, 0, 0]);
    for (let j = 0; j < 5; j++) {
      const z = 0.076 - 0.049 * j;
      F(
        [a * 0.083, 0.23, z],
        [a * (0.338 + 0.068 * sin(0.9 * j)), 0.243, z - 0.173],
        [a * 0.084, 0.185, z - 0.09],
        j < 2 ? 0x9da0a5 : 0x4c4d61,
      );
    }
  }
  const mat = world.gfx.lambertFade(0xffffff, { vertexColors: true, side: T.DoubleSide });
  const geo = P.mesh(mat).geometry,
    labels = [];
  const targets = [
    [-651.43, 1175.65, -0.76, 0, 0.68],
    [-651.81, 1175.17, 1.02, 0, -0.78],
    [-655.18, 1168.38, 1.46, 1, 0.89],
    [-654.92, 1167.94, -1.23, 1, -1.12],
    [-655.52, 1168.02, 0.63, 1, -0.43],
  ];
  const flags = new T.InstancedBufferAttribute(new Float32Array(targets.length * 2), 2);
  for (let i = 0; i < P.count(); i++) labels.push(i < neck ? 0 : i < wing ? 1 : 2);
  geo.setAttribute('part', new T.Float32BufferAttribute(labels, 1));
  geo.setAttribute('motion', flags);
  const base = mat.onBeforeCompile;
  mat.customProgramCacheKey = () => 'pigeon12';
  mat.onBeforeCompile = (s) => {
    base(s);
    s.vertexShader =
      'attribute float part;attribute vec2 motion;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    if(part==1.){
     vec2 q=transformed.yz-vec2(.19,.055);
     float a=motion.x;
     transformed.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*q+vec2(.19,.055);
    }else if(part>1. && abs(position.x)>.22){
     float d=abs(position.x)-.081;
     transformed.x=sign(position.x)*(.081+d*cos(motion.y));
     transformed.y+=d*sin(motion.y);
    }
  `,
      );
  };
  const m = new T.InstancedMesh(geo, mat, targets.length);
  m.name = 'Market pigeons';
  m.frustumCulled = false;
  world.root.add(m);
  const rails = [
    [-655.07, 1178, 1.09],
    [-656.48, 1174.75, 1.27],
  ];
  const o = new T.Object3D(),
    states = targets.map(([x, z, a, id, offset]) => {
      const [cx, cz, angle] = rails[id];
      return {
        x,
        z,
        a,
        X: cx + offset * cos(angle),
        Z: cz - offset * sin(angle),
        y: ground(x, z),
        Y: ground(cx, cz) + 0.977,
        u: 0,
      };
    });
  return (t, dt, active) => {
    m.visible = active && world.gfx.torchFactor < 0.73;
    if (!m.visible) return;
    const p = world.gfx.BU.uPlayer.value;
    for (let i = 0; i < states.length; i++) {
      const b = states[i],
        d = (p.x - b.x) ** 2 + (p.y - b.z) ** 2;
      if (d < 2.9 + i * 0.25) b.startled = true;
      if (d > 42) b.startled = false;
      const dir = b.startled ? 1 : -1;
      b.u = T.MathUtils.clamp(b.u + dir * dt * (i < 2 ? 0.87 : 0.661), 0, 1);
      const u = b.u,
        u2 = u * u * (3 - 2 * u),
        fly = sin(PI * u),
        pulse = sin(t * 25 + 3 * i);
      const a = Math.atan2(dir * (b.X - b.x), dir * (b.Z - b.z));
      o.position.set(
        b.x + (b.X - b.x) * u2 + (i >= 2 ? 1.37 : 0) * fly,
        b.y + (b.Y - b.y) * u2 + fly * 2.33,
        b.z + (b.Z - b.z) * u2,
      );
      const mix = Math.min(1, fly * 5);
      o.rotation.y = b.a + Math.atan2(sin(a - b.a), cos(a - b.a)) * mix + 0.207 * sin(t * 2 + i);
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
      flags.setXY(
        i,
        (1 - mix) * Math.max(0, sin(4.21 * t + 2.6 * i)) ** 4 * 1.27,
        (1 - mix) * -1.63 + mix * (pulse * 1.03 + 0.15),
      );
    }
    flags.needsUpdate = m.instanceMatrix.needsUpdate = true;
  };
}
export function hearth(parish, layout, residents) {
  const shades = shadows(parish, [
    ...residents.map(([, x, z]) => [x, z, 0.624, 0.522, 0.86]),
    [-656.64, 1169.18, 1.35, 1.7, 0.8],
    [-657.61, 1158.45, 2.5, 2.5, 0.82],
    ...layout
      .filter(
        ([k, x, z]) =>
          /^(lamp|barrels|pile|stall(?:Cloth|Bread)?|flour)$/.test(k) && Math.abs(x + 650) < 31 && Math.abs(z - 1150) < 45,
      )
      .map(([k, x, z]) => [x, z, k === 'lamp' ? 0.53 : 1.37, k === 'lamp' ? 0.46 : 1.26, 0.82]),
  ]);
  const smoke = chimneys(parish, layout),
    flock = birds(parish);
  return (t, dt, on) => {
    shades.visible = on;
    smoke(t, on);
    flock(t, dt, on);
  };
}
