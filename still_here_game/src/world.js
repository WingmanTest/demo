import {field,doorstep} from './field07.js?v=8';
import { court } from './court.js?v=20';
// Builds the static prologue world from levels/prologue.json using instanced grey blocks (very few draw calls).
import { orchard, wash } from './homestead.js?v=23';
import * as THREE from 'three';
import { rng, lerp } from 'sh/util';

const BOX_COL = { post_lantern: 0x6b5a3a, homestead: 0x6d655b, shed: 0x625b52, fence: 0x5d554b, ruin_house: 0x5c5b55, ruin_wall: 0x62625c, dog_basket: 0x5b4a38 };
const BOX_KINDS = new Set(Object.keys(BOX_COL));

function groundTexture() {
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); const R = rng(7);
  g.fillStyle = '#2a3224'; g.fillRect(0, 0, S, S);
  const blot = (col, n, rmin, rmax, a) => {
    for (let i = 0; i < n; i++) {
      const x = R() * S, y = R() * S, r = rmin + R() * (rmax - rmin);
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); gr.addColorStop(0, col + a + ')'); gr.addColorStop(1, col + '0)');
        g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
    }
  };
  blot('rgba(56,72,46,', 26, 18, 52, 0.45); blot('rgba(16,24,38,', 18, 18, 52, 0.55); blot('rgba(90,80,58,', 22, 8, 24, 0.3); blot('rgba(10,12,10,', 26, 5, 15, 0.4);
  for (let i = 0; i < 700; i++) { g.fillStyle = 'rgba(' + (36 + R() * 40 | 0) + ',' + (40 + R() * 40 | 0) + ',' + (30 + R() * 24 | 0) + ',' + (0.05 + R() * 0.14) + ')'; g.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}

