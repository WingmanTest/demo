// Still Here zone-based ambient soundscapes + subtle WebAudio SFX (open world + prologue).
// Shares the music AudioContext + first-tap iPhone Safari unlock (same pattern as footsteps.js and voice.js).
// Respects ?sfx=0, ?music=0, document.hidden suspend/resume, and a persistent mute toggle (sh_audio_mute_v1).
// Procedural ambience bed + WebAudio SFX, touch-only (no keyboard listeners).
// Recorded CC0 sounds (assets/audio/recorded/*.m4a, see README there) replace the synthesized loot, coin, level-up and
// quest tones, back up the combat hits while the combat sample bank is unavailable, add enemy aggro growls and menu
// clicks, and layer a recorded ambience bed under the procedural one. If a recording fails to load, the old tone plays.
import { bus } from 'sh/events';
import { zoneAt } from 'sh/openworld_data';

const MUTE_KEY = 'sh_audio_mute_v1';
const TOWNS = [
  { name: 'Corrick', x: -650, z: 1150, r: 58 },
  { name: 'Old Colony Garrison', x: 1120, z: 920, r: 62 },
  { name: 'Burned Capital', x: -550, z: 100, r: 65 },
  { name: 'Hobble', x: 1050, z: -220, r: 55 },
  { name: 'Ruined Ostrand', x: -1350, z: -1380, r: 65 },
  { name: 'Cullow', x: 120, z: -1750, r: 55 },
];

const PROFILES = {
  town:     { lp: 280, bp: 210, q: 0.9, gain: 0.026, lfoHz: 0.07, lfoAmt: 35 },
  wilds:    { lp: 640, bp: 390, q: 1.1, gain: 0.042, lfoHz: 0.11, lfoAmt: 85 },
  bog:      { lp: 460, bp: 285, q: 1.3, gain: 0.038, lfoHz: 0.09, lfoAmt: 60 },
  prologue: { lp: 340, bp: 240, q: 1.0, gain: 0.024, lfoHz: 0.08, lfoAmt: 40 },
};

function readMute() { try { return localStorage.getItem(MUTE_KEY) === '1'; } catch (e) { return false; } }
function writeMute(v) { try { localStorage.setItem(MUTE_KEY, v ? '1' : '0'); } catch (e) {} }

