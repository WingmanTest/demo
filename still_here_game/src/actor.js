import { resident } from './homestead.js?v=18';
// Placeholder actor visuals: grey capsule + facing nose + blob shadow. Swap for real rigged models later (keep the same interface).
import * as THREE from 'three';

const capCache = new Map();
function capsule(r, h) { const k = r + 'x' + h; if (!capCache.has(k)) capCache.set(k, new THREE.CapsuleGeometry(r, Math.max(0.01, h - 2 * r), 4, 10)); return capCache.get(k); }
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
let shadowGeo = null, shadowMap;
function softFootprint() {
  if (shadowMap) return shadowMap;
  const c = document.createElement('canvas'); c.width=c.height=64;
  const ctx=c.getContext('2d'), ramp=ctx.createRadialGradient(32,32,0,32,32,32);
  ramp.addColorStop(0,'#000'); ramp.addColorStop(.46,'#000a'); ramp.addColorStop(1,'#0000');
  ctx.fillStyle=ramp; ctx.fillRect(0,0,64,64);
  shadowMap=new THREE.CanvasTexture(c);
  return shadowMap;
}

export function makeActor(gfx, o) {
  const r = o.radius, h = o.height;
  const root = new THREE.Group();
  const lie = new THREE.Group(); root.add(lie);                // pivot at the feet (lying pose rotates this)
  const roll = new THREE.Group(); roll.position.y = h / 2; lie.add(roll); // pivot at mid-body (dodge roll, lean, bob)
  const mat = gfx.lambert(o.color, { emissive: 0x000000 });
  const body = new THREE.Mesh(capsule(r, h), mat); body.frustumCulled = false; roll.add(body);
  const nose = new THREE.Mesh(boxGeo, gfx.lambert(o.noseColor || 0x9a9a9a, { emissive: o.noseEmissive || 0x000000 }));
  nose.scale.set(r * 0.9, r * 0.45, r * 0.7); nose.position.set(0, h * 0.18, r * 0.95); nose.frustumCulled = false; roll.add(nose);
  if (!shadowGeo) { shadowGeo = new THREE.CircleGeometry(1, 16); shadowGeo.rotateX(-Math.PI / 2); }
  const shadow = new THREE.Mesh(shadowGeo, gfx.basic(0x000000, { transparent: true, opacity: 0.6, map: softFootprint(), depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  shadow.scale.set(o.shadow || r * 1.5, 1, o.shadow || r * 1.5); shadow.position.y = 0.09; shadow.frustumCulled = false; root.add(shadow);
  root.frustumCulled = false;
  gfx.scene.add(root);
  const A = {
    root, lie, roll, body, nose, mat, shadow, radius: r, height: h, model: null, modelMats: null,
    setFlash(v) { mat.emissive.setRGB(v, v * 0.9, v * 0.8); if (A.modelMats) for (const m of A.modelMats) { const k = m.userData.base || 0; m.emissive.setRGB(Math.max(v, k), Math.max(v * 0.9, k), Math.max(v * 0.8, k)); } },
    setTint(rr, g, b) { mat.emissive.setRGB(rr, g, b); if (A.modelMats) for (const m of A.modelMats) { const k = m.userData.base || 0; m.emissive.setRGB(Math.max(rr, k), Math.max(g, k), Math.max(b, k)); } },
    // swap the capsule for a real model (feet at the actor root, facing +Z). The capsule stays as the hidden fallback.
    attachModel(obj, mats) { A.model = obj; A.modelMats = mats || null; root.add(obj); body.visible = false; nose.visible = false; },
    setLying(t) { lie.rotation.x = -Math.PI / 2 * t; lie.position.y = r * t; },   // 0 upright .. 1 flat on the ground
    place(x, y, z, yaw) { root.position.set(x, y, z); root.rotation.y = yaw; }
  };
  // Only the two intro portraits use these sizes and palette entries.
  if ((o.height===1.75 && o.color===0x5d6a82) || (o.height===.9 && o.color===0x7a6248)) {
    A.attachModel(resident(gfx,o.height===.9));
  }
  return A;
}

const sectorCache = new Map();
// flat fan with its apex at the origin, opening toward local +Z (arc in degrees; 360 = full circle). Radius 1.
export function sectorGeo(arcDeg) {
  if (sectorCache.has(arcDeg)) return sectorCache.get(arcDeg);
  const segs = Math.max(6, Math.round(arcDeg / 8)), P = [0, 0, 0], I = [], half = arcDeg * Math.PI / 360;
  for (let i = 0; i <= segs; i++) { const a = -half + (2 * half) * i / segs; P.push(Math.sin(a), 0, Math.cos(a)); if (i > 0) I.push(0, i, i + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  sectorCache.set(arcDeg, g); return g;
}
const rectCache = new Map();
// flat rectangle from the origin extending +Z (length 1), width given in metres (x scale handled by caller via geometry)
export function rectGeo(width) {
  const k = String(width); if (rectCache.has(k)) return rectCache.get(k);
  const w = width / 2, g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, w, 0, 1, -w, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
  rectCache.set(k, g); return g;
}
