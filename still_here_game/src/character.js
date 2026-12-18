// Burden v8. Local rotations solved at the original bone lengths with the
// elbow outside the ribs and the haft crossing the right pauldron. The hammer
// and fingers stay attached to the hand throughout the mixer crossfade.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANIM_HIT_TIME } from 'sh/burden_loader';

const carry = {
  upperarm_r: [0.344854, 0.078956, 0.39848, 0.8462],
  lowerarm_r: [0.711639, 0.060149, 0.061387, 0.697269],
  hand_r: [0.48243, -0.148624, -0.255956, 0.824414],
};

// Shape the visual tracks once at load time. Preserve timing, root motion,
// the planted feet, hammer release, and the original key at each impact.
export function directClips(clips) {
  for (const clip of clips) {
    const idle = clip.name === 'Idle_ShoulderHammer',
      walk = clip.name === 'Walk';
    const run = clip.name === 'Run',
      recoil = clip.name === 'Hit_React';
    const hit = ANIM_HIT_TIME[clip.name];
    if (!(idle || walk || run || recoil || hit)) continue;
    clip.tracks = clip.tracks.map((track) => {
      const [bone, type] = track.name.split('.');
      const grip = (idle || walk) && carry[bone];
      if (type !== 'quaternion' || (!grip && !['spine_02', 'head', 'upperarm_l'].includes(bone))) return track;
      const times = new Set(track.times);
      for (let i = 0; i <= 24; i++) times.add(Math.fround((i * clip.duration) / 24));
      if (hit) times.add(Math.fround(hit));
      const ts = [...times].sort((a, b) => a - b),
        values = [];
      const sample = track.createInterpolant(),
        q = new T.Quaternion(),
        delta = new T.Quaternion();
      for (const t of ts) {
        const phase = (t / clip.duration) * 2 * Math.PI,
          breath = Math.sin(phase),
          step = Math.sin(2 * phase);
        q.fromArray(grip || sample.evaluate(t)).normalize();
        let x = 0,
          y = 0,
          z = 0;
        if (grip) {
          if (bone === 'upperarm_r') z = idle ? 0.012 * breath : 0.024 * step;
          if (bone === 'lowerarm_r') x = idle ? -0.009 * breath : -0.03 * step;
        } else if (idle) {
          if (bone === 'spine_02') x = -0.135 - 0.018 * breath;
          if (bone === 'head') {
            x = 0.042 + 0.012 * breath;
            y = 0.028 * Math.cos(phase);
          }
          if (bone === 'upperarm_l') z = 0.06 + 0.018 * breath;
        } else if (walk || run) {
          if (bone === 'spine_02') {
            x = run ? 0.042 + 0.024 * step : -0.034 + 0.012 * step;
            y = (run ? 0.061 : 0.038) * breath;
          }
          if (bone === 'head') {
            x = run ? -0.038 : 0.012;
            y = -0.028 * breath;
          }
        } else if (hit && t > hit) {
          const settle = Math.sin((Math.PI * (t - hit)) / (clip.duration - hit)) ** 2;
          if (bone === 'spine_02') {
            x = 0.083 * settle;
            y = (clip.name === 'Attack_2' ? -0.072 : 0.072) * settle;
          }
          if (bone === 'head') x = -0.055 * settle;
        } else if (recoil) {
          const kick = Math.sin(phase * 0.5) ** 2;
          if (bone === 'spine_02') {
            x = -0.077 * kick;
            z = -0.05 * kick;
          }
          if (bone === 'head') x = -0.13 * kick;
        }
        q.multiply(delta.setFromEuler(new T.Euler(x, y, z))).toArray(values, values.length);
      }
      return new T.QuaternionKeyframeTrack(track.name, ts, values);
    });
  }
}

export function armor(gfx, m) {
  gfx.bend(m, false);
  const previous = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    previous(sh);
    sh.fragmentShader = sh.fragmentShader.replace(
      'float edgeInk=',
      `
      float plane = dot(normal,vec3(-.46,.77,.44));
      float band = smoothstep(.12,.20,plane)+.65*smoothstep(.68,.74,plane);
      outgoingLight *= 1.28+.32*band;
      outgoingLight += diffuseColor.rgb*(vec3(.18,.2,.31)+vec3(.47,.39,.30)*band);
      outgoingLight += vec3(.065,.085,.135)*smoothstep(.76,.94,plane);
      float edgeInk=`,
    );
  };
  m.customProgramCacheKey = () => 'burden-paint-1';
}

