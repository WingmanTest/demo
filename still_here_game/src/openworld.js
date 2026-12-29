import {caveAt, confine, walkInside, additions} from './caveRoutes.js?v=32';
import { mouth, sites, trackGap } from './westmarch.js?v=31';
import { WesternReach } from './westernReach.js?v=32';
import {SHRINE_DEFS} from 'sh/ow_shrines';
import {CACHE_SPOTS} from 'sh/ow_roamers_caches';
import {arenaClearing} from './woods11.js?v=2';
import {traces} from './traces.js?v=2moor';
import {Parish} from './parish11.js?v=16';
import {ambientCycle, poseWildlife, groundAnimal} from './wildlife16.js?v=1';
import {scatterX, settle, fit} from './path105.js?v=3';
import {clone as cloneSkinned} from 'three/addons/utils/SkeletonUtils.js';
import {Sight} from './sight11.js?v=5pines';
import {surfaceData,terrainPaint,drawSedge} from './land10.js?v=10grass';
import { Vessmoor } from './vessmoor.js?v=31';
// Still Here Open World runtime: chunked streaming terrain, real elevation + climbable stairs/rocks,
// mountain pass corridors with towering walls, POIs, ruins, trees, animated animals, and open travel across Z1-Z12.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { getWorldKTX2Loader, hasWorldKTX2, dedupeGltfTextures } from 'sh/world_tex';
import { clamp, lerp } from 'sh/util';
import { WORLD_BOUNDS, ZONES, SEALED_PASSES, zoneAt, zoneById, insideWorld, sealedAt } from 'sh/openworld_data';

import { triangleGround, seat, walkingSurface, addCore, outcropSurface } from './grounding.js?v=26';

// Reserve the same small footprint on every client, even while a stash is inactive.
const fieldSites=[...SHRINE_DEFS,...CACHE_SPOTS];
const CHUNK_SIZE = 80;
const CHUNK_SEGS = 40; // 80m / 40 = 2m terrain triangles (was 5m), matching the prologue ground step so the bent horizon stays round
const VIEW_RADIUS = 2; // 5x5 chunks (~400m x 400m streamed around the player)
const ASSET_BASE = './assets/open_world/models/latest/';
const ASSET_BASE_KTX2 = './assets/open_world/models/latest_ktx2/';
const animalNames = {"horse": "Orlain Cob", "cow": "Bellorn Red", "hound": "Crook Hound", "deer": "Dessel Deer", "stag": "Crown Stag", "wolf": "Uthral Wolf"};
const ANIMAL_BASE = './assets/open_world/animals/';

// Bark collars on the three standing GLBs have different local centres.
// Hide the foot below grade, keeping the bend further up and all leaf UVs.
const collars = {
  tree_black_pine_lod0: [-0.196, 0.474, 0.215],
  tree_twisted_moor_lod0: [-0.028, -0.025, 0.31],
  tree_dead_gnarled_lod0: [-0.495, -0.254, 0.284],
};
const trimmed = new WeakMap();
function trimBase(inst, name, x, y, z, yaw, scale) {
  const collar = collars[name];
  if (!collar) return y;
  const c = Math.cos(yaw), s = Math.sin(yaw);
  let contact = -Infinity;
  const [cx, cz, r] = collar;
  inst.traverse((m) => {
    if (!m.isMesh) return;
    const original = m.geometry;
    if (!original.boundingBox) original.computeBoundingBox();
    if (original.boundingBox.min.y > 0.85) return;
    if (!trimmed.has(original)) {
      const g = original.clone(),
        pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const y = pos.getY(i);
        if (y >= 0.86) continue;
        const dx = pos.getX(i) - cx,
          dz = pos.getZ(i) - cz;
        const join = THREE.MathUtils.smoothstep(y, 0.45, 0.86);
        const k = THREE.MathUtils.lerp(
          Math.min(1, (r + 0.025 * (1 - join)) / Math.max(0.001, Math.hypot(dx, dz))),
          1,
          join,
        );
        pos.setXYZ(i, cx + k * dx, y - 0.46 * (1 - THREE.MathUtils.smoothstep(y, 0, 0.55)), cz + k * dz);
      }
      g.computeVertexNormals();
      g.computeBoundingBox();
      g.computeBoundingSphere();
      // Keep four actual points on the lower ring. Asset origins can lie
      // on the other side of a sharp change in elevation from the trunk.
      const foot = [];
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) > g.boundingBox.min.y + 0.14) continue;
        const v = new THREE.Vector3().fromBufferAttribute(pos, i);
        if (!foot[0] || v.x < foot[0].x) foot[0] = v;
        if (!foot[1] || v.x > foot[1].x) foot[1] = v;
        if (!foot[2] || v.z < foot[2].z) foot[2] = v;
        if (!foot[3] || v.z > foot[3].z) foot[3] = v;
      }
      trimmed.set(original, { g, foot });
    }
    const { g, foot } = trimmed.get(original);
    m.geometry = g;
    for (const v of foot) {
      const u = x + scale * (c * v.x + s * v.z);
      const w = z + scale * (c * v.z - s * v.x);
      contact = Math.max(contact, groundY(u, w) - scale * v.y);
    }
  });
  return Number.isFinite(contact) ? Math.min(y, contact - 0.08) : y;
}

