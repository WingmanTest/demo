import * as THREE from 'three';
import { loadWorldTexture } from 'sh/world_tex';
// Unbent world coordinates. Use exactly the diagonal of Three.PlaneGeometry,
// including on negative chunk boundaries. Only grid vertices call the noise function.
export function triangleGround(height, spacing) {
  const samples = new Map();
  function vertex(i, j) {
    const key = i * 65536 + j;
    let y = samples.get(key);
    if (y === undefined) {
      if (samples.size >= 32768) samples.clear();
      y = Math.fround(height(i * spacing, j * spacing));
      samples.set(key, y);
    }
    return y;
  }
  return (x, z) => {
    const u = x / spacing,
      v = z / spacing;
    const i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j;
    const right = vertex(i + 1, j),
      bottom = vertex(i, j + 1);
    if (a + b <= 1) return (1 - a - b) * vertex(i, j) + a * right + b * bottom;
    return (a + b - 1) * vertex(i + 1, j + 1) + (1 - b) * right + (1 - a) * bottom;
  };
}

// Reuse the template in local coordinates. Geometry is never edited or rescaled.
const profiles = new WeakMap();
function profile(root) {
  if (profiles.has(root)) return profiles.get(root);
  const points = [],
    faces = [];
  root.updateMatrixWorld(true);
  let hx = 0,
    hz = 0;
  root.traverse((node) => {
    if (!node.isMesh) return;
    const pos = node.geometry.getAttribute('position'),
      idx = node.geometry.index;
    const e = node.matrixWorld.elements,
      offset = points.length;
    for (let k = 0; k < pos.count; k++) {
      const x = pos.getX(k),
        y = pos.getY(k),
        z = pos.getZ(k);
      const p = {
        x: e[0] * x + e[4] * y + e[8] * z + e[12],
        y: e[1] * x + e[5] * y + e[9] * z + e[13],
        z: e[2] * x + e[6] * y + e[10] * z + e[14],
      };
      points.push(p);
      hx = Math.max(hx, Math.abs(p.x));
      hz = Math.max(hz, Math.abs(p.z));
    }
    for (let k = 0; k < (idx ? idx.count : pos.count); k++) faces.push(offset + (idx ? idx.getX(k) : k));
  });
  const data = { points, faces, hx, hz };
  profiles.set(root, data);
  return data;
}

// Use the low tail of the transformed contact distances. Sinking just the
// lowest tip leaves the rest of a broad crag suspended on uneven slopes.
export function seat(root, ground, x, z, angle, scale, ceiling = Infinity) {
  const { points } = profile(root);
  const c = Math.cos(angle) * scale,
    s = Math.sin(angle) * scale;
  const offsets = new Float32Array(points.length);
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    offsets[i] = p.y * scale - ground(x + c * p.x + s * p.z, z - s * p.x + c * p.z);
  }
  offsets.sort();
  const t = 0.115 * (offsets.length - 1),
    i = Math.floor(t);
  const support = offsets[i] + (offsets[Math.ceil(t)] - offsets[i]) * (t - i);
  return Math.min(ceiling, -support - 0.35);
}

// Rasterize the upper faces once per GLB, not per frame or instance.
// Each cell records the actual tread/deck or ledge height. Tiny gaps between
// planks and rock fragments are bridged only within a boot's width.
const STEP = 0.04;
function bake(data) {
  const { hx, hz, points, faces } = data;
  const nx = Math.ceil(hx / STEP),
    nz = Math.ceil(hz / STEP),
    width = nx * 2 + 1;
  const raw = new Float32Array(width * (2 * nz + 1)).fill(-Infinity);
  for (let i = 0; i < faces.length; i += 3) {
    const a = points[faces[i]],
      b = points[faces[i + 1]],
      c = points[faces[i + 2]];
    const ux = b.x - a.x,
      uz = b.z - a.z,
      vx = c.x - a.x,
      vz = c.z - a.z;
    const det = ux * vz - uz * vx;
    if (Math.abs(det) < 1e-8) continue;
    const lastX = Math.floor(Math.max(a.x, b.x, c.x) / STEP);
    const lastZ = Math.floor(Math.max(a.z, b.z, c.z) / STEP);
    for (let j = Math.ceil(Math.min(a.z, b.z, c.z) / STEP); j <= lastZ; j++) {
      for (let k = Math.ceil(Math.min(a.x, b.x, c.x) / STEP); k <= lastX; k++) {
        const dx = k * STEP - a.x,
          dz = j * STEP - a.z;
        const u = (dx * vz - dz * vx) / det,
          v = (dz * ux - dx * uz) / det;
        if (u < -1e-6 || v < -1e-6 || u + v > 1.000001) continue;
        const n = (j + nz) * width + k + nx;
        raw[n] = Math.max(raw[n], a.y + u * (b.y - a.y) + v * (c.y - a.y));
      }
    }
  }
  function read(x, z) {
    if (Math.abs(x) > hx || Math.abs(z) > hz) return -Infinity;
    return raw[(Math.round(z / STEP) + nz) * width + Math.round(x / STEP) + nx];
  }
  return read;
}

