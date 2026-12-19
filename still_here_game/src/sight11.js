// Visibility for the rolling ground. Only paint is gated. Collision,
// climb surfaces and animal motion use the original streamed objects.
import * as T from 'three';

const eligible =
  /^(parish_|tree_|ph_dead_tree|ph_mossy_boulder|rock_boulder|glacier_ice_spire|cliff_outcrop|sea_stack|ruin_wall)/;

// Reuse the model's original buffers. Collapse short connected edges only,
// preserving UV splits, discontinuities in the normals and thin leaf cards.
// Both index sets are shared by all copies. Keep full detail if the savings
// would be tiny. No decimation on walking surfaces or landmark buildings.
function lighter(src, spacing) {
  const pos = src.attributes.position,
    index = src.index;
  if (
    !index ||
    index.count < 750 ||
    src.groups.length ||
    src.drawRange.start ||
    Number.isFinite(src.drawRange.count)
  )
    return src;
  const norm = src.attributes.normal,
    uv = src.attributes.uv;
  const ids = new Uint32Array(pos.count),
    cells = new Int32Array(pos.count);
  for (let i = 0; i < ids.length; i++) {
    ids[i] = i;
    cells[i] =
      (Math.floor(pos.getX(i) / spacing) * 73856093) ^
      (Math.floor(pos.getY(i) / spacing) * 19349663) ^
      (Math.floor(pos.getZ(i) / spacing) * 83492791);
  }
  const join = (a, b) => {
    if (cells[a] !== cells[b]) return;
    a = ids[a];
    b = ids[b];
    if (a === b || ids[a] !== a || ids[b] !== b) return;
    if (norm && norm.getX(a) * norm.getX(b) + norm.getY(a) * norm.getY(b) + norm.getZ(a) * norm.getZ(b) < 0.86)
      return;
    if (uv && Math.abs(uv.getX(a) - uv.getX(b)) + Math.abs(uv.getY(a) - uv.getY(b)) > 0.075) return;
    if (Math.hypot(pos.getX(a) - pos.getX(b), pos.getY(a) - pos.getY(b), pos.getZ(a) - pos.getZ(b)) < spacing)
      ids[b] = a;
  };
  const data = index.array,
    out = [];
  for (let i = 0; i < data.length; i += 3) {
    join(data[i], data[i + 1]);
    join(data[i + 1], data[i + 2]);
    join(data[i + 2], data[i]);
  }
  for (let i = 0; i < data.length; i += 3) {
    const a = ids[data[i]],
      b = ids[data[i + 1]],
      c = ids[data[i + 2]];
    if (a !== b && a !== c && b !== c) out.push(a, b, c);
  }
  if (!out.length || out.length > index.count * 0.96) return src;
  const geo = new T.BufferGeometry();
  for (const [name, a] of Object.entries(src.attributes)) geo.setAttribute(name, a);
  geo.setIndex(out);
  geo.boundingSphere = src.boundingSphere;
  geo.boundingBox = src.boundingBox;
  return geo;
}

class Batch {
  constructor(parent, geometry, material) {
    this.parent = parent;
    this.geometry = geometry;
    this.material = material;
    this.items = [];
    this.used = 0;
    this.mesh = null;
  }
  add(m) {
    this.items[this.used++] = m;
  }
  flush() {
    const n = this.used;
    if (n && (!this.mesh || n > this.mesh.instanceMatrix.count)) {
      if (this.mesh) {
        this.parent.remove(this.mesh);
        this.mesh.dispose();
      }
      const m = (this.mesh = new T.InstancedMesh(
        this.geometry,
        this.material,
        Math.max(8, T.MathUtils.ceilPowerOfTwo(n)),
      ));
      m.name = 'Visible scenery';
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      this.parent.add(m);
    }
    const m = this.mesh;
    if (m) {
      m.visible = n > 0;
      m.count = n;
      if (n) {
        for (let i = 0; i < n; i++) m.setMatrixAt(i, this.items[i]);
        m.instanceMatrix.clearUpdateRanges();
        m.instanceMatrix.addUpdateRange(0, 16 * n);
        m.instanceMatrix.needsUpdate = true;
      }
    }
    this.items.length = 0;
    this.used = 0;
  }
}