function hash2(x, z) {
  let n = Math.sin(x * 127.1 + z * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}
function smoothNoise(x, z) {
  const ix = Math.floor(x), iz = Math.floor(z);
  const fx = x - ix, fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx), uz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uz);
}
function fbm(x, z) {
  return smoothNoise(x, z) * 0.58 + smoothNoise(x * 2.13 + 17.3, z * 2.13 - 9.1) * 0.28 + smoothNoise(x * 4.41 - 5.2, z * 4.41 + 21.7) * 0.14;
}

// Compute blended biome elevation + mountain pass canyon shaping
export function baseTerrainY(x, z) {
  let wSum = 0, elev = 0, amp = 0;
  for (const Z of ZONES) {
    const dx = Math.max(0, Math.abs(x - Z.cx) - Z.hw * 0.72);
    const dz = Math.max(0, Math.abs(z - Z.cz) - Z.hd * 0.72);
    const d = Math.hypot(dx, dz);
    const w = 1 / (1 + (d / 260) * (d / 260));
    wSum += w;
    elev += Z.baseElev * w;
    amp += Z.hillAmp * w;
  }
  const base = elev / wSum;
  const hill = (fbm(x * 0.0085, z * 0.0085) - 0.5) * 2.0 * (amp / wSum);
  let y = base + hill;

  // Narrow mountain passes: carve a walkable floor flanked by steep towering canyon walls
  for (const Z of ZONES) {
    const p = Z.passCorridor;
    if (!p) continue;
    const zMin = Math.min(p.zStart, p.zEnd), zMax = Math.max(p.zStart, p.zEnd);
    if (z >= zMin - 60 && z <= zMax + 60) {
      const endFade = clamp(Math.min((z - (zMin - 60)) / 60, ((zMax + 60) - z) / 60), 0, 1);
      const ax = Math.abs(x - p.x);
      if (ax < p.halfWidth) {
        // Flatter walkable road floor through the pass with gentle grade
        const roadFrac = 1 - ax / p.halfWidth;
        const passGrade = base + ((zMax - z) / Math.max(1, zMax - zMin)) * 6.0;
        y = lerp(y, passGrade, roadFrac * 0.78 * endFade);
      } else if (ax < p.halfWidth + 70) {
        // Huge rising mountain walls on either side
        const wallU = clamp((ax - p.halfWidth) / 36, 0, 1);
        const wallRise = (wallU * wallU * 26 + fbm(x * 0.05, z * 0.05) * 7) * endFade;
        y += wallRise;
      }
    }
  }
  return y;
}

const groundY = triangleGround(baseTerrainY, CHUNK_SIZE / CHUNK_SEGS);
const owns = (centre, value) => Math.round(value / CHUNK_SIZE) === centre / CHUNK_SIZE;

// Level adapter implementing the exact same contract as src/level.js
export class OpenWorldLevel {
  constructor() {
    this.isOpenWorld = true;
    this.bounds = WORLD_BOUNDS;
    this.gate = { z: -99999, open: true };
    this.colliders = [];
    this.climbables = []; // per-instance GLB walking surfaces
    this._r = { x: 0, z: 0 };
    this.sealedHit = null;
    this.data = { blocks: [], triggers: [], encounters: [] };
  }

  zoneAt(x, z) { return zoneAt(x, z); }

  addClimbable(c) {
    this.climbables.push(c);
    return c;
  }

  removeClimbablesByChunk(key) {
    this.climbables = this.climbables.filter((c) => c.chunkKey !== key);
  }

