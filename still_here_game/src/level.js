// Level data + gameplay-flat queries (terrain height is visual only; collision is 2D).
import { CFG } from 'sh/config';
import { clamp } from 'sh/util';

const COLLIDE = new Set(['homestead', 'shed', 'fence', 'ruin_house', 'ruin_wall', 'cairn', 'post_lantern', 'bonepile', 'crag']);

function catmull(P, per) {
  const out = [];
  const n = P.length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
    for (let s = 0; s < per; s++) {
      const t = s / per, t2 = t * t, t3 = t2 * t;
      const f = (a, b, c, d) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  out.push(P[n - 1].slice());
  return out;
}

export async function loadLevel(url) {
  const data = await (await fetch(url)).json();
  return new Level(data);
}

export class Level {
  constructor(data) {
    this.data = data;
    this.terr = data.terrain;
    this.bounds = data.bounds;
    this.path = catmull(data.path.points, 10);       // smooth centre line, [x,z] samples
    this.pathWidth = data.path.width;
    this.gate = { z: CFG.world.questGateZ, open: false };
    this.colliders = [];
    for (const b of data.blocks) {
      if (!COLLIDE.has(b.kind)) continue;
      if (Math.abs(b.x) > 24) continue;                     // far crags/pile bodies are outside the corridor
      if (b.kind === 'bonepile' && Math.abs(b.x) < 14) continue; // the big pile body is not reachable (arena edge handles it)
      const rot = b.rot || 0;
      const sx = b.kind === 'cairn' || b.kind === 'post_lantern' ? b.sx * 0.8 : b.sx;
      const sz = b.kind === 'cairn' || b.kind === 'post_lantern' ? b.sz * 0.8 : b.sz;
      this.colliders.push({ id: b.id, x: b.x, z: b.z, hx: sx / 2, hz: sz / 2, c: Math.cos(rot), s: Math.sin(rot), ext: Math.hypot(sx, sz) / 2 + 1 });
    }
    this._r = { x: 0, z: 0 };
  }

  terrainY(x, z) {
    const T = this.terr;
    let h = 0;
    if (T.type === 'slope') {
      const K = T.keys;
      if (z >= K[0][0]) h = K[0][1];
      else if (z <= K[K.length - 1][0]) h = K[K.length - 1][1];
      else for (let i = 0; i < K.length - 1; i++) {
        const a = K[i], b = K[i + 1];
        if (z <= a[0] && z >= b[0]) { h = a[1] + (b[1] - a[1]) * (z - a[0]) / (b[0] - a[0]); break; }
      }
      const sr = T.sideRise;
      if (sr) { const ax = Math.abs(x); if (ax > sr.startAbsX) h += Math.min(sr.maxRise, (ax - sr.startAbsX) * sr.risePerM); }
    } else h = T.y || 0;
    return h;
  }

  // nearest point on the smooth centre line; returns distance (m)
  distToPath(x, z) {
    const P = this.path; let best = 1e9;
    for (let i = 0; i < P.length - 1; i++) {
      const ax = P[i][0], az = P[i][1], bx = P[i + 1][0], bz = P[i + 1][1];
      const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? clamp(((x - ax) * dx + (z - az) * dz) / l2, 0, 1) : 0;
      const d = Math.hypot(x - (ax + t * dx), z - (az + t * dz));
      if (d < best) best = d;
    }
    return best;
  }

  pathXAtZ(z) {
    const P = this.path;
    for (let i = 0; i < P.length - 1; i++) {
      if (z <= P[i][1] && z >= P[i + 1][1]) { const t = (z - P[i][1]) / (P[i + 1][1] - P[i][1] || 1); return P[i][0] + (P[i + 1][0] - P[i][0]) * t; }
    }
    return P[P.length - 1][0];
  }

  inArena(x, z) {
    const W = CFG.world;
    const ex = x / W.arenaRx, ez = (z - W.arenaCz) / W.arenaRz;
    return ex * ex + ez * ez <= 1;
  }

  walkable(x, z) {
    if (!this.gate.open && z < this.gate.z) return false;
    const b = this.bounds;
    if (x < b.minX || x > b.maxX || z < b.minZ || z > b.maxZ) return false;
    if (this.distToPath(x, z) <= CFG.world.corridor) return true;
    return this.inArena(x, z);
  }

  // push a circle out of all box colliders; result in this._r
  resolve(x, z, r) {
    for (let pass = 0; pass < 2; pass++) {
      for (const c of this.colliders) {
        const dx = x - c.x, dz = z - c.z;
        if (Math.abs(dx) > c.ext + r || Math.abs(dz) > c.ext + r) continue;
        const lx = dx * c.c - dz * c.s, lz = dx * c.s + dz * c.c;
        const cx = clamp(lx, -c.hx, c.hx), cz = clamp(lz, -c.hz, c.hz);
        let ox = lx - cx, oz = lz - cz;
        const d2 = ox * ox + oz * oz;
        if (d2 >= r * r) continue;
        let px, pz;
        if (d2 > 1e-8) { const d = Math.sqrt(d2); px = ox / d * (r - d); pz = oz / d * (r - d); }
        else { // centre inside the box: push out along the shallow axis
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

  // try to move a circle by (dx,dz): collision + walkable region, with axis sliding. Mutates ent.x/ent.z.
  moveCircle(ent, dx, dz, r, ignoreWalkable) {
    const ok = (x, z) => ignoreWalkable || this.walkable(x, z);
    let q = this.resolve(ent.x + dx, ent.z + dz, r);
    if (ok(q.x, q.z)) { ent.x = q.x; ent.z = q.z; return; }
    q = this.resolve(ent.x + dx, ent.z, r);
    if (ok(q.x, q.z)) { ent.x = q.x; ent.z = q.z; return; }
    q = this.resolve(ent.x, ent.z + dz, r);
    if (ok(q.x, q.z)) { ent.x = q.x; ent.z = q.z; }
  }

  block(id) { return this.data.blocks.find((b) => b.id === id); }
  trigger(id) { return this.data.triggers.find((t) => t.id === id); }
  encounter(id) { return this.data.encounters.find((e) => e.id === id); }
}