export function buildWorld(gfx, level, hide) {
  const hb = hide ? hide.blocks : new Set(), hs = hide ? hide.scatters : new Set();
  const scene = gfx.scene, L = level.data, W = {};
  const dummy = new THREE.Object3D();

  // ---- ground (visual terrain; gameplay is flat) ----
  {
    const x0 = -70, x1 = 70, z0 = -185, z1 = 60, step = 2;
    const nx = Math.round((x1 - x0) / step), nz = Math.round((z1 - z0) / step);
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2);
    let p = 0, q = 0;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * step, z = z0 + j * step;
      pos[p++] = x; pos[p++] = level.terrainY(x, z) - 0.08; pos[p++] = z; uv[q++] = x / 14; uv[q++] = z / 14;
    }
    const idx = [];
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, gfx.lambert(0xffffff, { map: groundTexture(), flatShading: false }));
    m.frustumCulled = false; scene.add(m); W.ground = m;
  }

  // ---- walkway: CC0 Poly Haven cobblestone (darkened), alpha-feathered edges so it melts into the ground; 1 extra draw call ----
  {
    const path = level.path, hw = level.pathWidth / 2, TILE = 2.6;   // 1 texture tile = 2.6 m -> stones ~35-45 cm
    const P = [], U = [], Cc = [], I = [];
    const ROWS = [[-1.09, 0], [-0.82, .55], [-0.6, 1], [-.3, 1], [0, 1], [.3, 1], [.6, 1], [.82, .55], [1.09, 0]];   // [across-path offset in half-widths, alpha]
    for (let i = 0; i < path.length; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
      let radius = hw;
      for (const pk of L.path.pockets) {
        const u = (path[i][1] - pk.z0) / (pk.z1 - pk.z0);
        if (u > 0 && u < 1) radius += (pk.width * .48 - hw) * Math.sin(Math.PI * u) ** 2;
      }
      for (const [o, al] of ROWS) {
        const x = path[i][0] - tz * radius * o, z = path[i][1] + tx * radius * o;
        P.push(x, level.terrainY(x, z) + 0.03, z); U.push(x / TILE, z / TILE); Cc.push(0.82, 0.88, 0.96, al);
      }
      if (i) for (let k = 0; k < ROWS.length - 1; k++) { const p0 = (i - 1) * ROWS.length + k, p1 = i * ROWS.length + k; I.push(p0, p1, p0 + 1, p0 + 1, p1, p1 + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(Cc, 4));
    g.setIndex(I); g.computeVertexNormals();
    const tex = new THREE.TextureLoader().load('./assets/env/path_cobble.jpg?v=17'); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
    const m = new THREE.Mesh(g, gfx.lambert(0xffffff, { map: tex, vertexColors: true, transparent: true, depthWrite: false, flatShading: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.frustumCulled = false; m.renderOrder = 1; scene.add(m); W.path = m;
  }

  // ---- draped surfaces: path, pockets, arena floor, pools (vertex-coloured, one draw call) ----
  {
    const P = [], C = [], I = [];
    const col = new THREE.Color();
    const addVert = (x, z, lift, hex) => { col.set(hex); P.push(x, level.terrainY(x, z) + lift, z); C.push(col.r, col.g, col.b); return P.length / 3 - 1; };
    const ellipse = (cx, cz, rx, rz, rot, lift, hex, hexEdge) => {
      const segs = 28, rings = 3, base = P.length / 3;
      addVert(cx, cz, lift, hex);
      for (let r = 1; r <= rings; r++) for (let s = 0; s < segs; s++) {
        const a = s / segs * Math.PI * 2, ux = Math.cos(a) * rx * r / rings, uz = Math.sin(a) * rz * r / rings;
        const wx = cx + ux * Math.cos(rot) - uz * Math.sin(rot), wz = cz + ux * Math.sin(rot) + uz * Math.cos(rot);
        addVert(wx, wz, lift, r === rings && hexEdge ? hexEdge : hex);
      }
      for (let s = 0; s < segs; s++) { const s2 = (s + 1) % segs; I.push(base, base + 1 + s, base + 1 + s2); }
      for (let r = 1; r < rings; r++) for (let s = 0; s < segs; s++) {
        const s2 = (s + 1) % segs, a = base + 1 + (r - 1) * segs + s, b = base + 1 + (r - 1) * segs + s2, c = base + 1 + r * segs + s, d = base + 1 + r * segs + s2;
        I.push(a, c, b, b, c, d);
      }
    };
    for (const s of L.surfaces) {
      if (s.shape !== 'ellipse') continue;
      if (s.kind === 'arena') court(gfx, level, s);
      else if (s.kind === 'pool') ellipse(s.x, s.z, s.rx, s.rz, s.rot || 0, 0.06, 0x2a4a70, 0x1b3350);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.Mesh(g, gfx.lambert(0xffffff, { vertexColors: true, flatShading: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.frustumCulled = false; scene.add(m);
  }

  // ---- collect instances ----
  const boxes = [], rocks = [], cones = [], mounds = [];
  for (const b of L.blocks) {
    if (hb.has(b.id)) continue;   // replaced by the environment kit (src/env.js)
    const ty = level.terrainY(b.x, b.z), rot = b.rot || 0;
    if (BOX_KINDS.has(b.kind)) {
      boxes.push({ x: b.x, y: ty - 0.6, z: b.z, sx: b.sx, sy: b.sy + 0.6, sz: b.sz, rot, col: BOX_COL[b.kind] });
      if (b.kind === 'homestead' || b.kind === 'shed') boxes.push({ x: b.x, y: ty + b.sy, z: b.z, sx: b.sx + 0.8, sy: 0.35, sz: b.sz + 0.8, rot, col: 0x453e38 });
    } else if (b.kind === 'crag') rocks.push({ x: b.x, y: ty + b.sy * 0.4, z: b.z, sx: b.sx, sy: b.sy, sz: b.sz, rot, col: 0x3d4146 });
    else if (b.kind === 'cairn') cones.push({ x: b.x, y: ty - 0.2, z: b.z, r: b.sx / 2, h: b.sy + 0.2, rot, col: 0x77746c });
    else if (b.kind === 'bonepile') mounds.push({ id: b.id, x: b.x, y: ty - 0.4, z: b.z, sx: b.sx, sy: b.sy, sz: b.sz, rot, col: b.id === 'waiting_pile' ? 0x7d7868 : 0x8f8a78 });
  }
  const R = rng(99);
  for (const s of L.scatters) {
    if (hs.has(s.id)) continue;   // replaced by the environment kit
    const rg = s.region; if (!rg) continue; const r = rng(s.seed || 1);
    const count = s.count || 0;
    for (let i = 0; i < count; i++) {
      const x = lerp(rg.x0, rg.x1, r()), z = lerp(rg.z0, rg.z1, r()), h = lerp(s.hMin || 1, s.hMax || 2, r()), yaw = r() * 6.28, tint = r();
      if (s.avoidPath && level.distToPath(x, z) < s.avoidPath) continue;
      if (s.avoidPools) { let bad = false; for (const sf of L.surfaces) if (sf.kind === 'pool' && Math.hypot(x - sf.x, z - sf.z) < Math.max(sf.rx, sf.rz) + 0.6) bad = true; if (bad) continue; }
      const ty = level.terrainY(x, z);
      if (s.kind === 'pine_black') cones.push({ x, y: ty - 0.2, z, r: h * 0.26, h, rot: yaw, col: tint > 0.5 ? 0x1c2a26 : 0x18231f });
      else if (s.kind === 'rock') rocks.push({ x, y: ty + h * 0.3, z, sx: h * 1.6, sy: h, sz: h * 1.3, rot: yaw, col: tint > 0.5 ? 0x4a4f56 : 0x3b4047 });
    }
  }
  function instanced(geo, mat, list, setter) {
    if (!list.length) return null;
    const im = new THREE.InstancedMesh(geo, mat, list.length); const c = new THREE.Color();
    list.forEach((it, i) => { setter(dummy, it); dummy.updateMatrix(); im.setMatrixAt(i, dummy.matrix); c.set(it.col); im.setColorAt(i, c); });
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; im.frustumCulled = false; scene.add(im); return im;
  }
  const boxGeo = new THREE.BoxGeometry(1, 1, 1); boxGeo.translate(0, 0.5, 0);
  instanced(boxGeo, gfx.lambertFade(0xffffff), boxes, (d, b) => { d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.rot, 0); d.scale.set(b.sx, b.sy, b.sz); });
  instanced(new THREE.IcosahedronGeometry(0.5, 0), gfx.lambertFade(0xffffff), rocks, (d, b) => { d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.rot, 0); d.scale.set(b.sx, b.sy, b.sz); });
  const coneGeo = new THREE.ConeGeometry(1, 1, 6, 1); coneGeo.translate(0, 0.5, 0);
  instanced(coneGeo, gfx.lambertFade(0xffffff), cones, (d, b) => { d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.rot, 0); d.scale.set(b.r, b.h, b.r); });
  const moundGeo = new THREE.SphereGeometry(0.5, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const mm = instanced(moundGeo, gfx.lambertFade(0xffffff), mounds, (d, b) => { d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.rot, 0); d.scale.set(b.sx, b.sy * 2, b.sz); });
  W.mounds = mm; W.moundList = mounds;
  W.setMound = (id, dx, dz, sy) => {
    const i = mounds.findIndex((m) => m.id === id); if (i < 0) return; const b = mounds[i];
    dummy.position.set(b.x + dx, b.y, b.z + dz); dummy.rotation.set(0, b.rot, 0); dummy.scale.set(b.sx, b.sy * 2 * sy, b.sz); dummy.updateMatrix(); mm.setMatrixAt(i, dummy.matrix); mm.instanceMatrix.needsUpdate = true;
  };

  // ---- the fallen along the verges: lying grey capsules (atmosphere + what the enemies rise from) ----
  {
    const geo = new THREE.CapsuleGeometry(0.24, 1.2, 3, 6); geo.rotateX(Math.PI / 2); geo.translate(0, 0.24, 0);
    const list = [];
    for (let i = 0; i < 22; i++) {
      const z = lerp(-4, -96, R()); const side = R() < 0.5 ? -1 : 1; const x = level.pathXAtZ(z) + side * lerp(2.7, 6.2, R());
      if (!level.walkable(x, z) && level.distToPath(x, z) > 9.5) continue;
      list.push({ x, y: level.terrainY(x, z) - 0.03, z, yaw: R() * 6.28, col: 0x4b473f });
    }
    instanced(geo, gfx.lambert(0xffffff), list.map((f) => ({ x: f.x, y: f.y, z: f.z, rot: f.yaw, col: f.col })), (d, b) => { d.position.set(b.x, b.y, b.z); d.rotation.set(0, b.rot, 0); d.scale.set(1, 1, 1); });
  }

  // ---- guide-post lantern (warm, emissive only: no extra lights) ----
  {
    const b = level.block('guide_post');
    if (b) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.28), gfx.basic(0xffb060)); m.position.set(b.x + 0.3, level.terrainY(b.x, b.z) + b.sy - 0.25, b.z); m.frustumCulled = false; scene.add(m); }
  }
  const garden = orchard(gfx, level);
  wash(gfx,W);
  doorstep(garden);
  W.fieldReady=field(gfx,W,level,garden);
  return W;
}
