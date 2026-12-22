import * as T from 'three';

// All bursts share two dynamic vertex streams. Positions are in world metres
// so the same horizon bend and depth test apply as for the ground and actors.
export function inkBatch(gfx, light, name = 'Burden', n = light ? 7200 : 5400) {
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(n * 3), 3).setUsage(T.DynamicDrawUsage);
  const tint = new T.BufferAttribute(new Float32Array(n * 4), 4).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', tint);
  const mat = gfx.basic(0xffffff, {
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    vertexColors: true,
    fog: false,
    blending: light ? T.AdditiveBlending : T.NormalBlending,
  });
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(geo, mat);
  mesh.name = name + (light ? ' · light' : ' · ink');
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = light ? 6 : 5;
  gfx.scene.add(mesh);
  const colors = new Map();
  let i = 0;
  function tri(a, b, c, col, alpha) {
    if (alpha <= 0.003 || i + 3 > n) return;
    let k = colors.get(col);
    if (!k) {
      k = new T.Color(col);
      colors.set(col, k);
    }
    pos.setXYZ(i, a.x, a.y, a.z);
    pos.setXYZ(i + 1, b.x, b.y, b.z);
    pos.setXYZ(i + 2, c.x, c.y, c.z);
    alpha = Math.min(alpha, 1);
    for (let q = 0; q < 3; q++) tint.setXYZW(i++, k.r, k.g, k.b, alpha);
  }
  function quad(a, b, c, d, k, a0) {
    tri(a, b, c, k, a0);
    tri(a, c, d, k, a0);
  }
  const v = new T.Vector3(),
    t = new T.Vector3(),
    a1 = v.clone(),
    b1 = v.clone(),
    a2 = v.clone(),
    b2 = v.clone();
  function edge(a, b, w, z, k, alpha, flat = false) {
    if (alpha <= 0.003) return;
    v.subVectors(b, a);
    if (flat) v.set(-v.z, 0, v.x);
    else v.cross(t.subVectors(gfx.camera.position, a));
    v.normalize();
    a1.copy(a).addScaledVector(v, w);
    b1.copy(b).addScaledVector(v, z);
    a2.copy(a).addScaledVector(v, -w);
    b2.copy(b).addScaledVector(v, -z);
    quad(a1, b1, b2, a2, k, alpha);
  }
  function finish() {
    mesh.visible = i > 0;
    if (i) {
      geo.setDrawRange(0, i);
      for (const attr of [pos, tint]) {
        attr.clearUpdateRanges();
        attr.addUpdateRange(0, i * attr.itemSize);
        attr.needsUpdate = true;
      }
    }
    i = 0;
  }
  return { tri, quad, edge, finish };
}