export function walkingSurface(root, name, ground, x, z, angle, scale, chunkKey) {
  const data = profile(root),
    { hx, hz } = data;
  const read = data.read || (data.read = bake(data));
  const support = cores.get(root);
  const fill = support ? profile(support) : null;
  if (fill && !fill.read) fill.read = bake(fill);
  const c = Math.cos(angle),
    s = Math.sin(angle);
  const stairs = name.includes('stairs'),
    deck = name.includes('causeway');
  // Local +Z is the low end of both staircase assets. Lay the bottom riser
  // on the approach, instead of suspending it at the centre of a hillside.
  const toe = (hz - 0.08) * scale;
  let baseY = ground(x, z);
  if (stairs) baseY = ground(x + s * toe, z + c * toe) - 0.11 * scale;
  else if (deck)
    baseY = Math.max(ground(x + s * toe, z + c * toe), ground(x - s * toe, z - c * toe)) - 0.57 * scale;
  else baseY = Math.min(baseY, ground(x + s * toe, z + c * toe)) - 0.1 * scale;
  const surface = {
    x,
    z,
    c,
    s,
    scale,
    baseY,
    chunkKey,
    name,
    hx: hx * scale,
    hz: hz * scale,
    ext: Math.hypot(hx, hz) * scale + 0.2,
    height(dx, dz) {
      const u = (dx * c - dz * s) / scale,
        v = (dx * s + dz * c) / scale;
      if (Math.abs(u) > hx || Math.abs(v) > hz) return -Infinity;
      let y = read(u, v);
      if (deck || stairs) {
        // Stay on the tread instead of stepping up onto decorative rails.
        if (Math.abs(u) > (deck ? 1.38 : 1.82)) return -Infinity;
        if (!Number.isFinite(y)) y = Math.max(read(u, v - 0.06), read(u, v + 0.06));
        // Small transition at each riser, never a ramp through empty space.
        const prev = read(u, v - 0.09),
          next = read(u, v + 0.09);
        if (Number.isFinite(prev + next + y)) y = (prev + 2 * y + next) * 0.25;
      } else {
        // A boot can stand across small cavities in the scanned shelf.
        let sum = 0,
          count = 0;
        for (let j = -0.18; j <= 0.181; j += 0.06) {
          let top = -Infinity;
          for (let k = -0.16; k <= 0.161; k += 0.08) {
            top = Math.max(top, read(u + k, v + j), fill ? fill.read(u + k, v + j) : -Infinity);
          }
          if (Number.isFinite(top)) {
            sum += top;
            count++;
          }
        }
        y = count ? sum / count : -Infinity;
      }
      return baseY + scale * y;
    },
  };
  return surface;
}