  addCollider(c) {
    this.colliders.push(c);
    return c;
  }

  removeCollidersByChunk(key) {
    this.colliders = this.colliders.filter((c) => c.chunkKey !== key);
  }

  terrainY(x, z) {
    if (caveAt(x,z)) return 0;
    let y = groundY(x, z);
    for (const surface of this.climbables) {
      const dx = x - surface.x, dz = z - surface.z;
      if (Math.abs(dx) > surface.ext || Math.abs(dz) > surface.ext) continue;
      y = Math.max(y, surface.height(dx, dz));
    }
    return y;
  }

  walkable(x, z) {
    const c=caveAt(x,z);
    if(c)return walkInside(c,x,z);
    if (!insideWorld(x,z,this.bounds)) return false;
    const barrier=sealedAt(x,z);
    if (barrier) { this.sealedHit=barrier; return false; }
    return true;
  }

  resolve(x, z, r) {
    const cave=caveAt(x,z);
    if(cave)return confine(cave,x,z,r);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.colliders.length; i++) {
        const c = this.colliders[i];
        const dx = x - c.x, dz = z - c.z;
        if (Math.abs(dx) > c.ext + r || Math.abs(dz) > c.ext + r) continue;
        const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        const cx = clamp(lx, -c.hx, c.hx), cz = clamp(lz, -c.hz, c.hz);
        const ox = lx - cx, oz = lz - cz;
        const d2 = ox * ox + oz * oz;
        if (d2 >= r * r) continue;
        let px, pz;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); px = ox / d * (r - d); pz = oz / d * (r - d); }
        else {
          const ex = c.hx - Math.abs(lx), ez = c.hz - Math.abs(lz);
          if (ex < ez) { px = (lx >= 0 ? 1 : -1) * (ex + r); pz = 0; } else { px = 0; pz = (lz >= 0 ? 1 : -1) * (ez + r); }
        }
        x += px * c.c + pz * c.s;
        z += -px * c.s + pz * c.c;
      }
    }
    this._r.x = x; this._r.z = z;
    return this._r;
  }

  moveCircle(ent, dx, dz, r, ignoreWalkable) {
    // Test fast rolls and long frames at walking resolution too.
    const steps = Math.ceil(Math.hypot(dx, dz) / 0.15);
    if (steps > 1 && !ignoreWalkable) {
      for (let i = 0; i < steps; i++) this._moveStep(ent, dx / steps, dz / steps, r, false);
    } else this._moveStep(ent, dx, dz, r, ignoreWalkable);
  }

  _moveStep(ent, dx, dz, r, ignoreWalkable) {
    // Player motion is horizontal. Do not teleport up the back of a
    // staircase or drop through an exposed landing. Preserve axis sliding.
    const start = this.terrainY(ent.x, ent.z);
    const ok = (x, z) => {
      if (ignoreWalkable) return true;
      if (!this.walkable(x, z)) return false;
      const end = this.terrainY(x,z);
      return Math.abs(end - start) <= 0.44;
    };
    let q = this.resolve(ent.x + dx, ent.z + dz, r);
    if (ok(q.x, q.z)) { ent.x = q.x; ent.z = q.z; return; }
    q = this.resolve(ent.x + dx, ent.z, r);
    if (ok(q.x, q.z)) { ent.x = q.x; ent.z = q.z; return; }
    q = this.resolve(ent.x, ent.z + dz, r);
    if (ok(q.x, q.z)) { ent.x = q.x; ent.z = q.z; }
  }

  block() { return null; }
  trigger() { return null; }
  encounter() { return null; }
}

// Helper: apply world-bend shader to every Mesh material in a loaded GLB so it curves with the horizon
function applyBendToScene(gfx, root) {
  root.traverse((obj) => {
    if (!obj.isMesh) return;
    obj.frustumCulled = false;
    const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const next = mats.map((m) => {
      if (!m) return m;
      if (m.userData && m.userData._shBent) return m;
      const cm = m.clone();
      cm.userData = Object.assign({}, cm.userData, { _shBent: true });
      gfx.bend(cm, false);
      return cm;
    });
    obj.material = Array.isArray(obj.material) ? next : next[0];
  });
}