export class Sight {
  constructor(gfx, root, ground, step) {
    this.gfx = gfx;
    this.root = root;
    this.step = step;
    this.ground = ground;
    this.staticObjects = new Map();
    this.batches = new Map();
    this.terrainBounds = new WeakMap();
    this.detail = new WeakMap();
    this.frustum = new T.Frustum();
    this.pv = new T.Matrix4();
    this.box = new T.Box3();
    this.wildlife = new T.Box3();
    this.rows = new Float64Array(16);
    this.enabled = true;
    this.useLOD = true;
    this.useBatch = true;
    this.turned = false; this.fx = 0; this.fz = -1;
  }

  track(root, key) {
    root.updateWorldMatrix(true, true);
    const bounds = new T.Box3().setFromObject(root);
    if (bounds.isEmpty()) return;
    const parts = [];
    let batchable = eligible.test(root.name);
    root.traverse((o) => {
      if (!o.isMesh) return;
      if (
        !o.visible ||
        o.isSkinnedMesh ||
        o.isInstancedMesh ||
        o.morphTargetInfluences ||
        Array.isArray(o.material) ||
        o.material.transparent ||
        o.matrixWorld.determinant() <= 0
      )
        batchable = false;
      parts.push(o);
    });
    this.staticObjects.set(root, { key, bounds, parts: batchable ? parts : null, tier: 0 });
  }
  forget(key) {
    for (const [o, r] of this.staticObjects) if (r.key === key) this.staticObjects.delete(o);
  }

  // Each row is an actual edge of the rendered grid. Store a conservative
  // minimum slope from the camera across a 24 m strip. The bent surface
  // interpolates linearly along that edge, so no peak can hide a valley.
  buildRows() {
    const eye = this.gfx.camera.position,
      step = this.step;
    this.half = step * 6;
    const x0 = Math.floor(eye.x / step) * step - this.half;
    const x1 = Math.ceil(eye.x / step) * step + this.half;
    const z0 = Math.floor(eye.z / step) * step - 4 * step;
    for (let i = 0; i < this.rows.length; i++) {
      const z = z0 - step * i;
      let y = Infinity;
      for (let x = x0; x <= x1; x += step) y = Math.min(y, this.ground(x, z) - this.gfx.bendDrop(x, z));
      this.rows[i] = (y - eye.y - 0.4) / (eye.z - z);
    }
    this.first = eye.z - z0;
  }

  visible(b) {
    const p = this.gfx.BU.uPlayer.value,
      eye = this.gfx.camera.position;
    const x = Math.max(b.min.x - p.x, 0, p.x - b.max.x);
    const z = Math.max(b.min.z - p.y, 0, p.y - b.max.z);
    const dx = Math.max(Math.abs(b.min.x - p.x), Math.abs(b.max.x - p.x));
    const dz = Math.max(Math.abs(b.min.z - p.y), Math.abs(b.max.z - p.y));
    const box = this.box.copy(b);
    // The top takes the smallest possible drop, the bottom the largest.
    box.max.y -= this.gfx.bendDrop(p.x + x, p.y + z);
    box.min.y -= this.gfx.bendDrop(p.x + dx, p.y + dz);
    box.expandByScalar(0.18);
    if (!this.frustum.intersectsBox(box)) return false;
    if (this.turned) return true; // camera yawed away from -Z: the -Z row walk below doesn't apply, keep frustum result
    const near = eye.z - box.max.z;
    if (near <= this.first || box.max.y >= eye.y) return true;
    const reach = Math.max(Math.abs(box.min.x - eye.x), Math.abs(box.max.x - eye.x));
    const slope = (box.max.y - eye.y) / (eye.z - box.min.z);
    for (let i = 0, d = this.first; i < this.rows.length && d < near - 0.5; i++, d += this.step) {
      if (reach * d > this.half * near) break;
      if (slope < this.rows[i]) return false;
    }
    return true;
  }

