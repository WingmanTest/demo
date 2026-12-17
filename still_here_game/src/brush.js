// Ephemeral ink strokes in world space. All impacts share one dynamic buffer.
// The ground indicator itself keeps its original geometry and timing.
import * as T from 'three';
import { bus } from 'sh/events';
import { rng } from 'sh/util';
const { cos, sin, PI } = Math;
export function brushes(gfx, level) {
  const N = 3072,
    positions = new T.BufferAttribute(new Float32Array(N * 3), 3).setUsage(T.DynamicDrawUsage),
    colors = new T.BufferAttribute(new Float32Array(N * 4), 4).setUsage(T.DynamicDrawUsage);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', positions);
  geo.setAttribute('color', colors);
  const mat = gfx.basic(0xffffff, {
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    vertexColors: true,
  });
  mat.forceSinglePass = true;
  const mesh = new T.Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  gfx.scene.add(mesh);
  const active = [],
    R = rng(4981),
    tmp = new T.Color();
  let n = 0;
  function event(kind, x, z, yaw, size, duration, angle, high, col) {
    if (active.length === 30) active.shift();
    active.push({
      kind,
      x,
      z,
      y: level.terrainY(x, z),
      yaw,
      size,
      duration,
      t: 0,
      angle,
      high,
      col,
      seed: R() * 10,
    });
  }
  function vertex(x, y, z, a) {
    positions.setXYZ(n, x, y, z);
    colors.setXYZW(n++, tmp.r, tmp.g, tmp.b, a);
  }
  function arc(e, u) {
    const ring = e.angle > 6,
      away = ring ? 0.35 + 0.65 * (1 - (1 - u) ** 3) : 0.96 + 0.04 * u;
    const alpha = 1 - u;
    for (let j = 0; j < 2; j++) {
      tmp.setHex(j ? e.col : 0x301220);
      const high = e.high + (j ? 0.015 : 0);
      function mark(i, k) {
        const f = i / 30,
          pressure = Math.max(0.005, sin(f * PI));
        const a = e.yaw + e.angle * (f - 0.5) + (ring ? 0 : u * 0.25 - 0.1);
        const radius = e.size * away * (0.98 - 0.008 * cos(8 * a)) - k * pressure * (j ? 0.133 : 0.187);
        vertex(
          e.x + sin(a) * radius,
          e.y + high + (ring ? 0 : pressure * (0.46 - 0.16 * u) + 0.14 * (f - 0.5)),
          e.z + cos(a) * radius,
          alpha * (k ? 0.12 : 0.96) * (ring ? 1 : pressure),
        );
      }
      for (let i = 0; i < 30; i++) {
        mark(i, 0);
        mark(i, 1);
        mark(i + 1, 0);
        mark(i + 1, 0);
        mark(i, 1);
        mark(i + 1, 1);
      }
    }
  }
  function burst(e, u) {
    const dust = e.kind === 'dust',
      count = dust ? 5 : 13;
    for (let i = 0; i < count; i++) {
      const a = e.seed + i * 2.4,
        s = e.size * (0.45 + 0.48 * absSin(a * 1.24));
      const x = e.x + s * (sin(a) + 0.63 * sin(e.yaw)) * u,
        z = e.z + s * (cos(a) + 0.63 * cos(e.yaw)) * u;
      const y = e.y + e.high + s * (u * (0.54 + absSin(i * 7.21)) - 0.93 * u * u);
      const w = (dust ? 0.083 : 0.022) * (0.75 + 0.25 * cos(i)),
        alpha = (1 - u) * (dust ? 0.38 : 0.96);
      tmp.setHex(dust ? (i % 2 ? 0xab886b : 0x715448) : i % 3 ? 0xffd592 : 0xd16642);
      const l = dust ? w * 2 : 0.25 * (1 - u) + 0.01;
      vertex(x - w, y, z, alpha);
      vertex(x + w, y + w * 0.5, z, alpha);
      vertex(x - l * sin(a), y + l * (dust ? 1 : -0.76), z - l * cos(a), alpha * 0.29);
    }
  }
  function absSin(x) {
    return Math.abs(sin(x));
  }
  bus.on('foeHit', ({ foe: f }) => {
    event('spark', f.x, f.z, f.yaw + PI, 0.83, 0.29, 0, f.height * 0.58);
  });
  return {
    hammer(x, z, yaw, r, deg) {
      event('arc', x, z, yaw, r, 0.185, (deg * PI) / 180, 0.25, 0xffdf9a);
    },
    step(f) {
      event('dust', f.x, f.z, f.yaw + PI, f.kind === 'boss' ? 0.51 : 0.28, 0.34, 0, 0.065);
    },
    attack(f) {
      const d = f.cur.def;
      if (d.shape === 'rect') return;
      event(
        'arc',
        f.x,
        f.z,
        f.yaw,
        d.radius,
        d.shape === 'circle' ? 0.38 : 0.22,
        ((d.arcDeg || 360) * PI) / 180,
        d.shape === 'circle' ? 0.123 : 0.36,
        0xff8150,
      );
      if (d.shape === 'circle')
        for (let i = 0; i < 7; i++) {
          const a = (i * PI * 2) / 7;
          event('dust', f.x + sin(a) * 1.15, f.z + cos(a) * 1.15, a, 1.31, 0.46, 0, 0.07);
        }
    },
    update(dt) {
      n = 0;
      for (let i = active.length - 1; i >= 0; i--) {
        const e = active[i],
          u = e.t / e.duration;
        e.t += dt;
        if (u >= 1) {
          active.splice(i, 1);
          continue;
        }
        if (e.kind === 'arc') {
          if (n + 360 <= N) arc(e, u);
        } else if (n + 39 <= N) burst(e, u);
      }
      mesh.visible = !!n;
      if (n) {
        geo.setDrawRange(0, n);
        positions.needsUpdate = colors.needsUpdate = true;
      }
    },
  };
}

// A brighter leading edge makes the three native contact shapes readable
// without flooding the entire target area with opaque red.
export function warning(gfx, rect, fill) {
  const m = gfx.basic(fill ? 0xe44930 : 0xc33129, {
    transparent: true,
    opacity: fill ? 0.24 : 0.16,
    depthTest: true,
    depthWrite: false,
    side: T.DoubleSide,
  });
  m.forceSinglePass = true;
  const before = m.onBeforeCompile;
  m.onBeforeCompile = (sh) => {
    before(sh);
    sh.vertexShader =
      'varying vec2 vRange;\n' +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
    vRange=${rect ? 'vec2(position.z,uv.x)' : 'vec2(length(position.xz),.5)'};`,
      );
    // Compute radial distance per fragment, including the center of the fan.
    sh.fragmentShader =
      'varying vec2 vRange;\n' +
      sh.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
    float rim=max(smoothstep(.966,.985,vRange.x),smoothstep(.476,.498,abs(vRange.y-.5)));
    diffuseColor.a+=rim*.62;
    outgoingLight=mix(outgoingLight,vec3(1.,.24,.078),rim*.85);
    #include <opaque_fragment>`,
      );
  };
  m.customProgramCacheKey = () => (rect ? 'danger-rect20' : 'danger-fan20');
  return m;
}
