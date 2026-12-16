// v15: ambient walking music "Gothic Lullaby". Lightweight Web Audio loop.
// - iOS unlock: the AudioContext is created/resumed and a silent buffer is played inside the first user gesture
//   (pointerdown / touchend / click / keydown, capture phase, so it works on any tap including HUD buttons).
// - Gapless loop: two alternating AudioBufferSourceNodes; the next one starts XFADE s before the current one ends,
//   with equal-power gain ramps, which hides the track's fade-out at the end.
// - Master gain fades in over ~3 s to VOL (modest, leaves headroom for future SFX).
// - visibilitychange: suspend the context when hidden, resume when visible.
// - ?music=0 disables it entirely (nothing is downloaded).
const VOL = 0.4, XFADE = 3.5, FADE_IN = 3;
const FILES = ['./assets/audio/gothic_lullaby.m4a?v=17', './assets/audio/gothic_lullaby.mp3?v=17'];

export function initMusic(qs) {
  const M = { enabled: qs.get('music') !== '0', state: 'off', ctx: null, buffer: null, file: null, unlocked: false, started: false, loops: 0, error: null };
  if (!M.enabled) { M.state = 'muted'; return M; }
  M.hold = !!window.__introActive; // v17: intro video is up, don't start the game music yet (unlock on taps still works)
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) { M.state = 'unsupported'; return M; }
  let ctx, master, loading = null, nextTime = 0, timer = 0, first = true, hidden = false;

  const decode = function (ab, c) { c = c || ctx; return new Promise((res, rej) => { const p = c.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); }); };
  function load() {
    if (loading) return loading;
    loading = (async () => {
      for (const f of FILES) {
        try {
          const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status);
          const ab = await r.arrayBuffer(); const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; let b = null;
          if (OC) { try { b = await decode.call(null, ab, new OC(2, 1, 48000)); } catch (e) { b = null; } }
          M.buffer = b || await decode(ab); M.file = f; M.state = M.started ? M.state : 'ready'; return;
        } catch (e) { M.error = String(e && e.message || e); }
      }
      M.state = 'failed';
    })();
    return loading;
  }

  // schedule one pass starting at t; fadeIn = crossfade in at the loop seam
  function schedule(t, fadeIn) {
    const buf = M.buffer, D = buf.duration, xf = Math.min(XFADE, D / 3);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const g = ctx.createGain(); src.connect(g); g.connect(master);
    if (fadeIn) { g.gain.setValueAtTime(0, t); g.gain.setValueCurveAtTime(equalPower(true), t, xf); }
    else g.gain.setValueAtTime(1, t);
    const nx = t + D - xf;
    g.gain.setValueAtTime(1, nx); g.gain.setValueCurveAtTime(equalPower(false), nx, xf);
    src.start(t); src.stop(t + D + 0.05);
    M.loops++;
    nextTime = nx;
    // wake up a little before the next seam to queue the following pass (audio clock keeps time; timer only queues)
    clearTimeout(timer);
    timer = setTimeout(queueNext, Math.max(0, (nx - ctx.currentTime - 2) * 1000));
  }
  function queueNext() {
    if (!M.buffer) return;
    if (nextTime > ctx.currentTime - 0.01) schedule(nextTime, true);
    else { // timer fired very late (e.g. long background stall): restart cleanly from now
      nextTime = ctx.currentTime + 0.05; schedule(nextTime, true);
    }
  }
  const curves = {};
  function equalPower(up) {
    const k = up ? 'u' : 'd'; if (curves[k]) return curves[k];
    const n = 64, a = new Float32Array(n);
    for (let i = 0; i < n; i++) { const x = i / (n - 1); a[i] = up ? Math.sin(x * Math.PI / 2) : Math.cos(x * Math.PI / 2); }
    return (curves[k] = a);
  }

  function maybeStart() {
    if (M.hold) return; // v17: held while the intro video is showing; released when it fades into the game
    if (!M.unlocked || !M.buffer || ctx.state !== 'running') return;
    if (!M.started) {
      M.started = true;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now); master.gain.setValueAtTime(0.0001, now);
      master.gain.linearRampToValueAtTime(VOL, now + FADE_IN);
      schedule(now + 0.05, false); first = false;
      M.state = 'playing';
    } else if (M.state !== 'playing') M.state = 'playing';
  }

  function unlock() {
    try {
      if (!ctx) setup();
      // silent buffer inside the gesture: required by older iOS to unlock Web Audio
      const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0);
      const p = ctx.resume(); if (p && p.then) p.then(() => { M.unlocked = true; maybeStart(); }, () => {});
      M.unlocked = true;
      if (M.state === 'waiting') M.state = 'unlocked';
      load().then(maybeStart);
      maybeStart();
      if (M.started && ctx.state === 'running') removeUnlock();
    } catch (e) { M.error = String(e); }
  }
  const EV = ['pointerdown', 'touchend', 'mousedown', 'click', 'keydown'];
  function removeUnlock() { for (const e of EV) window.removeEventListener(e, onGesture, true); }
  // keep listeners until playback actually started (a gesture can arrive before decode finishes)
  function onGesture() { unlock(); if (M.started) removeUnlock(); }

  function setup() {
    ctx = M.ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0;
    const duck = ctx.createGain(); duck.gain.value = 1; master.connect(duck); duck.connect(ctx.destination); M.duck = duck; // v16: voice-over ducking
    M.master = master;
    ctx.onstatechange = () => { M.ctxState = ctx.state; if (ctx.state === 'running') maybeStart(); };
  }

  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) { hidden = true; ctx.suspend().catch(() => {}); if (M.started) M.state = 'suspended'; }
    else if (hidden) { hidden = false; if (M.unlocked) ctx.resume().then(() => { if (M.started) M.state = 'playing'; maybeStart(); }).catch(() => {}); }
  });

  try { setup(); } catch (e) { M.state = 'unsupported'; M.error = String(e); return M; }
  window.__introReleaseMusic = () => { M.hold = false; maybeStart(); }; // v17: called by the intro when it leaves
  M.state = 'waiting';
  for (const e of EV) window.addEventListener(e, onGesture, { capture: true, passive: true });
  load(); // preload so the track is decoded by the time the player taps
  M.debug = () => ({ state: M.state, ctx: ctx.state, file: M.file, started: M.started, loops: M.loops, t: +ctx.currentTime.toFixed(2), gain: +master.gain.value.toFixed(3), dur: M.buffer && +M.buffer.duration.toFixed(2), error: M.error });
  return M;
}