// One backface pass shared across the armor and hammer, with variable stroke
// width in bind space so the line does not shimmer as the camera tracks.
export function outline(gfx, root, fitted = false) {
  const pieces = [];
  let source;
  root.traverse((n) => {
    if (!n.isSkinnedMesh || /Hair|Eyes/.test(n.name)) return;
    // On the fitted kit the relief, facial features and belts share a silhouette
    // with larger pieces. Avoid tracing individual stitches, rivets and eyelids.
    if (fitted && /Brass|Garnet|Head|Hide/.test(n.name)) return;
    source = n;
    const g = new T.BufferGeometry();
    for (const k of ['position', 'normal', 'skinIndex', 'skinWeight'])
      g.setAttribute(k, n.geometry.attributes[k]);
    g.setIndex(n.geometry.index);
    pieces.push(g);
  });
  if (!source) return;
  const geometry = mergeGeometries(pieces, false);
  if (!geometry) return;
  const mat = gfx.bend(new T.MeshLambertMaterial({ color: 0x030209, side: T.BackSide }), false);
  const previous = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh) => {
    previous(sh);
    sh.vertexShader = sh.vertexShader.replace(
      '#include <skinning_vertex>',
      `
      #include <skinning_vertex>
      transformed+=normalize(objectNormal)*(${fitted ? ".0065+.002" : ".012+.004"}*sin(dot(position,vec3(12.,24.,7.))));`,
    );
  };
  mat.customProgramCacheKey = () => fitted ? 'burden-ink-06b' : 'burden-ink-1';
  const m = new T.SkinnedMesh(geometry, mat);
  m.name = 'Burden_Ink';
  m.bind(source.skeleton, source.bindMatrix);
  m.position.copy(source.position);
  m.quaternion.copy(source.quaternion);
  m.scale.copy(source.scale);
  source.parent.add(m);
}

// Folded wine cloth and a small split brass clasp. Keep the hem above the
// hips so it follows the rib cage without needing a second physics rig.
import { paint } from './homestead.js?v=18';
export function mantle(gfx, wrap) {
  const spine = wrap.getObjectByName('spine_03');
  if (!spine) return;
  const { tri, beam, oval, mesh } = paint(gfx);
  const wine = [0x64182d, 0x8e263a, 0x8f2f41, 0x58142b, 0x75152b, 0x4b1020];
  const brass = 0xc18c52,
    shade = 0x230f1a;
  const panel = (a, b, c, d, color) => {
    tri(a, b, c, color);
    tri(a, c, d, color);
  };
  const point = (i, row) => {
    const u = i / 16,
      a = u * 2 * Math.PI,
      ripple = Math.sin(5 * a + 0.4);
    const f = Math.max(Math.sin(a), 0),
      back = Math.max(-Math.sin(a), 0);
    const radius = [0.145, 0.19, 0.25, 0.31][row];
    return [
      radius * Math.cos(a) - 0.021,
      [1.523, 1.482, 1.441, 1.39][row] + 0.013 * ripple - (row / 3) ** 2 * (0.115 * f + 0.055 * back),
      0.145 + radius * (0.87 + 0.06 * ripple) * Math.sin(a) - 0.009 * row * back,
    ];
  };
  for (let i = 0; i < 16; i++) {
    for (let j = 0; j < 3; j++)
      panel(point(i, j), point(i + 1, j), point(i + 1, j + 1), point(i, j + 1), wine[(i + 3 * j) % 6]);
    beam(point(i, 3), point(i + 1, 3), 0.01, 0.009, shade, 4);
    beam(point(i, 0), point(i + 1, 0), 0.008, 0.009, 0xb24b50, 4);
  }
  const tail = (i, j) => {
    const u = i / 12,
      v = j / 3;
    return [
      (0.46 + 0.17 * v) * (u - 0.5) + 0.08 * v,
      1.423 -
        0.29 * v -
        0.18 * u * v -
        (j === 3 ? [0.045, 0, 0.088, 0.025, 0.072, 0.105, 0.02, 0.1, 0.08, 0.13, 0.086, 0.1, 0][i] : 0),
      -0.039 - 0.187 * v + 0.093 * Math.pow(2 * u - 1, 2) + 0.023 * Math.cos(2.55 * i + 0.4 * v),
    ];
  };
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 3; j++)
      panel(tail(i, j), tail(i + 1, j), tail(i + 1, j + 1), tail(i, j + 1), wine[(i + 1) % 6]);
    beam(tail(i, 3), tail(i + 1, 3), 0.008, 0.005, shade, 4);
  }
  for (const i of [1, 10]) for (let j = 0; j < 3; j++) beam(tail(i, j), tail(i, j + 1), 0.008, 0.005, brass, 4);
  for (const sign of [-1, 1]) {
    beam([0.086, 1.435, 0.353], [0.086 + 0.048 * sign, 1.38, 0.365], 0.012, 0.01, brass);
    beam([0.086 + 0.048 * sign, 1.38, 0.365], [0.086, 1.32, 0.368], 0.01, 0.005, brass);
  }
  oval(0.086, 1.38, 0.362, 0.028, 0.037, 0.016, 0x30131a);
  const m = mesh(gfx.lambert(0xffffff, { side: T.DoubleSide, vertexColors: true, emissive: 0x120308 }));
  m.name = 'Burden_Mantle';
  wrap.add(m);
  wrap.updateMatrixWorld(true);
  spine.attach(m);
}