  // Test the real vertex bounds of 20 m portions. Keep the entire original
  // terrain draw when any portion is needed, preserving shared boundaries.
  terrain(mesh) {
    let blocks = this.terrainBounds.get(mesh);
    if (!blocks) {
      const g = mesh.geometry,
        n = g.parameters.widthSegments,
        a = g.attributes.position;
      blocks = [];
      for (let z = 0; z < n; z += 10)
        for (let x = 0; x < n; x += 10) {
          const b = new T.Box3(),
            v = new T.Vector3();
          for (let j = z; j <= Math.min(n, z + 10); j++)
            for (let i = x; i <= Math.min(n, x + 10); i++) {
              b.expandByPoint(v.fromBufferAttribute(a, (n + 1) * j + i));
            }
          blocks.push(b.translate(mesh.position));
        }
      this.terrainBounds.set(mesh, blocks);
    }
    for (const b of blocks) if (this.visible(b)) return true;
    return false;
  }

  instance(part, tier) {
    const src = tier && part.geometry.userData.distant || part.geometry;
    let levels = this.detail.get(src);
    if (!levels) {
      levels = [src];
      this.detail.set(src, levels);
    }
    const geometry = levels[tier] ?? (levels[tier] = lighter(src, tier === 1 ? 0.046 : 0.105));
    const key = geometry.id + ':' + part.material.id;
    let batch = this.batches.get(key);
    if (!batch) {
      batch = new Batch(this.root, geometry, part.material);
      this.batches.set(key, batch);
    }
    batch.add(part.matrixWorld);
  }

  update(chunks, animals) {
    const cam = this.gfx.camera,
      p = this.gfx.BU.uPlayer.value;
    if (this.enabled) {
      this.frustum.setFromProjectionMatrix(
        this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse),
      );
      // horizontal view direction (camera looks down its local -Z). Yaw 0 => (0, -1), exactly as before.
      const e = cam.matrixWorld.elements, fx = -e[8], fz = -e[10], fl = Math.hypot(fx, fz) || 1;
      this.fx = fx / fl; this.fz = fz / fl;
      this.turned = this.fz > -0.99999;
      if (!this.turned) this.buildRows();
    }
    for (const ch of chunks.values()) {
      const ground = ch.group.children[0];
      ground.visible = !this.enabled || this.terrain(ground);
      // The rolling horizon hides the forest floor well before the tallest tips.
      // Restrict exact branch tests to the local tiles. No foliage scene graph walk.
      if(ch.forest){
        const x=ground.position.x-p.x, z=ground.position.z-p.y;
        if(this.enabled && !this.turned && (Math.abs(x)>115 || z>55 || z< -115))continue;
        if(this.enabled && this.turned){ // same window, measured along the turned view: right = (-fz, fx), ahead = (fx, fz)
          const fx=this.fx, fz=this.fz, side=x*-fz+z*fx, ahead=x*fx+z*fz;
          if(Math.abs(side)>115 || ahead< -55 || ahead>115)continue;
        }
        for(const tree of ch.forest){
          if(!this.enabled||this.visible(tree.bounds))this.instance(tree,0);
        }
      }
    }
    for (const [root, r] of this.staticObjects) {
      const show = !this.enabled || this.visible(r.bounds);
      if (!show || !this.enabled || !this.useBatch || !r.parts) {
        root.visible = show;
        continue;
      }
      root.visible = false;
      const b = r.bounds;
      const d = Math.hypot(
        Math.max(b.min.x - p.x, 0, p.x - b.max.x),
        Math.max(b.min.z - p.y, 0, p.y - b.max.z),
      );
      // Hysteresis keeps borders stable when stopping or turning around.
      r.tier = !this.useLOD ? 0 : d > (r.tier === 2 ? 35 : 38) ? 2 : d > (r.tier > 0 ? 15 : 18) ? 1 : 0;
      for (const part of r.parts) this.instance(part, r.tier);
    }
    for (const batch of this.batches.values()) batch.flush();
    for (const a of animals) {
      // Loose box around the whole moving rig. Simulation stays continuous.
      const { x, y, z } = a.root.position;
      this.wildlife.min.set(x - 6, y - 4, z - 6);
      this.wildlife.max.set(x + 6, y + 6, z + 6);
      a.root.visible = !this.enabled || this.visible(this.wildlife);
    }
  }
}
