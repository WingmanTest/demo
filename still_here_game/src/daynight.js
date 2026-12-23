// Dynamic Day/Night cycle for Still Here Open World.
// Cycle: 10 real minutes total, with even stages (Dawn 2.5m, Day 2.5m, Dusk 2.5m, Night 2.5m).
// Smooth, flowing transitions with rich sunrises and sunsets. Prologue remains locked to night.
import * as THREE from 'three';

const CYCLE_SEC = 600; // 10 real minutes full cycle

// Lighting timeline spans (unchanged keyframes) vs. clock spans (even quarters of the cycle).
// clock c in [0,1) -> lighting t in [0,1), piecewise linear so each stage gets the same real time.
const STAGES = [
  { c0: 0.00, c1: 0.25, l0: 0.00, l1: 0.10 }, // Dawn / Sunrise
  { c0: 0.25, c1: 0.50, l0: 0.10, l1: 0.60 }, // Day
  { c0: 0.50, c1: 0.75, l0: 0.60, l1: 0.70 }, // Dusk / Sunset
  { c0: 0.75, c1: 1.00, l0: 0.70, l1: 1.00 }  // Night
];
function clockToLight(c) {
  c = ((c % 1) + 1) % 1;
  for (const s of STAGES) if (c < s.c1) return s.l0 + (c - s.c0) / (s.c1 - s.c0) * (s.l1 - s.l0);
  return 0;
}
function lightToClock(t) {
  t = ((t % 1) + 1) % 1;
  for (const s of STAGES) if (t < s.l1) return s.c0 + (t - s.l0) / (s.l1 - s.l0) * (s.c1 - s.c0);
  return 0;
}

// Keyframes across normalized time t in [0, 1):
// 0.00 - 0.10: Dawn / Sunrise (2.5 real min)
// 0.10 - 0.60: Day (2.5 real min)
// 0.60 - 0.70: Dusk / Sunset (2.5 real min)
// 0.70 - 1.00: Night (2.5 real min)
const KEYS = [
  { t: 0.00, label: 'Pre-Dawn',  hor: 0x262844, zen: 0x0b1024, fog: 0x22253d, sun: 0xc97b5d, sunI: 0.55, fill: 0x62739e, fillI: 0.45, hemiSky: 0x52618a, hemiGnd: 0x2e242c, hemiI: 0.85, sunGlow: 0.35, hGlow: 0.45, stars: 0.65, moon: 0.50, torch: 0.75, exp: 1.02 },
  { t: 0.05, label: 'Sunrise',   hor: 0xf08c55, zen: 0x3a528a, fog: 0xd98762, sun: 0xffb36b, sunI: 2.65, fill: 0x8ea3d1, fillI: 0.90, hemiSky: 0xf5b78c, hemiGnd: 0x59423a, hemiI: 1.35, sunGlow: 1.00, hGlow: 1.00, stars: 0.08, moon: 0.05, torch: 0.25, exp: 1.08 },
  { t: 0.10, label: 'Morning',   hor: 0xc9c3b8, zen: 0x4874ad, fog: 0xb0b7c2, sun: 0xfff0d6, sunI: 3.10, fill: 0x9cb4d4, fillI: 1.05, hemiSky: 0xc2d5eb, hemiGnd: 0x5c5548, hemiI: 1.55, sunGlow: 0.55, hGlow: 0.25, stars: 0.00, moon: 0.00, torch: 0.00, exp: 1.05 },
  { t: 0.35, label: 'Midday',    hor: 0xb8c8db, zen: 0x3866a3, fog: 0xa3b5c9, sun: 0xfff8eb, sunI: 3.45, fill: 0x9bb7d9, fillI: 1.15, hemiSky: 0xcce0f5, hemiGnd: 0x615a4c, hemiI: 1.70, sunGlow: 0.35, hGlow: 0.08, stars: 0.00, moon: 0.00, torch: 0.00, exp: 1.04 },
  { t: 0.58, label: 'Afternoon', hor: 0xd9bd9c, zen: 0x496596, fog: 0xc2ad97, sun: 0xffdfa8, sunI: 2.95, fill: 0x9ba5c4, fillI: 0.95, hemiSky: 0xdecbb8, hemiGnd: 0x5c4b3f, hemiI: 1.45, sunGlow: 0.65, hGlow: 0.45, stars: 0.00, moon: 0.00, torch: 0.05, exp: 1.06 },
  { t: 0.64, label: 'Sunset',    hor: 0xe86c43, zen: 0x2d3263, fog: 0xb85f4b, sun: 0xff8647, sunI: 2.40, fill: 0x7c6e9e, fillI: 0.80, hemiSky: 0xe88a64, hemiGnd: 0x4a2f2e, hemiI: 1.25, sunGlow: 1.00, hGlow: 1.00, stars: 0.12, moon: 0.10, torch: 0.40, exp: 1.08 },
  { t: 0.70, label: 'Dusk',      hor: 0x5e4063, zen: 0x10142b, fog: 0x463a59, sun: 0x9c6e8f, sunI: 1.35, fill: 0x696394, fillI: 0.70, hemiSky: 0x6b5c8a, hemiGnd: 0x3b2c36, hemiI: 1.15, sunGlow: 0.30, hGlow: 0.40, stars: 0.70, moon: 0.65, torch: 0.85, exp: 1.05 },
  { t: 0.85, label: 'Night',     hor: 0x3d4261, zen: 0x05070d, fog: 0x3a3e5c, sun: 0xb6d5ff, sunI: 2.95, fill: 0x857eb0, fillI: 0.95, hemiSky: 0x8688b0, hemiGnd: 0x523942, hemiI: 1.48, sunGlow: 0.00, hGlow: 0.00, stars: 1.00, moon: 1.00, torch: 1.00, exp: 1.05 },
  { t: 1.00, label: 'Pre-Dawn',  hor: 0x262844, zen: 0x0b1024, fog: 0x22253d, sun: 0xc97b5d, sunI: 0.55, fill: 0x62739e, fillI: 0.45, hemiSky: 0x52618a, hemiGnd: 0x2e242c, hemiI: 0.85, sunGlow: 0.35, hGlow: 0.45, stars: 0.65, moon: 0.50, torch: 0.75, exp: 1.02 }
];

