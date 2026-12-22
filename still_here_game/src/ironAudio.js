import { cues } from './ironBank.js?v=2';

// A separate bus below the speech duck. Music owns gesture unlock and app suspension.
export function mixer(ctx, sink, bank) {
  const volume = ctx.createGain(),
    limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -9;
  limiter.knee.value = 8;
  limiter.ratio.value = 6;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.14;
  limiter.connect(volume);
  volume.connect(sink);
  // Each category cycles independently. No gameplay random numbers are consumed.
  const cursor = Object.create(null);
  let active = 0;
  function play(name, gain = 1, rate = 1, pan = 0, at = ctx.currentTime) {
    if (active >= 12 || !Object.hasOwn(cues, name)) return false;
    const takes = cues[name];
    const index = cursor[name] || 0;
    cursor[name] = (index + 1) % takes.length;
    const [offset, duration] = takes[index];
    const source = ctx.createBufferSource(),
      amp = ctx.createGain();
    source.buffer = bank;
    source.playbackRate.value = rate;
    amp.gain.value = gain;
    source.connect(amp);
    const stereo = ctx.createStereoPanner?.();
    if (stereo) {
      stereo.pan.value = pan;
      amp.connect(stereo);
      stereo.connect(limiter);
    } else amp.connect(limiter);
    source.onended = () => {
      active--;
      source.disconnect();
      amp.disconnect();
      stereo?.disconnect();
    };
    source.start(at, offset);
    source.stop(at + duration / rate);
    active++;
    return true;
  }
  return {
    play,
    get voices() {
      return active;
    },
    setVolume(v) {
      if (Number.isFinite(v)) volume.gain.setTargetAtTime(Math.min(1, Math.max(0, v)), ctx.currentTime, 0.02);
    },
  };
}

export function ironAudio(music, qs) {
  const ctx = music.ctx;
  const api = { state: 'off', play: () => false };
  if (!ctx || qs.get('sfx') === '0') return api;
  api.state = 'loading';
  api.ready = (async () => {
    try {
      const response = await fetch('./assets/audio/iron.wav?v=2');
      if (!response.ok) throw Error('iron.wav ' + response.status);
      const bank = await ctx.decodeAudioData(await response.arrayBuffer());
      const mix = mixer(ctx, music.duck || ctx.destination, bank);
      api.setVolume = mix.setVolume;
      api.play = (...args) => {
        if (window.__game?.sfx?.muted || document.hidden || window.__introActive || ctx.state !== 'running') return false;
        return mix.play(...args);
      };
      api.state = 'ready';
      return true;
    } catch (err) {
      api.state = 'unavailable';
      console.warn('[combat audio]', err);
      return false;
    }
  })();
  return api;
}