export class OpenWorldBuilder {
  constructor(gfx, level, dayNight) {
    this.gfx = gfx;
    this.level = level;
    this.dayNight = dayNight;
    this.root = new THREE.Group();
    this.root.name = 'open_world_root';
    gfx.scene.add(this.root);
    if (new URLSearchParams(location.search).get('visibility') !== '0') {
      this.sight = new Sight(gfx, this.root, groundY, CHUNK_SIZE / CHUNK_SEGS);
    }

    this.loader = new GLTFLoader();
    const ktx2 = getWorldKTX2Loader(gfx.renderer);
    if (ktx2) this.loader.setKTX2Loader(ktx2);
    this.animalCache = new Map();
    this.pending = new Set();
    this.modelCache = new Map(); // name -> Promise<THREE.Group|null>
    this.chunks = new Map();     // "cx,cz" -> { group, cx, cz, animals: [] }
    this.animals = [];           // active animated animal entities
    this.lastChunkKey = '';
    this.currentZone = null;

    // Shared terrain material with vertex colors + world bend
    this.terrainMat = gfx.bend(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.96}),false);
    if (new URLSearchParams(location.search).get('z1art') !== '0') {
      this.moor = new Vessmoor(gfx, groundY, CHUNK_SIZE);
    }
    this.paintReady=terrainPaint(this.terrainMat, this.moor?.uniforms, gfx.hearth).then(ok=>{
      if(ok) this.sedge=drawSedge(gfx,groundY);
      return ok;
    });
    // Build static post-60 sealed pass barriers
    this.parish = new Parish(this,groundY,CHUNK_SIZE);
    if(this.moor && gfx.hearth && new URLSearchParams(location.search).get('woodland')!=='0') this.traces=traces(this,groundY,CHUNK_SIZE);
    this.west=new WesternReach(gfx,level,this.root,groundY);
    this._placeSealedPasses();
  }

  loadModel(name) {
    if (this.modelCache.has(name)) return this.modelCache.get(name);
    const srcUrl = ASSET_BASE + name + '.glb';
    const p = (async () => {
      let gltf = null;
      if (hasWorldKTX2()) {
        try {
          gltf = await this.loader.loadAsync(ASSET_BASE_KTX2 + name + '.glb');
          dedupeGltfTextures(gltf.scene);
        } catch (e) {
          console.warn('[openworld] KTX2 model failed, falling back:', name, e);
        }
      }
      if (!gltf) gltf = await this.loader.loadAsync(srcUrl);
      applyBendToScene(this.gfx, gltf.scene);
      return gltf.scene;
    })().catch((err) => {
      console.warn('[openworld] model failed:', name, err);
      return null;
    });
    this.modelCache.set(name, p);
    return p;
  }

  async _placeModelInto(group, name, x, y, z, rotY = 0, scale = 1, chunkKey = null, opts = {}) {
    const tpl = await this.loadModel(name);
    if (!tpl || !group.parent) return null;
    if (opts.scatter) {
      const px = scatterX(tpl, name, x, z, scale, CHUNK_SIZE);
      if (px === null || (name.startsWith('tree_') && arenaClearing(px,z))) return null;
      if (/^(rock_boulder_|ph_mossy_boulder_cluster|tree_)/.test(name) &&
          fieldSites.some(s=>(s.x-px)**2+(s.z-z)**2<36)) return null;
      if(trackGap(px,z)<3 || additions.some(({portal:p})=>(px-p.x)**2+(z-p.z)**2<256))return null;
      if(px < -1150 && z>1200 && sites.some(s=>(px-s.x)**2+(z-s.z)**2<(s===mouth?225:100))) return null;
      y += groundY(px, z) - groundY(x, z);
      x = px;
    }
    const inst = tpl.clone(true);
    if (!opts.seat && /^(poi_corrick_lantern_post|ph_mossy_boulder_cluster|rock_boulder_|cliff_outcrop_|ph_dead_tree_trunk|ph_coastal_cliff|ph_stratified_cliff|glacier_ice_spire|sea_stack_)/.test(name)) {
      y = settle(tpl, inst, name, groundY, x, z, rotY, scale, y);
    }
    // Fit and scatter keep measuring the original asset, including its
    // authored origin. Share the trimmed render surface across instances.
    if (name.startsWith('tree_')) y = trimBase(inst, name, x, y, z, rotY, scale);
    inst.name = name;
    if (opts.seat && /^(pass_wall_|ph_rock_face_cliff|ph_coastal_cliff|ph_stratified_cliff)/.test(name)) addCore(tpl, inst, this.gfx, name);
    if (opts.climbable && name.startsWith('climbable_')) addCore(tpl,inst,this.gfx,name);
    if (opts.seat) y = seat(tpl, groundY, x, z, rotY, scale, opts.secondary ? undefined : y);
    if (opts.climbable) {
      const surface = walkingSurface(tpl, name, groundY, x, z, rotY, scale, chunkKey);
      this.level.addClimbable(surface);
      y = surface.baseY;
    }
    inst.position.set(x, y, z);
    inst.rotation.y = rotY;
    inst.scale.setScalar(scale);
    group.add(inst);

    if (opts.secondary && name.startsWith('ph_')) {
      this.level.addClimbable(outcropSurface(tpl,inst,chunkKey,groundY));
    }
    if (!opts.climbable && opts.collideRadius) {
      // Preserve the existing barriers and authored collision on large ruins.
      if (!/^(sealed_pass_|pass_wall_|ruin_cathedral|ruin_aqueduct|vaelmyr_marble|ostrand_|poi_speaking)/.test(name)) {
        fit(this.level, tpl, name, chunkKey, x, z, rotY, scale);
      } else {
        const r = opts.collideRadius * scale;
        this.level.addCollider({chunkKey, x, z, hx: r, hz: r, c: 1, s: 0, ext: r * 1.5 + 1});
      }
    }
    this.sight?.track(inst, chunkKey);
    return inst;
  }

  _placeSealedPasses() {
    for (const sp of SEALED_PASSES) {
      const y = baseTerrainY(sp.x, sp.z);
      this._placeModelInto(this.root, 'sealed_pass_barrier', sp.x, y, sp.z, sp.rot, 1.35, '__sealed__', { collideRadius: 6 });
    }
  }

  _buildTerrainMesh(cx, cz) {
    const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
    const geo = new THREE.PlaneGeometry(CHUNK_SIZE, CHUNK_SIZE, CHUNK_SEGS, CHUNK_SEGS);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    const cols = new Float32Array(pos.count * 3);
    const cMain = new THREE.Color(), cAcc = new THREE.Color(), cMix = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = x0 + pos.getX(i);
      const wz = z0 + pos.getZ(i);
      const wy = baseTerrainY(wx, wz);
      pos.setY(i, wy);

      const Z = zoneAt(wx, wz);
      cMain.setHex(Z.groundCol);
      cAcc.setHex(Z.accentCol);
      const n = fbm(wx * 0.04, wz * 0.04);
      cMix.copy(cMain).lerp(cAcc, clamp(n, 0, 1));
      // Subtle road brightening inside mountain pass corridors
      if (Z.passCorridor) {
        const ax = Math.abs(wx - Z.passCorridor.x);
        if (ax < Z.passCorridor.halfWidth * 0.75) cMix.lerp(cAcc, 0.45);
      }
      cols[i * 3] = cMix.r; cols[i * 3 + 1] = cMix.g; cols[i * 3 + 2] = cMix.b;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    surfaceData(geo,x0,z0);
    const mesh = new THREE.Mesh(geo, this.terrainMat);
    mesh.position.set(x0, 0, z0);
    mesh.frustumCulled = false;
    return mesh;
  }

  _releaseAnimal(a) {
    a.mixer.stopAllAction();
    a.mixer.uncacheRoot(a.root);
    a.root.traverse(o => o.skeleton?.dispose());
    a.root.removeFromParent();
    a.slot.removeFromParent();
    this.animals.splice(this.animals.indexOf(a), 1);
  }

  _fillWildlife(px, pz) {
    // Reserve slots before starting any async loads. Give nearby chunks
    // priority when a new strip of the map enters the streaming window.
    const dist = ch => (ch.spawn.x - px) ** 2 + (ch.spawn.z - pz) ** 2;
    const eligible = [...this.chunks.values()].filter(ch => ch.spawn);
    eligible.sort((a,b) => dist(a) - dist(b));
    for (const ch of eligible.slice(14)) {
      this.pending.delete(ch);
      for (const a of ch.animals) this._releaseAnimal(a);
      ch.animals.length = 0;
    }
    for (const ch of eligible.slice(0,14)) {
      if (!ch.animals.length && !this.pending.has(ch)) {
        const {species,x,z} = ch.spawn;
        this._spawnAnimal(ch, species, x, z);
      }
    }
  }

  _spawnAnimal(chunk, species, x, z) {
    this.pending.add(chunk);
    if (!this.animalCache.has(species)) {
      // Passive copies use vertex colors and retain the full rig and ambient clips.
      const file = 'animal_' + species + '.glb';
      const original = () => this.loader.loadAsync(ANIMAL_BASE + file);
      const load = /^(horse|cow|deer|hound)$/.test(species)
        ? this.loader.loadAsync('./assets/open_world/passive/' + file).catch(original)
        : original();
      this.animalCache.set(species, load.then(gltf => {
        applyBendToScene(this.gfx, gltf.scene);
        return gltf;
      }).catch(err => {
        this.animalCache.delete(species);
        console.warn('[openworld] animal failed:', species, err);
        return null;
      }));
    }
    this.animalCache.get(species).then(gltf => {
      if (!this.pending.delete(chunk) || !gltf || !chunk.group.parent) return;
      const root = cloneSkinned(gltf.scene);
      const y = this.level.terrainY(x, z);
      root.position.set(x, y, z);
      const scaleMap = { horse: 1.05, cow: 1.0, stag: 1.08, deer: 0.95, wolf: 0.95, hound: 0.9 };
      root.scale.setScalar(scaleMap[species] || 1.0);
      // Keep a stable chunk child count for scenery caches while a
      // hidden animal is outside the scene's matrix traversal.
      const slot = new THREE.Group();
      chunk.group.add(slot);
      slot.add(root);

      const mixer = new THREE.AnimationMixer(root);
      const clips = gltf.animations || [];
      const ent = {
        species, slot, root, mixer, ...ambientCycle(mixer, clips, species, hash2(x, z)),
        x, z, homeX: x, homeZ: z,
        yaw: hash2(x, z) * Math.PI * 2,
        speed: ({ wolf: 1.25, horse: 1.44, cow: .86, hound: 1.13, stag: 1.19, deer: 1.08 })[species],
        state: 'walk', timer: 3 + hash2(z, x) * 5,
        chunkKey: chunk.key
      };
      ent.heading = ent.yaw;
      groundAnimal(ent, this.level);
      ent.name = animalNames[species] || species;
      root.userData.displayName = ent.name;
      chunk.animals.push(ent);
      this.animals.push(ent);
    }).catch((err) => console.warn('[openworld] animal failed:', species, err));
  }

  _populateChunk(cx, cz) {
    const key = cx + ',' + cz;
    const group = new THREE.Group();
    group.name = 'chunk_' + key;
    this.root.add(group);
    const chunk = { key, cx, cz, group, animals: [] };
    this.chunks.set(key, chunk);

    const x0 = cx * CHUNK_SIZE, z0 = cz * CHUNK_SIZE;
    group.add(this._buildTerrainMesh(cx, cz));

    const Z = zoneAt(x0, z0);

    this.parish.populate(chunk, Z);
    this.traces?.(chunk,Z);
    // 1. Place any zone POIs that fall inside this chunk
    for (const poi of Z.pois) {
      if (owns(x0, poi.x) && owns(z0, poi.z)) {
        if (poi.model === 'poi_corrick_lantern_post') {
          this.parish.lamp(chunk,poi.x,poi.z);
          continue;
        }
        const y = groundY(poi.x, poi.z);
        const isClimb = !!poi.climbable || /^(stairs_|causeway_|climbable_)/.test(poi.model);
        this._placeModelInto(group, poi.model, poi.x, y, poi.z, 0, poi.scale || 1, key, {
          climbable: isClimb,
          collideRadius: isClimb ? 0 : 2.2
        });
      }
    }

    // 2. Mountain pass towering walls on BOTH sides of the narrow pass road (Z4, Z7, Z11)
    if (Z.passCorridor) {
      const p = Z.passCorridor;
      const zMin = Math.min(p.zStart, p.zEnd), zMax = Math.max(p.zStart, p.zEnd);
      if (owns(x0, p.x) && z0 + CHUNK_SIZE * 0.5 >= zMin && z0 - CHUNK_SIZE * 0.5 <= zMax) {
        for (let dz = -CHUNK_SIZE * 0.35; dz <= CHUNK_SIZE * 0.35; dz += 26) {
          const wz = z0 + dz;
          if (wz < zMin || wz > zMax) continue;
          // Left and right huge walls framing the narrow mountain pass
          const lx = p.x - (p.halfWidth + 5.5);
          const rx = p.x + (p.halfWidth + 5.5);
          this._placeModelInto(group, p.wallModel, lx, baseTerrainY(lx, wz) - 1.5, wz, Math.PI * 0.5, 1.15, key, { seat: true, collideRadius: 5.5 });
          this._placeModelInto(group, p.wallModel, rx, baseTerrainY(rx, wz) - 1.5, wz, -Math.PI * 0.5, 1.15, key, { seat: true, collideRadius: 5.5 });
          // Secondary upper cliff crags behind the walls for dramatic canyon depth
          if (p.altWall) {
            this._placeModelInto(group, p.altWall, lx - 11, groundY(lx-11, wz+6), wz + 6, Math.PI * 0.4, 1.4, key, { seat: true, secondary:true, collideRadius:p.altWall==='glacier_ice_spire'?1.0:0 });
            this._placeModelInto(group, p.altWall, rx + 11, groundY(rx+11,wz-6), wz - 6, -Math.PI * 0.4, 1.4, key, { seat: true, secondary:true, collideRadius:p.altWall==='glacier_ice_spire'?1.0:0 });
          }
        }
      }
    }

    // 3. Deterministic biome props: trees, rocks, ruins, and climbable elevation ledges
    const seed = cx * 73856093 ^ cz * 19349663;
    const rnd = (i) => hash2(cx * 31 + i * 17.3, cz * 47 - i * 11.7 + (seed & 255) * 0.01);

    // Trees (4-7 per chunk, kept clear of narrow pass road center)
    const treeCount = 4 + Math.floor(rnd(1) * 4);
    for (let i = 0; i < treeCount; i++) {
      const wx = x0 + (rnd(10 + i * 3) - 0.5) * (CHUNK_SIZE - 8);
      const wz = z0 + (rnd(11 + i * 3) - 0.5) * (CHUNK_SIZE - 8);
      if (Z.passCorridor && Math.abs(wx - Z.passCorridor.x) < Z.passCorridor.halfWidth + 4) continue;
      const tName = Z.trees[Math.floor(rnd(12 + i * 3) * Z.trees.length)];
      if (!tName) continue;
      const sc = 0.85 + rnd(13 + i * 3) * 0.5;
      this._placeModelInto(group, tName, wx, groundY(wx, wz) - 0.15, wz, rnd(14 + i * 3) * Math.PI * 2, sc, key, { scatter: true, collideRadius: 0.7 });
    }

    // Rocks / cliffs (2-4 per chunk)
    const rockCount = 2 + Math.floor(rnd(2) * 3);
    for (let i = 0; i < rockCount; i++) {
      const wx = x0 + (rnd(40 + i * 3) - 0.5) * (CHUNK_SIZE - 10);
      const wz = z0 + (rnd(41 + i * 3) - 0.5) * (CHUNK_SIZE - 10);
      if (Z.passCorridor && Math.abs(wx - Z.passCorridor.x) < Z.passCorridor.halfWidth + 2) continue;
      const rName = Z.rocks[Math.floor(rnd(42 + i * 3) * Z.rocks.length)];
      if (!rName) continue;
      const sc = 0.85 + rnd(43 + i * 3) * 0.55;
      const isClimb = rName.includes('climbable');
      this._placeModelInto(group, rName, wx, groundY(wx, wz) - 0.1, wz, rnd(44 + i * 3) * Math.PI * 2, sc, key, {
        scatter: true, climbable: isClimb,
        seat: !isClimb && !!Z.passCorridor, collideRadius: isClimb ? 0 : 1.5
      });
    }

    // Occasional ruins or climbable stairs/rocks (1 per ~2 chunks)
    if (rnd(3) > 0.42 && Z.ruins.length > 0) {
      const wx = x0 + (rnd(70) - 0.5) * (CHUNK_SIZE - 16);
      const wz = z0 + (rnd(71) - 0.5) * (CHUNK_SIZE - 16);
      if (!Z.passCorridor || Math.abs(wx - Z.passCorridor.x) > Z.passCorridor.halfWidth + 6) {
        const mName = Z.ruins[Math.floor(rnd(72) * Z.ruins.length)];
        const isStair = mName.includes('stairs') || mName.includes('causeway');
        const isClimbRock = mName.includes('climbable');
        // Lamps belong to named roads, never to the random ruin scatter.
        if (mName !== 'poi_corrick_lantern_post') this._placeModelInto(group, mName, wx, groundY(wx, wz), wz, rnd(73) * Math.PI * 2, 1.0, key, {
          scatter: true, climbable: isStair || isClimbRock,
          collideRadius: (isStair || isClimbRock) ? 0 : 2.0
        });
      }
    }

    // 4. Animated wildlife (1 animal per ~2 chunks, capped globally so iPhone stays fast)
    if (Z.animals && Z.animals.length > 0 && rnd(4) > 0.48) {
      const wx = x0 + (rnd(80) - 0.5) * (CHUNK_SIZE - 16);
      const wz = z0 + (rnd(81) - 0.5) * (CHUNK_SIZE - 16);
      const sp = Z.animals[Math.floor(rnd(82) * Z.animals.length)];
      chunk.spawn = {species: sp, x: wx, z: wz};
    }
  }

  _unloadChunk(key) {
    const ch = this.chunks.get(key);
    if (!ch) return;
    this.sight?.forget(key);
    this.root.remove(ch.group);
    // Geometry and materials belong to the templates, rigs to the chunks.
    ch.group.children[0].geometry.dispose();
    this.pending.delete(ch);
    for (const a of ch.animals) this._releaseAnimal(a);
    this.level.removeCollidersByChunk(key);
    this.level.removeClimbablesByChunk(key);
    this.chunks.delete(key);
  }

  update(dt, px, pz) {
    if (this.west.present(px,pz,dt,this.moor)) return this.west.zone;
    const cx = Math.round(px / CHUNK_SIZE);
    const cz = Math.round(pz / CHUNK_SIZE);
    const cKey = cx + ',' + cz;

    if (cKey !== this.lastChunkKey) {
      this.lastChunkKey = cKey;
      const keep = new Set();
      for (let dx = -VIEW_RADIUS; dx <= VIEW_RADIUS; dx++) {
        for (let dz = -VIEW_RADIUS; dz <= VIEW_RADIUS; dz++) {
          const k = (cx + dx) + ',' + (cz + dz);
          keep.add(k);
          if (!this.chunks.has(k)) this._populateChunk(cx + dx, cz + dz);
        }
      }
      for (const k of Array.from(this.chunks.keys())) {
        if (!keep.has(k)) this._unloadChunk(k);
      }
      this._fillWildlife(px, pz);
    }

    // Track zone changes for atmosphere + UI
    const zNow = zoneAt(px, pz);
    if (zNow !== this.currentZone) {
      this.currentZone = zNow;
      if (this.dayNight) this.dayNight.setZoneAtmosphere(zNow.fogTint, zNow.fogBoost);
    }

    // Update animated animals (gentle wandering + terrain height following)
    for (let i = 0; i < this.animals.length; i++) {
      const a = this.animals[i];
      a.timer -= dt;
      if (a.timer <= 0) {
        a.state = a.state === 'walk' ? 'idle' : 'walk';
        a.timer = a.state === 'walk' ? 4 + Math.random() * 5 : 2.5 + Math.random() * 3.5;
        // Turn gently toward home if strayed far
        const dHome = Math.hypot(a.x - a.homeX, a.z - a.homeZ);
        if (dHome > 24) a.heading = Math.atan2(a.homeX - a.x, a.homeZ - a.z) + (Math.random() - 0.5) * 0.6;
        else a.heading += (Math.random() - 0.5) * 1.8;
      }
      poseWildlife(a, dt);
      groundAnimal(a,this.level);
    }

    this.sight?.update(this.chunks, this.animals);
    for (const a of this.animals) {
      if (a.root.visible && !a.root.parent) {
        // The mixer and motion clocks kept running while out of view.
        a.slot.add(a.root);
        if (a.elapsed) { a.mixer.update(a.elapsed); a.elapsed = 0; }
        groundAnimal(a, this.level);
      } else if (!a.root.visible && a.root.parent) a.root.removeFromParent();
    }
    this.parish.update(dt);
    this.moor?.update(dt, px, pz, zNow, this.chunks, this.dayNight, this.sight);
    this.sedge?.(dt,px,pz,this.moor?.horizon,this.sight);
    return zNow;
  }

  getSpawn(zoneId) {
    const Z = zoneById(zoneId || 'Z1');
    return { x: Z.spawn[0], z: Z.spawn[1], zone: Z };
  }
}
