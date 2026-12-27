import * as T from 'three';

// Seconds since cast, source clip time, hammer direction in actor space.
// The original mixer keeps driving feet, movement and reactions. Sample the
// upper-body mocap only. Never start a second attack or move the actor root.
const moves = {
  anvil: [
    'Attack_3',
    0.085,
    0.29,
    0.47,
    [
      [0, 0.13, -0.55, 0.72, -0.46],
      [0.091, 0.066, -0.21, 0.96, -0.2],
      [0.143, 0.207, 0.02, 0.59, 0.85],
      [0.211, 0.332, 0.01, -0.54, 0.84],
      [0.26, 0.34, 0.04, -0.58, 0.81],
      [0.42, 0.26, -0.25, 0.56, 0.77],
    ],
  ],
  brace: [
    'Hit_React',
    0.14,
    0.53,
    0.8,
    [
      [0, 0.035, -0.8, 0.35, 0.24],
      [0.155, 0.26, -0.98, 0.24, 0.1],
      [0.38, 0.277, -0.96, 0.23, 0.12],
      [0.53, 0.215, -0.83, 0.46, 0.26],
      [0.8, 0.15, -0.54, 0.81, 0.23],
    ],
  ],
  swell: [
    'Attack_1',
    0.09,
    0.33,
    0.58,
    [
      [0, 0.098, 0.93, 0.12, -0.15],
      [0.1, 0.149, 0.95, 0.18, 0.29],
      [0.19, 0.221, 0.66, -0.44, 0.66],
      [0.232, 0.263, 0.15, -0.61, 0.75],
      [0.34, 0.294, -0.21, -0.53, 0.77],
      [0.52, 0.318, -0.72, 0.15, 0.62],
    ],
  ],
  fall: [
    'Attack_3',
    0.16,
    0.54,
    0.94,
    [
      [0, 0.17, -0.45, 0.76, -0.31],
      [0.18, 0.028, -0.18, 0.86, -0.47],
      [0.278, 0.012, 0.09, 0.98, -0.2],
      [0.332, 0.192, 0.03, 0.62, 0.8],
      [0.424, 0.349, -0.14, -0.56, 0.82],
      [0.536, 0.354, -0.08, -0.59, 0.82],
      [0.7, 0.296, -0.36, 0.07, 0.89],
      [0.94, 0.165, -0.51, 0.81, 0.19],
    ],
  ],
  cross: [
    'Attack_2',
    0.067,
    0.32,
    0.5,
    [
      [0, 0.061, 0.91, 0.35, 0.25],
      [0.08, 0.106, 0.74, 0.38, 0.56],
      [0.164, 0.199, -0.79, -0.58, 0.74],
      [0.208, 0.214, -0.81, 0.41, 0.44],
      [0.31, 0.094, 0.65, -0.51, 0.76],
      [0.45, 0.151, 0.16, 0.49, 0.88],
    ],
  ],
};
const tip = new T.Vector3(0.542, 0.316, 0.7); // centre of the fitted Human hammer head
const smooth = T.MathUtils.smoothstep;

export function motion(rig) {
  const root = rig.inner,
    hand = root.getObjectByName('hand_r'),
    hammer = root.getObjectByName('hammer');
  if (!hand || !hammer) return null;
  const tracks = {},
    slots = new Map();
  for (const [name] of Object.values(moves)) {
    if (tracks[name]) continue;
    const clip = rig.animator.clips[name];
    if (!clip) return null;
    const samples = (tracks[name] = []);
    for (const track of clip.tracks) {
      const [bone, prop] = track.name.split('.');
      if (
        prop !== 'quaternion' ||
        !/^(spine_|clavicle_|upperarm_|lowerarm_|hand_|neck_|head$|hammer$)/.test(bone)
      )
        continue;
      const node = root.getObjectByName(bone);
      if (!node) continue;
      if (!slots.has(node)) slots.set(node, { node, saved: new T.Quaternion() });
      samples.push({ node, curve: track.createInterpolant() });
    }
  }
  let applied = false;
  const q = new T.Quaternion(),
    axis = new T.Vector3(),
    dir = new T.Vector3(),
    pt = new T.Vector3(),
    work = new T.Quaternion();
  function restore() {
    if (!applied) return;
    for (const { node, saved } of slots.values()) node.quaternion.copy(saved);
    applied = false;
  }
  function pose(kind, t, out) {
    restore();
    const [clip, rise, release, end, keys] = moves[kind];
    if (t >= end) return false;
    const weight = smooth(t, 0, rise) * (1 - smooth(t, release, end));
    let i = 1;
    while (i < keys.length - 1 && keys[i][0] < t) i++;
    const a = keys[i - 1],
      b = keys[i],
      u = T.MathUtils.clamp((t - a[0]) / (b[0] - a[0]), 0, 1);
    const f = (k) => a[k] + (b[k] - a[k]) * u;
    for (const { node, saved } of slots.values()) saved.copy(node.quaternion);
    applied = true;
    for (const { node, curve } of tracks[clip])
      node.quaternion.slerp(q.fromArray(curve.evaluate(f(1))), weight);
    // Turn the hand and grip as one unit. Keep the handle in the palm.
    hammer.updateWorldMatrix(true, false);
    hand.getWorldPosition(pt);
    const contact=rig.edge19||tip;
    axis.copy(contact).applyMatrix4(hammer.matrixWorld).sub(pt).normalize();
    dir.set(f(2), f(3), f(4)).normalize().applyQuaternion(rig.root.getWorldQuaternion(q));
    hand.parent.getWorldQuaternion(work).invert();
    axis.applyQuaternion(work);
    dir.applyQuaternion(work);
    q.setFromUnitVectors(axis, dir);
    work.identity().slerp(q, weight);
    hand.quaternion.premultiply(work);
    hammer.updateWorldMatrix(true, false);
    out.copy(contact).applyMatrix4(hammer.matrixWorld);
    return true;
  }
  return { pose, restore };
}
