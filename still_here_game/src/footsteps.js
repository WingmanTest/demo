// Subtle realistic footstep SFX (open world + prologue). Self-contained; shares the music AudioContext + its first-tap unlock.
// - Clips: real recordings, mono MP3 44.1 kHz 80 kbps (iPhone Safari safe), in assets/audio/footsteps/.
//     road_*  : the user's own footstep recording (footsteps_01.wav, Dec 15 2026), sliced into single steps
//     grass_* : Fantozzi "Sand" steps (sound like grass), CC0, via OpenGameArt
//     stone_* : Fantozzi "Stone" steps, CC0, via OpenGameArt
// - Surfaces follow the terrain paint: town cobble streets (lanes11 verge), the worn trail (land10 trail), paved zones
//   (Z3/Z8/Z12) -> stone; off the trail -> grass/moor (snow zones use a muffled, softened variant).
// - Cadence from actual ground displacement: distance accumulator, stride ~1.45 m walking .. ~1.65 m running.
//   Nothing plays while standing still, dodging/rolling, dead/downed, locked, in dialogue, during the intro, or after teleports.
// - Per step: never the same clip twice in a row, playbackRate 0.94-1.06, gain +/-12%, slight alternating L/R pan,
//   warm low-pass ~3.2-4.5 kHz. Master footstep gain MASTER (subtle, sits under the music).
// - ?sfx=0 disables footsteps. No keyboard listeners.
import { zoneAt } from 'sh/openworld_data';
import { trail, halfWidth } from './land10.js?v=6';
import { verge } from './lanes11.js?v=1';

const MASTER = 0.09;   // Dec 23, 2026: user asked for footsteps at half volume (was 0.18)
const DIR = './assets/audio/footsteps/';
const SETS = {
  road: ['road_01', 'road_02', 'road_03', 'road_04', 'road_05', 'road_06', 'road_07'],
  grass: ['grass_01', 'grass_02', 'grass_03', 'grass_04', 'grass_05', 'grass_06'],
  stone: ['stone_01', 'stone_02', 'stone_03', 'stone_04', 'stone_05', 'stone_06'],
  snow: ['grass_01', 'grass_02', 'grass_03', 'grass_04', 'grass_05', 'grass_06'],
};
// land10 regions: turf, snow, wet, worked stone, trail intensity, trail half-width
const PAVED = { Z3: 1, Z8: 0.92, Z10: 0.51, Z12: 0.91 };
const SNOW = { Z5: 0.96, Z6: 0.78, Z11: 0.73 };
const TUNE = {
  road: { gain: 1.0, lp: [3400, 4300] },
  grass: { gain: 0.85, lp: [3200, 4000] },
  stone: { gain: 0.95, lp: [3800, 4500] },
  snow: { gain: 0.8, lp: [2400, 3000] },
};

export function surfaceAt(x, z, isOpenWorld) {
  if (!isOpenWorld) return 'road';   // prologue lanes: packed earth / boards-ish, use the user's road steps
  const zone = zoneAt(x, z);
  try { if (verge(x, z, zone) < 0.25) return 'stone'; } catch (e) {}
  const [dx, fade] = trail(x, z, zone);
  const onTrail = fade > 0.05 && Math.abs(dx) < halfWidth(zone) + 1.3;   // worn lane core + shoulders (~2.2-3.5 m each side)
  if ((PAVED[zone.id] || 0) >= 0.85) return 'stone';
  if (onTrail) return (PAVED[zone.id] || 0) >= 0.5 ? 'stone' : 'road';
  if ((SNOW[zone.id] || 0) >= 0.7) return 'snow';
  return 'grass';
}