const NAMED = {
  dawn: 0.05, sunrise: 0.05, morning: 0.14, day: 0.32, midday: 0.35,
  afternoon: 0.56, sunset: 0.64, dusk: 0.68, night: 0.85
};

const _cA = new THREE.Color(), _cB = new THREE.Color();
function lerpCol(hexA, hexB, f, out) {
  _cA.setHex(hexA); _cB.setHex(hexB);
  return out.copy(_cA).lerp(_cB, f);
}
function smoothstep(x) { return x * x * (3 - 2 * x); }

export class DayNightCycle {
  constructor(gfx, qs) {
    this.gfx = gfx;
    this.enabled = true;
    this.speed = qs && qs.has('timescale') ? Math.max(0, +qs.get('timescale') || 1) : 1;
    this.t = 0.14; // lighting time; default: crisp morning light so open world opens in daylight
    this.clock = lightToClock(this.t); // clock time (fraction of the 10 minute cycle)
    this.label = 'Morning';
    this.zoneTint = new THREE.Color(0xffffff);
    this.zoneFogBoost = 0;

    const raw = qs && qs.get('time');
    if (raw) this.setTime(raw);
  }

  setTime(val) {
    if (typeof val === 'string') {
      const low = val.toLowerCase();
      if (low in NAMED) { this.setLight(NAMED[low]); return; }
      const n = parseFloat(val);
      if (!Number.isNaN(n)) this.setLight(n);
    } else if (typeof val === 'number' && !Number.isNaN(val)) {
      this.setLight(val);
    }
  }

  // Jump to a lighting-timeline position (same looks as before); clock follows.
  setLight(t) {
    this.t = ((t % 1) + 1) % 1;
    this.clock = lightToClock(this.t);
  }

  // Jump to a clock position (fraction of the 10 minute cycle).
  setClock(c) {
    this.clock = ((c % 1) + 1) % 1;
    this.t = clockToLight(this.clock);
  }