export function createAudioSfx({ music, footsteps, player, isOpenWorld, qs }) {
  const disabled = !!(qs && (qs.get('sfx') === '0' || qs.get('music') === '0'));
  const A = {
    enabled: !disabled,
    muted: readMute(),
    state: disabled ? 'off' : 'waiting',
    profile: isOpenWorld ? 'wilds' : 'prologue',
    ctx: null,
    played: 0,
    lastSfx: null,
    error: null,
  };
  if (!A.enabled) {
    return {
      ...A,
      update() {},
      play() {},
      setMuted() {},
      toggleMute() { return true; },
      debug: () => ({ state: A.state, muted: A.muted, profile: A.profile, played: A.played, lastSfx: A.lastSfx }),
    };
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) {
    A.state = 'unsupported';
    return {
      ...A,
      update() {},
      play() {},
      setMuted() {},
      toggleMute() { return true; },
      debug: () => ({ state: A.state, muted: A.muted, profile: A.profile, played: A.played, lastSfx: A.lastSfx }),
    };
  }

  let ctx = null, master = null, ambGain = null, ambBp = null, ambLp = null, ambLfo = null, ambLfoGain = null, ambStarted = false, noiseBuf = null;
  let lastCoin = null, envT = 0;

  // ---------- recorded CC0 samples ----------
  const SAMPLE_DIR = './assets/audio/recorded/';
  const SAMPLE_FILES = ['loot_drop', 'loot_pickup_1', 'coin_1', 'coin_2', 'level_up', 'quest_complete', 'ui_click',
    'aggro_1', 'aggro_2', 'aggro_3', 'hit_1', 'hit_2', 'player_hit', 'amb_dark', 'amb_dungeon', 'amb_bog'];
  // kind -> takes, gain, playback-rate jitter
  const SAMPLE_KINDS = {
    lootDrop:      { takes: ['loot_drop'], gain: 0.55 },
    lootPickup:    { takes: ['loot_pickup_1'], gain: 0.5 },
    coin:          { takes: ['coin_1', 'coin_2'], gain: 0.42, jitter: 0.05 },
    levelUp:       { takes: ['level_up'], gain: 0.62 },
    questComplete: { takes: ['quest_complete'], gain: 0.55 },
    uiClick:       { takes: ['ui_click'], gain: 0.22, jitter: 0.04 },
    aggro:         { takes: ['aggro_1', 'aggro_2', 'aggro_3'], gain: 0.34, jitter: 0.07 },
    hit:           { takes: ['hit_1', 'hit_2'], gain: 0.5, jitter: 0.06 },
    playerHit:     { takes: ['player_hit'], gain: 0.55, jitter: 0.06 },
  };
  // Recorded ambience bed per profile, layered under the procedural ambience. Kept subtle.
  const BEDS = {
    // Dec 23, 2026: user said the recorded beds interfered with the background music, so each bed is ~30% of its first level.
    wilds:    { file: 'amb_dark', gain: 0.06 },
    town:     { file: 'amb_dark', gain: 0.04 },
    bog:      { file: 'amb_bog', gain: 0.066 },
    prologue: { file: 'amb_dungeon', gain: 0.054 },
  };
  const samples = {};
  const takeCursor = {};
  let samplesRequested = false, sampleFails = 0, bedsStarted = false, bedProfile = null;
  const bedNodes = {};   // file -> { src, gain }
  const decode = (ab, c) => new Promise((res, rej) => { const p = c.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });

  function loadSamples() {
    if (samplesRequested || !ctx) return;
    samplesRequested = true;
    for (const name of SAMPLE_FILES) {
      fetch(SAMPLE_DIR + name + '.m4a?v=1sfx')
        .then((r) => { if (!r.ok) throw new Error(name + ' ' + r.status); return r.arrayBuffer(); })
        .then((ab) => decode(ab, ctx))
        .then((buf) => { samples[name] = buf; if (name.indexOf('amb_') === 0) startBeds(); })
        .catch(() => { sampleFails++; });
    }
  }

  function playSample(kind, opts) {
    const def = SAMPLE_KINDS[kind];
    if (!def || !ctx || !master) return false;
    const avail = def.takes.filter((n) => samples[n]);
    if (!avail.length) return false;
    const i = takeCursor[kind] || 0;
    takeCursor[kind] = (i + 1) % avail.length;
    try {
      const src = ctx.createBufferSource();
      src.buffer = samples[avail[i % avail.length]];
      if (def.jitter) src.playbackRate.value = 1 + (Math.random() * 2 - 1) * def.jitter;
      const g = ctx.createGain();
      let gain = def.gain * (opts.gainMul || 1);
      if (kind === 'hit' && opts.crit) gain *= 1.25;
      g.gain.value = gain;
      src.connect(g);
      const panner = (opts.pan && ctx.createStereoPanner) ? ctx.createStereoPanner() : null;
      if (panner) { panner.pan.value = Math.max(-0.7, Math.min(0.7, opts.pan)); g.connect(panner); panner.connect(master); }
      else g.connect(master);
      src.onended = () => { try { src.disconnect(); g.disconnect(); if (panner) panner.disconnect(); } catch (e) {} };
      src.start(ctx.currentTime + (opts.delay || 0));
      A.lastSfx = kind + ':sample';
      return true;
    } catch (e) { return false; }
  }

  function playCreature(kind, e, minGap) {
    if (!e || !player) { play(kind, { minGap }); return; }
    const dx = e.x - player.x, dz = e.z - player.z, d = Math.hypot(dx, dz);
    if (d > 26) return;
    play(kind, { minGap, gainMul: Math.max(0.25, Math.min(1, (26 - d) / 18)), pan: dx / Math.max(1, d) * 0.6 });
  }

  function startBeds() {
    if (!ctx || ctx.state !== 'running' || !master) return;
    for (const file of ['amb_dark', 'amb_dungeon', 'amb_bog']) {
      if (bedNodes[file] || !samples[file]) continue;
      try {
        const src = ctx.createBufferSource();
        src.buffer = samples[file];
        src.loop = true;
        const gain = ctx.createGain();
        gain.gain.value = 0.0001;
        src.connect(gain);
        gain.connect(master);
        src.start(0, Math.random() * Math.max(0, samples[file].duration - 0.1));
        bedNodes[file] = { src, gain };
        bedsStarted = true;
      } catch (e) {}
    }
    if (bedsStarted) setBedProfile(A.profile, true);
  }

  function setBedProfile(profile, immediate) {
    if (!bedsStarted || !ctx) return;
    const want = BEDS[profile] || BEDS.wilds;
    const t = ctx.currentTime;
    for (const file of Object.keys(bedNodes)) {
      const target = file === want.file ? want.gain : 0.0001;
      const g = bedNodes[file].gain.gain;
      g.cancelScheduledValues(t);
      if (immediate) g.setValueAtTime(Math.max(0.0001, g.value), t);
      g.setTargetAtTime(target, t, 1.2);
    }
    bedProfile = profile;
  }

  function makeNoiseBuffer(c) {
    const len = c.sampleRate * 3;
    const buf = c.createBuffer(1, len, c.sampleRate);
    const out = buf.getChannelData(0);
    // Soft pink-ish noise (Paul Kellet's 3-pole approximation) for natural moor wind
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.0990460;
      b1 = 0.96300 * b1 + w * 0.2965164;
      b2 = 0.57000 * b2 + w * 1.0526913;
      out[i] = (b0 + b1 + b2 + w * 0.1848) * 0.14;
    }
    return buf;
  }

  function ensureCtx() {
    if (ctx) return ctx;
    if (music && music.ctx) ctx = music.ctx;
    else { try { ctx = new AC(); } catch (e) { A.error = String(e); return null; } }
    A.ctx = ctx;
    master = ctx.createGain();
    master.gain.value = A.muted ? 0 : 1;
    master.connect(ctx.destination);
    noiseBuf = makeNoiseBuffer(ctx);
    return ctx;
  }

  function startAmbience() {
    if (ambStarted || !ctx || ctx.state !== 'running') return;
    try {
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      src.loop = true;

      ambBp = ctx.createBiquadFilter();
      ambBp.type = 'bandpass';
      ambBp.frequency.value = PROFILES[A.profile].bp;
      ambBp.Q.value = PROFILES[A.profile].q;

      ambLp = ctx.createBiquadFilter();
      ambLp.type = 'lowpass';
      ambLp.frequency.value = PROFILES[A.profile].lp;

      ambGain = ctx.createGain();
      ambGain.gain.setValueAtTime(0.0001, ctx.currentTime);
      ambGain.gain.linearRampToValueAtTime(PROFILES[A.profile].gain, ctx.currentTime + 1.8);

      ambLfo = ctx.createOscillator();
      ambLfo.type = 'sine';
      ambLfo.frequency.value = PROFILES[A.profile].lfoHz;
      ambLfoGain = ctx.createGain();
      ambLfoGain.gain.value = PROFILES[A.profile].lfoAmt;
      ambLfo.connect(ambLfoGain);
      ambLfoGain.connect(ambBp.frequency);

      src.connect(ambBp);
      ambBp.connect(ambLp);
      ambLp.connect(ambGain);
      ambGain.connect(master);

      src.start();
      ambLfo.start();
      ambStarted = true;
      A.state = 'ready';
      startBeds();
    } catch (e) {
      A.error = String(e);
    }
  }

  function applyMuteToAll() {
    if (master && ctx) {
      const t = ctx.currentTime;
      master.gain.cancelScheduledValues(t);
      master.gain.setTargetAtTime(A.muted ? 0 : 1, t, 0.04);
    }
    if (music && music.duck && music.ctx) {
      const t = music.ctx.currentTime;
      music.duck.gain.cancelScheduledValues(t);
      music.duck.gain.setTargetAtTime(A.muted ? 0 : 1, t, 0.06);
    }
    if (footsteps) footsteps.enabled = !disabled && !A.muted;
  }

  function setMuted(m) {
    A.muted = !!m;
    writeMute(A.muted);
    applyMuteToAll();
    try { bus.emit('audio:mute', { muted: A.muted }); } catch (e) {}
  }

  function toggleMute() {
    setMuted(!A.muted);
    return A.muted;
  }

  function unlock() {
    const c = ensureCtx();
    if (!c) return;
    loadSamples();
    if (c.state === 'suspended') c.resume().then(() => { applyMuteToAll(); startAmbience(); startBeds(); }).catch(() => {});
    else { applyMuteToAll(); startAmbience(); startBeds(); }
  }

  const EV = ['pointerdown', 'touchend', 'mousedown', 'click'];
  function onGesture() {
    unlock();
    if (ambStarted && ctx && ctx.state === 'running') {
      for (const e of EV) window.removeEventListener(e, onGesture, true);
    }
  }
  for (const e of EV) window.addEventListener(e, onGesture, { capture: true, passive: true });

  // ---------- procedural SFX primitives ----------
  function tone(freq, dur, { type = 'triangle', gain = 0.08, delay = 0, endFreq = null, lp = 4200 } = {}) {
    if (!ctx || ctx.state !== 'running' || A.muted || !master) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const flt = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), t + dur);
    flt.type = 'lowpass';
    flt.frequency.value = lp;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.014, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(flt); flt.connect(g); g.connect(master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  function noiseBurst(dur, { bp = 900, q = 1.2, gain = 0.08, delay = 0, endBp = null } = {}) {
    if (!ctx || ctx.state !== 'running' || A.muted || !master || !noiseBuf) return;
    const t = ctx.currentTime + delay;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const flt = ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(bp, t);
    if (endBp) flt.frequency.exponentialRampToValueAtTime(Math.max(80, endBp), t + dur);
    flt.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.min(0.01, dur * 0.2));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt); flt.connect(g); g.connect(master);
    src.start(t, Math.random() * 1.5, dur + 0.02);
  }

  const lastAt = new Map();
  function play(kind, opts = {}) {
    // Retain procedural combat as a fallback while the sampled bank loads or if it fails.
    if ((kind === 'skillCast' || kind === 'hit' || kind === 'playerHit') &&
        window.__game?.combatFX?.audio?.state === 'ready') return;
    if (!A.enabled || A.muted) return;
    if (!ctx || ctx.state !== 'running') return;
    const now = performance.now();
    if (now - (lastAt.get(kind) || 0) < (opts.minGap || 45)) return;
    lastAt.set(kind, now);
    A.played++;
    A.lastSfx = kind;
    if (playSample(kind, opts)) return;

    switch (kind) {
      case 'skillCast':
        if (opts.heal) {
          tone(392, 0.22, { type: 'sine', gain: 0.06, endFreq: 523 });
          tone(587, 0.26, { type: 'triangle', gain: 0.045, delay: 0.06 });
        } else {
          noiseBurst(0.16, { bp: 1400, endBp: 420, q: 1.0, gain: 0.09 });
          tone(220, 0.14, { type: 'triangle', gain: 0.055, endFreq: 135 });
        }
        break;
      case 'hit':
        noiseBurst(0.075, { bp: opts.crit ? 1900 : 1200, q: 1.1, gain: opts.crit ? 0.11 : 0.075 });
        tone(opts.crit ? 195 : 145, 0.09, { type: 'triangle', gain: opts.crit ? 0.095 : 0.07, endFreq: 68 });
        if (opts.crit) tone(740, 0.11, { type: 'sine', gain: 0.045, delay: 0.015, endFreq: 580 });
        break;
      case 'playerHit':
        tone(110, 0.13, { type: 'sine', gain: 0.085, endFreq: 54 });
        noiseBurst(0.09, { bp: 460, q: 0.9, gain: 0.06 });
        break;
      case 'lootDrop':
        tone(155, 0.09, { type: 'sine', gain: 0.055, endFreq: 95 });
        tone(2650, 0.07, { type: 'sine', gain: 0.028, delay: 0.035, lp: 5000 });
        break;
      case 'lootPickup':
        tone(440, 0.11, { type: 'triangle', gain: 0.055 });
        tone(659.25, 0.15, { type: 'triangle', gain: 0.055, delay: 0.055 });
        break;
      case 'coin':
        tone(2520, 0.08, { type: 'sine', gain: 0.035, lp: 5200 });
        tone(3380, 0.09, { type: 'sine', gain: 0.028, delay: 0.04, lp: 5600 });
        break;
      case 'levelUp':
        tone(293.66, 0.30, { type: 'triangle', gain: 0.075 });
        tone(440.00, 0.34, { type: 'triangle', gain: 0.075, delay: 0.12 });
        tone(587.33, 0.52, { type: 'triangle', gain: 0.085, delay: 0.25 });
        tone(880.00, 0.48, { type: 'sine', gain: 0.035, delay: 0.27 });
        break;
      case 'questComplete':
        tone(220.00, 0.28, { type: 'triangle', gain: 0.07 });
        tone(329.63, 0.44, { type: 'triangle', gain: 0.075, delay: 0.14 });
        break;
      case 'whisper':
        tone(659.25, 0.18, { type: 'sine', gain: 0.05 });
        break;
      case 'invite':
        tone(523.25, 0.15, { type: 'sine', gain: 0.055 });
        tone(783.99, 0.22, { type: 'sine', gain: 0.055, delay: 0.11 });
        break;
      default: break;
    }
  }

  // ---------- wire to existing game event bus ----------
  bus.on('owCombat:skillCast', (d) => play('skillCast', { heal: d && d.skill && (d.skill.targetType === 'self' || d.skill.targetType === 'ally' || d.skill.targetType === 'allies_aoe') }));
  bus.on('owCombat:hit', (d) => play('hit', { crit: !!(d && d.isCrit) }));
  bus.on('owCombat:playerHit', () => play('playerHit'));
  bus.on('playerHit', () => play('playerHit'));
  bus.on('owCombat:lootDrop', () => play('lootDrop'));
  bus.on('owCombat:loot', (d) => {
    play('lootPickup');
    if (d && d.copper > 0) setTimeout(() => play('coin'), 80);
  });
  bus.on('rpg:levelup', () => play('levelUp', { minGap: 300 }));
  bus.on('rpg:change', (snap) => {
    if (!snap || typeof snap.copper !== 'number') return;
    if (lastCoin !== null && snap.copper > lastCoin) play('coin', { minGap: 180 });
    lastCoin = snap.copper;
  });
  bus.on('story:stage', () => play('questComplete', { minGap: 250 }));
  bus.on('social:whisper', () => play('whisper', { minGap: 250 }));
  bus.on('social:invite', () => play('invite', { minGap: 300 }));
  bus.on('corrickFill:questDone', () => play('questComplete', { minGap: 250 }));
  // Enemy aggro: open-world enemies starting a chase, and prologue dead rising.
  bus.on('owCombat:aggro', (d) => playCreature('aggro', d && d.enemy, 1400));
  bus.on('foeWoke', (d) => playCreature('aggro', d && d.foe, 1800));

  // Menu / HUD button clicks (sound only; no UI change).
  const CLICKABLE = 'button, [role="button"], [role="tab"], .tab, .btn, summary';
  window.addEventListener('pointerdown', (e) => {
    const t = e.target;
    if (!t || !t.closest || e.button > 0) return;
    const el = t.closest(CLICKABLE);
    if (!el || el.disabled || el.getAttribute('aria-disabled') === 'true') return;
    play('uiClick', { minGap: 50 });
  }, { capture: true, passive: true });

  function detectProfile() {
    if (!isOpenWorld || !player) return 'prologue';
    for (const t of TOWNS) {
      if (Math.hypot(player.x - t.x, player.z - t.z) <= t.r) return 'town';
    }
    const z = zoneAt(player.x, player.z);
    if (z && z.id === 'Z2') return 'bog';
    return 'wilds';
  }

  function update(dt) {
    if (!A.enabled) return;
    if (ctx && ctx.state === 'running' && !ambStarted) startAmbience();
    if (ctx && ctx.state === 'running' && samplesRequested && !bedsStarted && samples.amb_dark) startBeds();
    envT += dt;
    if (envT < 0.75) return;
    envT = 0;
    const next = detectProfile();
    if (next !== A.profile) {
      A.profile = next;
      if (ambStarted && ctx && ctx.state === 'running') {
        const p = PROFILES[next] || PROFILES.wilds;
        const t = ctx.currentTime;
        ambBp.frequency.setTargetAtTime(p.bp, t, 0.7);
        ambBp.Q.setTargetAtTime(p.q, t, 0.7);
        ambLp.frequency.setTargetAtTime(p.lp, t, 0.7);
        ambGain.gain.setTargetAtTime(p.gain, t, 0.8);
        ambLfo.frequency.setTargetAtTime(p.lfoHz, t, 0.7);
        ambLfoGain.gain.setTargetAtTime(p.lfoAmt, t, 0.7);
      }
      setBedProfile(next);
    }
  }

  return {
    get enabled() { return A.enabled; },
    get muted() { return A.muted; },
    get state() { return A.state; },
    get profile() { return A.profile; },
    update,
    play,
    setMuted,
    toggleMute,
    debug: () => ({
      state: A.state,
      muted: A.muted,
      profile: A.profile,
      ctxState: ctx ? ctx.state : 'none',
      ambStarted,
      samples: { loaded: Object.keys(samples).length, failed: sampleFails, bedsStarted, bed: bedProfile },
      played: A.played,
      lastSfx: A.lastSfx,
      error: A.error,
    }),
  };
}