export function createFootsteps({ music, player, ui, isOpenWorld, qs }) {
  const F = {
    enabled: !qs || qs.get('sfx') !== '0', state: 'init', ctx: null, buffers: {}, loaded: 0, failed: [],
    steps: 0, surface: null, lastClip: {}, log: [], dist: 0, foot: 1, stride: 1.5, error: null,
  };
  F.update = () => {};
  if (!F.enabled) { F.state = 'off'; return F; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { F.state = 'unsupported'; return F; }
  let ctx = null, master = null, loading = null;
  const decode = (ab, c) => new Promise((res, rej) => { const p = c.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });

  function ensureCtx() {
    if (ctx) return ctx;
    if (music && music.ctx) ctx = music.ctx;
    else { try { ctx = new AC(); ownUnlock(); } catch (e) { F.error = String(e); return null; } }
    F.ctx = ctx;
    master = ctx.createGain(); master.gain.value = MASTER; master.connect(ctx.destination);
    F.master = master;
    return ctx;
  }
  // Only used when the music module has no context (?music=0): same touch/pointer unlock pattern, no keyboard.
  function ownUnlock() {
    const EV = ['pointerdown', 'touchend', 'mousedown', 'click'];
    const fn = () => { try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} if (ctx.state === 'running') for (const e of EV) window.removeEventListener(e, fn, true); };
    for (const e of EV) window.addEventListener(e, fn, { capture: true, passive: true });
  }

  function load() {
    if (loading) return loading;
    const c = ensureCtx(); if (!c) return Promise.resolve();
    loading = (async () => {
      const names = [...new Set(Object.values(SETS).flat())];
      await Promise.all(names.map(async (n) => {
        try {
          const r = await fetch(DIR + n + '.mp3?v=1'); if (!r.ok) throw new Error(n + ' ' + r.status);
          const ab = await r.arrayBuffer();
          let b = null; const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
          if (OC) { try { b = await decode(ab.slice(0), new OC(1, 1, 44100)); } catch (e) { b = null; } }
          if (!b) b = await decode(ab, c);
          F.buffers[n] = b; F.loaded++;
        } catch (e) { F.failed.push(n + ': ' + String(e && e.message || e)); }
      }));
      F.state = F.loaded ? 'ready' : 'failed';
    })();
    return loading;
  }

  function pick(surface) {
    const set = SETS[surface].filter((n) => F.buffers[n]);
    if (!set.length) return null;
    let n = set[Math.floor(Math.random() * set.length)];
    if (set.length > 1 && n === F.lastClip[surface]) n = set[(set.indexOf(n) + 1 + Math.floor(Math.random() * (set.length - 1))) % set.length];
    F.lastClip[surface] = n;
    return n;
  }

  function play(surface, speed) {
    if (!ctx || ctx.state !== 'running') return false;
    const n = pick(surface); if (!n) return false;
    const t = TUNE[surface];
    const src = ctx.createBufferSource(); src.buffer = F.buffers[n];
    src.playbackRate.value = 0.94 + Math.random() * 0.12;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = t.lp[0] + Math.random() * (t.lp[1] - t.lp[0]); lp.Q.value = 0.6;
    const g = ctx.createGain();
    const run = Math.max(0, Math.min(1, (speed - 2.1) / 2.1));
    g.gain.value = t.gain * (0.88 + Math.random() * 0.24) * (0.92 + 0.16 * run);
    let node = src; src.connect(lp); node = lp;
    if (ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = F.foot * (0.08 + Math.random() * 0.08); node.connect(p); node = p; }
    node.connect(g); g.connect(master);
    src.start(0);
    F.foot = -F.foot;
    F.steps++; F.surface = surface;
    F.log.push({ t: +performance.now().toFixed(0), surface, clip: n, rate: +src.playbackRate.value.toFixed(3), gain: +g.gain.value.toFixed(3), speed: +speed.toFixed(2) });
    if (F.log.length > 200) F.log.shift();
    return true;
  }
  F.play = play;

  let px = player.x, pz = player.z, lastMoveAt = -1e9, clock = 0;
  F.update = (dt, dlg) => {
    if (!F.enabled) { F.dist = 0; return; }
    clock += dt;
    const x = player.x, z = player.z;
    const d = Math.hypot(x - px, z - pz); px = x; pz = z;
    const blocked = !!dlg || !player.alive || player.locked || player.dodging || !!window.__introActive || document.hidden;
    if (blocked || d > 1.5) { F.dist = 0; return; }          // teleports / respawns never count as steps
    if (d < 0.0005) { if (clock - lastMoveAt > 0.25) F.dist = 0; return; }   // standing still: reset after a short pause
    lastMoveAt = clock;
    const speed = d / Math.max(dt, 1e-3);
    const run = Math.max(0, Math.min(1, (speed - 2.1) / 2.1));
    F.stride = 1.45 + 0.2 * run;
    F.dist += d;
    if (F.dist >= F.stride) {
      F.dist -= F.stride;
      if (F.dist > F.stride) F.dist = 0;
      if (!ctx) ensureCtx();
      if (!loading) load();
      play(surfaceAt(x, z, isOpenWorld), speed);
    }
  };
  F.debug = () => ({ state: F.state, ctx: ctx && ctx.state, loaded: F.loaded, failed: F.failed, steps: F.steps, surface: F.surface, stride: +F.stride.toFixed(2), master: master && master.gain.value, last: F.log.slice(-6), error: F.error });
  // Preload shortly after boot (decode does not need the context to be running).
  setTimeout(() => { try { load(); } catch (e) { F.error = String(e); } }, 800);
  return F;
}
