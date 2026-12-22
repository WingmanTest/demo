import {supplies,fallen,contacts} from './waystation.js?v=1';
import {grow, replaced} from './grove08.js?v=9';
import {prepareStone,enabled} from './field07.js?v=8';
// Environment kit (free CC0 KayKit pieces, see assets/env/LICENSES.md). Reads levels/prologue_env.json, merges every placed piece into a few
// static meshes (one per material per z-band, so only a handful of draw calls) and shows only the bands near the player.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export async function loadEnv(gfx, level, V, qs) {
  const spec = await (await fetch('./levels/prologue_env.json?v=' + V)).json();
  const [gltf,stock] = await Promise.all([
    new GLTFLoader().loadAsync('./' + spec.kit + '?v=' + V), supplies(gfx)
  ]);
  const mul = qs && qs.has('envmul') ? +qs.get('envmul') : (spec.mul || 1);
  // kit asset id -> list of { pos, uv, idx, matKey }
  const kit = new Map(), mats = new Map();
  gltf.scene.children.forEach((node) => {
    const parts = [];
    node.traverse((m) => {
      if (!m.isMesh) return;
      const g = m.geometry, mat = m.material, key = mat.name || mat.uuid;
      if (!mats.has(key)) { const map = mat.map || null; if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 2; } const fm = gfx.lambertFade(0xffffff, { map, vertexColors: true }); if (mat.alphaTest > 0) { fm.alphaTest = mat.alphaTest; fm.side = THREE.DoubleSide; } mats.set(key, fm); }
      // read through the attribute accessors (the loader may hand back interleaved/strided data)
      const pa = g.attributes.position, ua = g.attributes.uv, ca = g.attributes.color, n = pa.count, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), vc = ca ? new Float32Array(n * 3) : null;
      for (let i = 0; i < n; i++) { pos[i * 3] = pa.getX(i); pos[i * 3 + 1] = pa.getY(i); pos[i * 3 + 2] = pa.getZ(i); if (ua) { uv[i * 2] = ua.getX(i); uv[i * 2 + 1] = ua.getY(i); } if (vc) { vc[i * 3] = ca.getX(i); vc[i * 3 + 1] = ca.getY(i); vc[i * 3 + 2] = ca.getZ(i); } }
      const idx = new Uint32Array(g.index ? g.index.count : n); if (g.index) for (let i = 0; i < idx.length; i++) idx[i] = g.index.getX(i); else for (let i = 0; i < n; i++) idx[i] = i;
      parts.push({ pos, uv, idx, key, vc });
    });
    kit.set(node.name, parts);
  });
  if (stock) {
    mats.set(stock.key, stock.mat);
    for (const [id, replacement] of stock.replacement) kit.set(id, replacement);
  }
  const shrouds = kit.has('m_shroud');
  const visibleProps = shrouds ? spec.props.concat(fallen(level)) : spec.props;
  const contact = contacts(gfx, level, visibleProps);
  const band = spec.bandM || 22, bands = new Map(); // key 'bandIdx|matKey' -> accumulators
  const colliders = [];
  let nProps = 0, nMissing = 0;
  for (const p of visibleProps) {
    const parts = kit.get(p.a); if (!parts) { nMissing++; continue; }
    const sc = Array.isArray(p.s) ? p.s : [p.s === undefined ? 1 : p.s, p.s === undefined ? 1 : p.s, p.s === undefined ? 1 : p.s];
    const y0 = level.terrainY(p.x, p.z) + (p.y || 0) - 0.04, c = Math.cos(p.r || 0), s = Math.sin(p.r || 0);
    const weather = /^(h_fence|q_stool|q_chest|q_cart|q_workbench|x_wheelbarrow|x_pallet)/.test(p.a) ? .46 : 1;
    const t = (p.t === undefined ? 1 : p.t) * mul * weather, tc = p.tc || [1, 1, 1];
    const bi = Math.floor(-p.z / band);
    const submerged = p.a === 'n_fern' && level.data.surfaces.some(s => s.kind === 'pool' && Math.hypot((p.x-s.x)/s.rx,(p.z-s.z)/s.rz)<1);
    if (!submerged && !replaced(p)) for (const part of parts) {
      const k = part.key === stock?.key ? part.key : bi + '|' + part.key; let acc = bands.get(k);
      if (!acc) { acc = { bi, key: part.key, pos: [], uv: [], col: [], idx: [], masonry: [] }; bands.set(k, acc); }
      if (part.key === stock?.key) {
        acc.ranges ??= [];
        acc.ranges.push({z:p.z,start:acc.idx.length,end:acc.idx.length+part.idx.length});
      }
      const stone = /^(d_wall|d_pillar|d_column|d_rubble|x_wall|h_fence_pillar|h_gravemarker|h_arch|h_shrine|x_rock|x_hill|n_rock)/.test(p.a);
      const base = acc.pos.length / 3, n = part.pos.length / 3;
      for (let i = 0; i < n; i++) {
        const lx = part.pos[i * 3] * sc[0], ly = part.pos[i * 3 + 1] * sc[1], lz = part.pos[i * 3 + 2] * sc[2];
        if(enabled)acc.masonry.push(stone?1:0);
        acc.pos.push(p.x + lx * c + lz * s, y0 + ly, p.z - lx * s + lz * c);
        if (part.vc) acc.col.push(t * tc[0] * part.vc[i * 3], t * tc[1] * part.vc[i * 3 + 1], t * tc[2] * part.vc[i * 3 + 2]); else acc.col.push(t * tc[0], t * tc[1], t * tc[2]);
        if (part.uv) acc.uv.push(part.uv[i * 2], part.uv[i * 2 + 1]); else acc.uv.push(0.5, 0.5);
      }
      if (part.idx) for (let i = 0; i < part.idx.length; i++) acc.idx.push(part.idx[i] + base); else for (let i = 0; i < n; i++) acc.idx.push(i + base);
    }
    if (!p.verge) nProps++;
    if (p.c) { const rot = p.r || 0, hx = p.c[0], hz = p.c[1]; colliders.push({ id: 'env_' + nProps, x: p.x, z: p.z, hx, hz, c: Math.cos(rot), s: Math.sin(rot), ext: Math.hypot(hx * 2, hz * 2) / 2 + 1 }); }
  }
  for (const c of colliders) level.colliders.push(c);
  const meshes = [], stoneMats = new Set();
  let tris = 0;
  for (const acc of bands.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(acc.pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(acc.col, 3));
    // One contiguous sorted draw for the kit, regardless of the number of bands.
    if (acc.ranges) {
      const ordered=[];
      for(const row of acc.ranges.sort((a,b)=>a.z-b.z)){
        const start=ordered.length;
        for(let i=row.start;i<row.end;i++) ordered.push(acc.idx[i]);
        row.start=start;row.end=ordered.length;
      }
      acc.idx=ordered;
    }
    g.setIndex(acc.idx);
    g.computeVertexNormals();
    if (enabled) {
      g.setAttribute('masonry', new THREE.Uint8BufferAttribute(acc.masonry,1));
      if (acc.masonry.includes(1)) stoneMats.add(mats.get(acc.key));
    }
    const m = new THREE.Mesh(g, mats.get(acc.key)); m.frustumCulled = false; m.matrixAutoUpdate = false;
    m.userData = { ranges:acc.ranges, zFront: -(acc.bi + 1) * band, zBack: -acc.bi * band }; // world z range of the band (front = more negative)
    gfx.scene.add(m); meshes.push(m); tris += acc.idx.length / 3;
  }
  const env = {
    stoneReady:prepareStone(stoneMats),
    spec, meshes, colliders, stats: { props: nProps, missing: nMissing, meshes: meshes.length, tris, colliders: colliders.length },
    hide: { shrouds, blocks: new Set(spec.hide.blocks || []), scatters: new Set(spec.hide.scatters || []) },
    // show only the bands the camera can see (the camera looks toward -z; fog ends ~41 m)
    update(px, pz) {
      contact(pz);
      const f = spec.showFront || 74, b = spec.showBack || 24;
      // if the camera has turned away from -Z, keep every band within the larger reach (never hide a band now in view)
      const turned = -gfx.camera.matrixWorld.elements[10] > -0.99999 * (Math.hypot(-gfx.camera.matrixWorld.elements[8], -gfx.camera.matrixWorld.elements[10]) || 1);
      const ff = turned ? Math.max(f, b) : f, bb = turned ? Math.max(f, b) : b;
      for (const m of meshes) {
        const u=m.userData;
        if (!u.ranges) { m.visible=u.zBack>=pz-ff && u.zFront<=pz+bb; continue; }
        let start=-1, end=0;
        for(const row of u.ranges){
          if(row.z<pz-33)continue;
          if(row.z>pz+33)break;
          if(start<0)start=row.start;
          end=row.end;
        }
        m.visible=start>=0;
        if(m.visible)m.geometry.setDrawRange(start,end-start);
      }
    }
  };
  grow(gfx, level, spec.props);
  env.update(0, 3);
  return env;
}