  // Current stage name by clock: 'Dawn' | 'Day' | 'Dusk' | 'Night'
  get stage() {
    return ['Dawn', 'Day', 'Dusk', 'Night'][Math.min(3, Math.floor(this.clock * 4))];
  }

  setZoneAtmosphere(tintHex, fogBoost = 0) {
    this.zoneTint.setHex(tintHex || 0xffffff);
    this.zoneFogBoost = fogBoost || 0;
  }

  update(dt) {
    if (!this.enabled) return;
    this.clock = (this.clock + (dt * this.speed) / CYCLE_SEC) % 1;
    this.t = clockToLight(this.clock);

    let a = KEYS[0], b = KEYS[1];
    for (let i = 0; i < KEYS.length - 1; i++) {
      if (this.t >= KEYS[i].t && this.t <= KEYS[i + 1].t) { a = KEYS[i]; b = KEYS[i + 1]; break; }
    }
    const span = Math.max(1e-4, b.t - a.t);
    const f = smoothstep((this.t - a.t) / span);
    this.label = f < 0.5 ? a.label : b.label;

    const g = this.gfx;
    const L = g.lights;
    const hor = lerpCol(a.hor, b.hor, f, g.skyU.uHor.value);
    const zen = lerpCol(a.zen, b.zen, f, g.skyU.uZen.value);
    const fog = lerpCol(a.fog, b.fog, f, g.scene.fog.color);
    // Subtle biome tinting (25% blend so sunrise/sunset always shines through)
    fog.lerp(this.zoneTint, 0.16);
    hor.lerp(this.zoneTint, 0.12);
    g.renderer.setClearColor(fog, 1);

    // Open world has wider view distance than the claustrophobic prologue corridor
    g.scene.fog.near = Math.max(22, 34 - this.zoneFogBoost * 10);
    g.scene.fog.far = Math.max(85, 138 - this.zoneFogBoost * 30);

    if (L) {
      lerpCol(a.sun, b.sun, f, L.moon.color);
      L.moon.intensity = a.sunI + (b.sunI - a.sunI) * f;
      lerpCol(a.fill, b.fill, f, L.front.color);
      L.front.intensity = a.fillI + (b.fillI - a.fillI) * f;
      lerpCol(a.hemiSky, b.hemiSky, f, L.hemi.color);
      lerpCol(a.hemiGnd, b.hemiGnd, f, L.hemi.groundColor);
      L.hemi.intensity = a.hemiI + (b.hemiI - a.hemiI) * f;

      // Sun arc during day (0.0 -> 0.70), moon arc during night (0.70 -> 1.0)
      if (this.t < 0.70) {
        const dayU = this.t / 0.70;
        const elev = Math.sin(dayU * Math.PI);
        const az = (dayU - 0.5) * 2.4;
        L.moon.position.set(Math.sin(az) * 14, 2.5 + elev * 14, -Math.cos(az) * 10 - 4);
      } else {
        const nightU = (this.t - 0.70) / 0.30;
        L.moon.position.set(-5 + nightU * 6, 9, -6);
      }
    }

    // Sky shader uniforms for sun disc, horizon glow, stars, moon
    if (g.skyU.uSunGlow) {
      g.skyU.uSunGlow.value = a.sunGlow + (b.sunGlow - a.sunGlow) * f;
      g.skyU.uHorizonGlow.value = a.hGlow + (b.hGlow - a.hGlow) * f;
      g.skyU.uStarVis.value = a.stars + (b.stars - a.stars) * f;
      g.skyU.uMoonVis.value = a.moon + (b.moon - a.moon) * f;
      lerpCol(a.sun, b.sun, f, g.skyU.uSunCol.value);
      const dayU = Math.min(1, Math.max(0, this.t / 0.70));
      const sx = -0.35 + dayU * 0.70;
      const sy = 0.03 + Math.sin(dayU * Math.PI) * 0.24;
      g.skyU.uSunDir.value.set(sx, sy);
    }

    g.renderer.toneMappingExposure = a.exp + (b.exp - a.exp) * f;
    g.torchFactor = a.torch + (b.torch - a.torch) * f;
  }
}