// The scanned rock faces are thin open shells. A textured core under the
// sampled silhouette connects their fragments to the mountain. Reuse one
// core per template, with its lower rim buried below the local relief.
const cores = new WeakMap();
let rockMap;
export function addCore(root, inst, gfx, name) {
  let core = cores.get(root);
  if (!core) {
    const { points, hx, hz } = profile(root);
    const ledge = name.startsWith('climbable');
    const large = name.startsWith('pass_wall');
    const step = large ? 1.05 : ledge ? 0.19 : 0.42;
    const nx = Math.ceil((2 * hx) / step) + 2,
      nz = Math.ceil((2 * hz) / step) + 2;
    const dx = (2 * hx) / (nx - 2),
      dz = (2 * hz) / (nz - 2);
    const depth = large ? 8 : 4;
    const heights = new Float32Array((nx + 1) * (nz + 1)).fill(-depth);
    for (const p of points) {
      const ix = Math.round(p.x / dx + nx / 2),
        iz = Math.round(p.z / dz + nz / 2);
      for (let j = Math.max(iz - 3, 1); j <= Math.min(iz + 3, nz - 1); j++) {
        for (let i = Math.max(ix - 3, 1); i <= Math.min(ix + 3, nx - 1); i++) {
          const r = Math.hypot((i - nx / 2) * dx - p.x, (j - nz / 2) * dz - p.z);
          const h =
            p.y -
            (large ? 0.44 : ledge ? 0.065 : 0) -
            Math.max(0, r - step * 0.68) * (large ? 2.3 : ledge ? 1.45 : 1.55);
          const k = j * (nx + 1) + i;
          heights[k] = Math.max(heights[k], h);
        }
      }
    }
    const grid = new THREE.PlaneGeometry(dx * nx, dz * nz, nx, nz);
    grid.rotateX(-Math.PI / 2);
    const vertex = grid.attributes.position;
    for (let i = 0; i < heights.length; i++) {
      const x = vertex.getX(i),
        z = vertex.getZ(i);
      const jitter = ledge ? 0 : 0.23;
      vertex.setXYZ(i, x + dx * jitter * Math.sin(31.7 * i), heights[i], z + dz * jitter * Math.sin(24.3 * i));
    }
    const geo = grid.toNonIndexed();
    grid.dispose();
    geo.computeVertexNormals();
    const { position: pos, normal, uv } = geo.attributes;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i);
      const ax = Math.abs(normal.getX(i)),
        ay = Math.abs(normal.getY(i)),
        az = Math.abs(normal.getZ(i));
      uv.setXY(i, (ax > az && ax > ay ? z : x) / 4.6, (ay > ax && ay > az ? z : y) / 4.6);
    }
    if (!rockMap) {
      rockMap = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1);
      rockMap.needsUpdate = true;
      rockMap._pending = [];
      loadWorldTexture('./assets/field07/outcrop-color.jpg', {
        wrapS: THREE.RepeatWrapping,
        wrapT: THREE.RepeatWrapping,
        colorSpace: THREE.NoColorSpace,
        anisotropy: 2,
      }).then((tex) => {
        const list = rockMap._pending || [];
        rockMap = tex;
        for (const m of list) { m.map = tex; m.needsUpdate = true; }
      }).catch(() => {});
    }
    const tint = name.includes('ice')
      ? 0x77b2c9
      : name.includes('salt') || name.includes('coastal')
        ? 0xc3bba6
        : 0x959896;
    const coreMat = gfx.lambert(tint, { map: rockMap, side: THREE.DoubleSide });
    if (rockMap._pending) rockMap._pending.push(coreMat);
    core = new THREE.Mesh(geo, coreMat);
    // Reduce the moss pigment on exposed salt and ice.
    const shade = core.material.onBeforeCompile;
    const moss = name.includes('ice') || name.includes('coastal') || name.includes('salt') ? '0.0' : '0.35';
    core.material.onBeforeCompile = (shader, renderer) => {
      shade(shader, renderer);
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
        vec3 rock = texture2D(map, vMapUv).rgb;
        diffuseColor.rgb *= mix(vec3(dot(rock,vec3(.30,.56,.14))),rock,${moss});
      `,
      );
    };
    core.material.customProgramCacheKey = () => 'bent-outcrop-' + moss;
    core.name = 'Bedrock';
    cores.set(root, core);
  }
  // These two source scans contain disconnected paper-thin fragments.
  // Draw their solid reconstruction instead, retaining the original footprint.
  if (name.startsWith('ph_')) inst.clear();
  inst.add(core.clone());
}

// Solid reconstructions also need a floor. Cache only the small secondary
// outcrops. Tall primary wall sections retain their existing barriers.
export function outcropSurface(root, inst, chunkKey, ground) {
  const data = profile(cores.get(root));
  const read = data.read || (data.read = bake(data));
  const { x, y, z } = inst.position,
    scale = inst.scale.x;
  const c = Math.cos(inst.rotation.y),
    s = Math.sin(inst.rotation.y);
  return {
    chunkKey,
    x,
    z,
    ext: Math.hypot(data.hx, data.hz) * scale,
    name: inst.name,
    height(dx, dz) {
      const u = (dx * c - dz * s) / scale, v = (dx * s + dz * c) / scale;
      const top = y + scale * read(u, v);
      const floor = ground(x + dx, z + dz);
      // Bridge only small seams between a shelf and its adjoining slope.
      // A high, exposed edge stays a hard stop.
      if (top > floor + 1.1) return top;
      let sum = 0;
      for (let j = -2; j <= 2; j++) {
        for (let k = -2; k <= 2; k++) {
          const h = y + scale * read(u + j * 0.11 / scale, v + k * 0.11 / scale);
          sum += h > floor + 1.25 ? Math.max(floor, top) : Math.max(floor, h);
        }
      }
      return sum / 25;
    },
  };
}
