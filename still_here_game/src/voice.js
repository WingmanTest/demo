// v16: prologue quest giver voice (Homesteader intro). Web Audio, shares the music AudioContext and its first-tap unlock.
// - assets/audio/qg_intro.m4a (AAC mono 80 kbps) + .mp3 fallback, same pattern as music.js.
// - The VOICE file is quiet (about -33 LUFS vs the music at -14.5), so it plays through a gain of VOICE_GAIN (~+12 dB).
// - While he speaks the music is ducked to DUCK (40%) of its level through music.duck, then restored.
// - Muted by ?music=0 or ?voice=0. If there is no running context or the file failed to decode, play() returns null and the
//   caller falls back to timed auto-advance on the same cues.
const FILES = ['./assets/audio/qg_intro.m4a?v=16', './assets/audio/qg_intro.mp3?v=16'];
const VOICE_GAIN = 4.0, DUCK = 0.4;

export function initVoice(music, qs) {
  const V = { enabled: qs.get('music') !== '0' && qs.get('voice') !== '0', buffer: null, file: null, state: 'off', error: null, playing: false, mode: null };
  if (!V.enabled) { V.state = 'muted'; return V; }
  const decode = (ab, c) => new Promise((res, rej) => { const p = c.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
  V.state = 'loading';
  V.ready = (async () => {
    for (const f of FILES) {
      try {
        const r = await fetch(f); if (!r.ok) throw new Error(f + ' ' + r.status);
        const ab = await r.arrayBuffer(); const OC = window.OfflineAudioContext || window.webkitOfflineAudioContext; let b = null;
        if (OC) { try { b = await decode(ab, new OC(1, 1, 48000)); } catch (e) { b = null; } }
        if (!b && music.ctx) b = await decode(ab, music.ctx);
        if (!b) throw new Error('decode failed');
        V.buffer = b; V.file = f; V.state = 'ready'; return;
      } catch (e) { V.error = String(e && e.message || e); }
    }
    V.state = 'failed';
  })();

  function ramp(param, ctx, to, tc) { const now = ctx.currentTime; param.cancelScheduledValues(now); param.setTargetAtTime(to, now, tc); }
  V.duckMusic = (on) => { const d = music.duck, ctx = music.ctx; if (d && ctx) ramp(d.gain, ctx, on ? DUCK : 1, on ? 0.12 : 0.4); };

  // Resolves to a handle { time(), seek(t), stop(), ended, duration } or null if the voice cannot play (caller uses timed cues).
  V.play = async () => {
    if (!V.buffer) { try { await Promise.race([V.ready, new Promise((r) => setTimeout(r, 1500))]); } catch (e) {} }
    const ctx = music.ctx;
    if (!V.buffer || !ctx) { V.mode = 'timed'; return null; }
    if (ctx.state !== 'running') { try { const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) {} await new Promise((r) => setTimeout(r, 60)); }
    if (ctx.state !== 'running') { V.mode = 'timed'; return null; }
    const g = ctx.createGain(); g.gain.value = VOICE_GAIN; g.connect(ctx.destination);
    const H = { ended: false, duration: V.buffer.duration, src: null, gen: 0, base: 0, t0: 0, stopped: false };
    const startAt = (off) => {
      if (H.src) { const old = H.src; H.src = null; try { old.onended = null; old.stop(); } catch (e) {} }
      const s = ctx.createBufferSource(); s.buffer = V.buffer; s.connect(g);
      const gen = ++H.gen; H.src = s; H.base = off; H.t0 = ctx.currentTime + 0.02;
      s.onended = () => { if (gen === H.gen && !H.stopped) { H.ended = true; V.playing = false; } };
      s.start(H.t0, off);
    };
    H.time = () => H.ended ? H.duration : Math.min(H.duration, H.base + Math.max(0, ctx.currentTime - H.t0));
    H.seek = (t) => { if (H.stopped) return; if (t >= H.duration - 0.05) { H.stop(); H.ended = true; return; } H.ended = false; startAt(Math.max(0, t)); };
    H.stop = () => { if (H.stopped) return; H.stopped = true; H.gen++; if (H.src) { try { H.src.onended = null; H.src.stop(); } catch (e) {} H.src = null; } V.playing = false; };
    startAt(0); V.playing = true; V.mode = 'voice';
    return H;
  };
  V.debug = () => ({ state: V.state, mode: V.mode, file: V.file, playing: V.playing, dur: V.buffer && +V.buffer.duration.toFixed(2), duck: music.duck && +music.duck.gain.value.toFixed(3), error: V.error });
  return V;
}
