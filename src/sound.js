const LairAudio = (() => {
  const STORAGE_KEY = 'jadefang_muted';
  const MASTER_GAIN = 0.52;
  const MAX_VOICES = 24;

  let ctx = null;
  let masterGain = null;
  let compressor = null;
  let sfxBus = null;
  let whiteBuf = null;
  let crackleBuf = null;
  let unlocked = false;
  let isMuted = readMuted();
  const activeVoices = new Set();

  function readMuted() {
    try {
      const v = globalThis.localStorage && globalThis.localStorage.getItem(STORAGE_KEY);
      return v === '1' || v === 'true';
    } catch (_) {
      return false;
    }
  }

  function writeMuted(next) {
    try {
      if (globalThis.localStorage) {
        globalThis.localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
      }
    } catch (_) {}
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  function jitter(val, pct) {
    return val * (1 + (Math.random() * 2 - 1) * pct);
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function buildNoiseBuffers(audioCtx) {
    const sr = audioCtx.sampleRate || 44100;
    const len = Math.floor(sr * 1.6);
    const wb = audioCtx.createBuffer(1, len, sr);
    const wd = wb.getChannelData(0);
    let prev = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      prev = (prev + 0.04 * white) / 1.04;
      wd[i] = white * 0.72 + prev * 1.4;
    }
    const cb = audioCtx.createBuffer(1, len, sr);
    const cd = cb.getChannelData(0);
    for (let i = 0; i < len; i++) {
      const r = Math.random();
      if (r > 0.992) {
        const amp = (0.35 + Math.random() * 0.65) * (Math.random() < 0.5 ? -1 : 1);
        cd[i] = amp;
        if (i + 1 < len) cd[i + 1] = amp * 0.45;
        if (i + 2 < len) cd[i + 2] = -amp * 0.18;
      }
    }
    whiteBuf = wb;
    crackleBuf = cb;
  }

  function makeSfxBus(audioCtx) {
    const bus = audioCtx.createGain();
    bus.gain.setValueAtTime(1, audioCtx.currentTime);
    bus.connect(compressor);
    return bus;
  }

  function ensureGraph() {
    if (ctx && ctx.state !== 'closed') return true;
    const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
    if (!Ctor) return false;
    try {
      ctx = new Ctor();
      masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(isMuted ? 0 : MASTER_GAIN, ctx.currentTime);

      compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-18, ctx.currentTime);
      compressor.knee.setValueAtTime(14, ctx.currentTime);
      compressor.ratio.setValueAtTime(6, ctx.currentTime);
      compressor.attack.setValueAtTime(0.003, ctx.currentTime);
      compressor.release.setValueAtTime(0.16, ctx.currentTime);

      sfxBus = makeSfxBus(ctx);
      compressor.connect(masterGain);
      masterGain.connect(ctx.destination);
      buildNoiseBuffers(ctx);
      return true;
    } catch (_) {
      ctx = null;
      masterGain = null;
      compressor = null;
      sfxBus = null;
      return false;
    }
  }

  function unlock() {
    if (!ensureGraph()) return;
    unlocked = true;
    try {
      if (masterGain && ctx.state !== 'closed') {
        masterGain.gain.setValueAtTime(isMuted ? 0 : MASTER_GAIN, ctx.currentTime);
      }
      if (ctx.state === 'suspended' && typeof ctx.resume === 'function') {
        const p = ctx.resume();
        if (p && typeof p.catch === 'function') {
          p.catch(() => {
            unlocked = false;
            stopAll();
          });
        }
      }
    } catch (_) {
      unlocked = false;
    }
  }

  function muted() {
    return isMuted;
  }

  function stopVoice(voice, immediate) {
    if (!voice || voice.stopped) return;
    voice.stopped = true;
    activeVoices.delete(voice);
    if (!ctx || ctx.state === 'closed') return;
    const now = ctx.currentTime;
    const cutAt = immediate ? now + 0.002 : now + 0.012;
    try {
      voice.gain.gain.cancelScheduledValues(now);
      voice.gain.gain.setValueAtTime(voice.gain.gain.value || 0, now);
      voice.gain.gain.linearRampToValueAtTime(0, cutAt);
    } catch (_) {}
    for (const node of voice.nodes) {
      try {
        node.stop(cutAt + 0.002);
      } catch (_) {}
    }
    setTimeout(() => {
      try {
        voice.gain.disconnect();
      } catch (_) {}
    }, immediate ? 8 : 24);
  }

  function stopAll() {
    const list = Array.from(activeVoices);
    for (const v of list) {
      stopVoice(v, isMuted);
    }
    activeVoices.clear();
    if (!ctx || ctx.state === 'closed' || !compressor) return;
    const oldBus = sfxBus;
    try {
      sfxBus = makeSfxBus(ctx);
      if (oldBus) {
        const now = ctx.currentTime;
        const cut = isMuted ? now + 0.002 : now + 0.012;
        oldBus.gain.cancelScheduledValues(now);
        oldBus.gain.setValueAtTime(oldBus.gain.value || 0, now);
        oldBus.gain.linearRampToValueAtTime(0, cut);
        setTimeout(() => {
          try {
            oldBus.disconnect();
          } catch (_) {}
        }, isMuted ? 8 : 24);
      }
    } catch (_) {}
  }

  function toggle() {
    isMuted = !isMuted;
    writeMuted(isMuted);
    if (ctx && ctx.state !== 'closed' && masterGain) {
      try {
        const now = ctx.currentTime;
        masterGain.gain.cancelScheduledValues(now);
        masterGain.gain.setValueAtTime(isMuted ? 0 : MASTER_GAIN, now);
      } catch (_) {}
    }
    if (isMuted) {
      stopAll();
    }
    return isMuted;
  }

  function createVoice() {
    if (!ctx || !sfxBus || ctx.state === 'closed') return null;
    if (activeVoices.size >= MAX_VOICES) {
      const oldest = activeVoices.values().next().value;
      if (oldest) stopVoice(oldest, true);
    }
    const g = ctx.createGain();
    g.gain.setValueAtTime(1, ctx.currentTime);
    g.connect(sfxBus);
    const voice = {
      gain: g,
      nodes: [],
      maxEnd: ctx.currentTime,
      tailNode: null,
      stopped: false
    };
    activeVoices.add(voice);
    return voice;
  }

  function sealVoice(voice) {
    if (!voice || !voice.tailNode) {
      activeVoices.delete(voice);
      return;
    }
    voice.tailNode.onended = () => {
      activeVoices.delete(voice);
      try {
        voice.gain.disconnect();
      } catch (_) {}
    };
  }

  function registerNode(voice, node, endTime) {
    voice.nodes.push(node);
    if (endTime >= voice.maxEnd) {
      voice.maxEnd = endTime;
      voice.tailNode = node;
    }
  }

  function env(param, t, attack, peak, decay, endVal) {
    const floor = 0.0001;
    const p = Math.max(floor, peak);
    const e = Math.max(floor, endVal || floor);
    param.setValueAtTime(floor, t);
    param.linearRampToValueAtTime(p, t + Math.max(0.002, attack));
    param.exponentialRampToValueAtTime(e, t + Math.max(0.002, attack) + Math.max(0.008, decay));
    param.setValueAtTime(0, t + Math.max(0.002, attack) + Math.max(0.008, decay) + 0.004);
    return t + Math.max(0.002, attack) + Math.max(0.008, decay) + 0.008;
  }

  function addOsc(voice, dest, opts) {
    const t = opts.t;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts.type || 'sine';
    const f0 = jitter(opts.f0, opts.j || 0.012);
    osc.frequency.setValueAtTime(Math.max(20, f0), t);
    if (opts.f1) {
      const f1 = jitter(opts.f1, opts.j || 0.012);
      if (opts.expFreq === false) {
        osc.frequency.linearRampToValueAtTime(Math.max(20, f1), t + (opts.sweepDur || opts.decay));
      } else {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + (opts.sweepDur || opts.decay));
      }
    }
    if (opts.detune) {
      osc.detune.setValueAtTime(opts.detune + rand(-4, 4), t);
    }
    const end = env(g.gain, t, opts.attack || 0.004, opts.peak || 0.15, opts.decay || 0.12, 0.0001);
    osc.connect(g);
    g.connect(dest);
    osc.start(t);
    osc.stop(end);
    registerNode(voice, osc, end);
    return osc;
  }

  function addNoise(voice, dest, opts) {
    const buf = opts.crackle ? crackleBuf : whiteBuf;
    if (!buf) return null;
    const t = opts.t;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = opts.filterType || 'bandpass';
    const fq0 = jitter(opts.fq0 || 1000, opts.j || 0.05);
    filter.frequency.setValueAtTime(clamp(fq0, 40, 16000), t);
    if (opts.fq1) {
      filter.frequency.exponentialRampToValueAtTime(
        clamp(jitter(opts.fq1, opts.j || 0.05), 40, 16000),
        t + (opts.sweepDur || opts.decay || 0.15)
      );
    }
    filter.Q.setValueAtTime(opts.q || 1.2, t);
    const g = ctx.createGain();
    const end = env(g.gain, t, opts.attack || 0.004, opts.peak || 0.12, opts.decay || 0.1, 0.0001);
    src.connect(filter);
    filter.connect(g);
    g.connect(dest);
    const offset = Math.random() * Math.max(0.1, buf.duration - 0.15);
    src.start(t, offset);
    src.stop(end);
    registerNode(voice, src, end);
    return { src, filter, gain: g, end };
  }

  function cueTap(v, t) {
    addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 2350, fq1: 1100, q: 2.6, attack: 0.002, peak: 0.14, decay: 0.022 });
    addOsc(v, v.gain, { t, type: 'triangle', f0: 440, f1: 170, attack: 0.002, peak: 0.16, decay: 0.036 });
    addNoise(v, v.gain, { t: t + 0.003, filterType: 'lowpass', fq0: 620, q: 0.9, attack: 0.004, peak: 0.05, decay: 0.045 });
  }

  function cueLaunch(v, t) {
    addNoise(v, v.gain, { t, filterType: 'highpass', fq0: 1750, q: 1.1, attack: 0.002, peak: 0.13, decay: 0.026 });
    addOsc(v, v.gain, { t, type: 'sine', f0: 122, f1: 58, attack: 0.003, peak: 0.18, decay: 0.075 });
    addOsc(v, v.gain, { t: t + 0.015, type: 'triangle', f0: 96, f1: 245, expFreq: false, attack: 0.022, peak: 0.11, decay: 0.16 });
    addNoise(v, v.gain, { t: t + 0.01, filterType: 'bandpass', fq0: 360, fq1: 1180, q: 1.6, attack: 0.03, peak: 0.1, decay: 0.22, sweepDur: 0.18 });
  }

  function cueStop(v, t, value) {
    const col = clamp(Math.floor(Number(value) || 0), 0, 4);
    const p = 0.88 + col * 0.075;
    addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 1450 * p, fq1: 620 * p, q: 2.1, attack: 0.002, peak: 0.17, decay: 0.032 });
    addOsc(v, v.gain, { t, type: 'sine', f0: 142 * p, f1: 52 * p, attack: 0.002, peak: 0.24, decay: 0.088 });
    addOsc(v, v.gain, { t: t + 0.004, type: 'triangle', f0: 1180 * p, f1: 760 * p, attack: 0.002, peak: 0.065, decay: 0.028 });
    addNoise(v, v.gain, { t: t + 0.006, filterType: 'bandpass', fq0: 390 * p, q: 1.4, attack: 0.006, peak: 0.08, decay: 0.11 });
  }

  function cueStrike(v, t) {
    addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 3400, fq1: 1050, q: 2.4, attack: 0.003, peak: 0.17, decay: 0.06 });
    const hitT = t + 0.026;
    addOsc(v, v.gain, { t: hitT, type: 'sine', f0: 168, f1: 44, attack: 0.002, peak: 0.27, decay: 0.14 });
    addNoise(v, v.gain, { t: hitT, filterType: 'bandpass', fq0: 920, fq1: 340, q: 1.5, attack: 0.002, peak: 0.22, decay: 0.14 });
    const partials = [740, 1142, 1695];
    for (let i = 0; i < partials.length; i++) {
      addOsc(v, v.gain, { t: hitT, type: 'triangle', f0: partials[i], attack: 0.002, peak: 0.075 / (i + 1), decay: 0.34 - i * 0.06 });
    }
    addNoise(v, v.gain, { t: hitT + 0.02, filterType: 'lowpass', fq0: 950, fq1: 280, q: 0.8, attack: 0.015, peak: 0.1, decay: 0.3 });
  }

  function cueFire(v, t) {
    addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 1100, fq1: 460, q: 1.3, attack: 0.006, peak: 0.18, decay: 0.12 });
    addOsc(v, v.gain, { t, type: 'sine', f0: 98, f1: 40, attack: 0.008, peak: 0.22, decay: 0.26 });
    const roar = addNoise(v, v.gain, { t: t + 0.015, filterType: 'bandpass', fq0: 420, fq1: 960, q: 1.1, attack: 0.06, peak: 0.22, decay: 0.64, sweepDur: 0.22 });
    if (roar) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.type = 'sine';
      lfo.frequency.setValueAtTime(rand(11, 16), t);
      lfoGain.gain.setValueAtTime(140, t);
      lfo.connect(lfoGain);
      lfoGain.connect(roar.filter.frequency);
      lfo.start(t);
      lfo.stop(roar.end);
      registerNode(v, lfo, roar.end);
    }
    addNoise(v, v.gain, { t: t + 0.02, filterType: 'lowpass', fq0: 320, fq1: 150, q: 0.9, attack: 0.05, peak: 0.2, decay: 0.68 });
    addNoise(v, v.gain, { t: t + 0.04, crackle: true, filterType: 'bandpass', fq0: 2900, q: 0.9, attack: 0.03, peak: 0.18, decay: 0.66 });
  }

  function cueChest(v, t) {
    addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 2400, q: 3.2, attack: 0.002, peak: 0.16, decay: 0.024 });
    addOsc(v, v.gain, { t, type: 'triangle', f0: 520, f1: 310, attack: 0.002, peak: 0.12, decay: 0.045 });
    const lidT = t + 0.08;
    addOsc(v, v.gain, { t: lidT, type: 'sine', f0: 112, f1: 48, attack: 0.004, peak: 0.24, decay: 0.14 });
    addOsc(v, v.gain, { t: lidT + 0.01, type: 'sawtooth', f0: 185, f1: 132, attack: 0.012, peak: 0.055, decay: 0.13 });
    addNoise(v, v.gain, { t: lidT, filterType: 'bandpass', fq0: 780, fq1: 340, q: 1.4, attack: 0.005, peak: 0.14, decay: 0.14 });
    const coins = [1920, 2380, 2740, 3180];
    for (let i = 0; i < coins.length; i++) {
      const ct = t + 0.15 + i * rand(0.026, 0.042);
      addOsc(v, v.gain, { t: ct, type: 'sine', f0: coins[i], attack: 0.002, peak: 0.06, decay: 0.16 });
      addOsc(v, v.gain, { t: ct, type: 'sine', f0: coins[i] * 1.52, attack: 0.002, peak: 0.03, decay: 0.11 });
    }
  }

  function cueIgnite(v, t) {
    addNoise(v, v.gain, { t, filterType: 'highpass', fq0: 2900, q: 1.5, attack: 0.002, peak: 0.16, decay: 0.024 });
    addNoise(v, v.gain, { t: t + 0.008, filterType: 'bandpass', fq0: 390, fq1: 1750, q: 1.6, attack: 0.02, peak: 0.18, decay: 0.28, sweepDur: 0.16 });
    addOsc(v, v.gain, { t: t + 0.008, type: 'triangle', f0: 145, f1: 280, attack: 0.025, peak: 0.12, decay: 0.18 });
    addNoise(v, v.gain, { t: t + 0.03, crackle: true, filterType: 'bandpass', fq0: 2600, q: 1.0, attack: 0.02, peak: 0.16, decay: 0.44 });
    addNoise(v, v.gain, { t: t + 0.04, filterType: 'lowpass', fq0: 460, fq1: 190, q: 0.9, attack: 0.03, peak: 0.12, decay: 0.42 });
  }

  function cueOrb(v, t) {
    addOsc(v, v.gain, { t, type: 'sine', f0: 1520, attack: 0.002, peak: 0.075, decay: 0.065 });
    addOsc(v, v.gain, { t, type: 'sine', f0: 330, attack: 0.028, peak: 0.14, decay: 0.42 });
    addOsc(v, v.gain, { t, type: 'sine', f0: 330, detune: 7, attack: 0.035, peak: 0.11, decay: 0.44 });
    addOsc(v, v.gain, { t: t + 0.01, type: 'triangle', f0: 495, attack: 0.03, peak: 0.07, decay: 0.36 });
    addOsc(v, v.gain, { t: t + 0.02, type: 'sine', f0: 1980, attack: 0.04, peak: 0.035, decay: 0.48 });
    addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 2150, fq1: 1200, q: 2.2, attack: 0.035, peak: 0.07, decay: 0.44 });
  }

  function cueVault(v, t) {
    addOsc(v, v.gain, { t, type: 'triangle', f0: 710, f1: 420, attack: 0.002, peak: 0.12, decay: 0.065 });
    addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 1650, q: 2.2, attack: 0.002, peak: 0.16, decay: 0.045 });
    addOsc(v, v.gain, { t: t + 0.035, type: 'sine', f0: 84, f1: 34, attack: 0.012, peak: 0.28, decay: 0.46 });
    addOsc(v, v.gain, { t: t + 0.04, type: 'sawtooth', f0: 92, f1: 56, attack: 0.04, peak: 0.07, decay: 0.38 });
    addNoise(v, v.gain, { t: t + 0.04, filterType: 'bandpass', fq0: 210, fq1: 420, q: 1.8, attack: 0.04, peak: 0.18, decay: 0.46 });
    addNoise(v, v.gain, { t: t + 0.12, filterType: 'lowpass', fq0: 360, fq1: 140, q: 0.9, attack: 0.05, peak: 0.13, decay: 0.62 });
    addNoise(v, v.gain, { t: t + 0.14, crackle: true, filterType: 'bandpass', fq0: 2100, q: 1.1, attack: 0.04, peak: 0.1, decay: 0.56 });
  }

  function cueGift(v, t) {
    addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 1250, q: 1.4, attack: 0.004, peak: 0.12, decay: 0.08 });
    addOsc(v, v.gain, { t, type: 'triangle', f0: 294, attack: 0.008, peak: 0.12, decay: 0.18 });
    addOsc(v, v.gain, { t: t + 0.01, type: 'sine', f0: 441, attack: 0.012, peak: 0.09, decay: 0.2 });
    const clinks = [1840, 2290, 2650, 3120];
    for (let i = 0; i < clinks.length; i++) {
      const ct = t + 0.02 + i * rand(0.03, 0.045);
      addOsc(v, v.gain, { t: ct, type: 'sine', f0: clinks[i], attack: 0.002, peak: 0.065, decay: 0.18 });
    }
    addNoise(v, v.gain, { t: t + 0.04, filterType: 'highpass', fq0: 3200, q: 1.2, attack: 0.02, peak: 0.045, decay: 0.24 });
  }

  function cueLine(v, t, value) {
    const sym = typeof value === 'string' ? value.trim().toUpperCase() : '';
    if (sym === 'S') {
      addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 3100, fq1: 1500, q: 2.8, attack: 0.002, peak: 0.13, decay: 0.045 });
      addOsc(v, v.gain, { t, type: 'triangle', f0: 587, attack: 0.002, peak: 0.13, decay: 0.24 });
      addOsc(v, v.gain, { t, type: 'sine', f0: 1174, attack: 0.002, peak: 0.07, decay: 0.28 });
      addOsc(v, v.gain, { t, type: 'sine', f0: 1742, attack: 0.002, peak: 0.04, decay: 0.2 });
    } else if (sym === 'C') {
      addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 1950, q: 2.2, attack: 0.002, peak: 0.1, decay: 0.035 });
      addOsc(v, v.gain, { t, type: 'triangle', f0: 392, attack: 0.003, peak: 0.15, decay: 0.28 });
      addOsc(v, v.gain, { t, type: 'sine', f0: 588, attack: 0.004, peak: 0.09, decay: 0.26 });
      addOsc(v, v.gain, { t, type: 'sine', f0: 980, attack: 0.004, peak: 0.045, decay: 0.22 });
    } else if (sym === 'E') {
      addNoise(v, v.gain, { t, filterType: 'highpass', fq0: 3600, q: 2.0, attack: 0.002, peak: 0.09, decay: 0.02 });
      addOsc(v, v.gain, { t, type: 'sine', f0: 880, attack: 0.002, peak: 0.12, decay: 0.3 });
      addOsc(v, v.gain, { t, type: 'sine', f0: 1397, attack: 0.002, peak: 0.07, decay: 0.26 });
      addOsc(v, v.gain, { t, type: 'sine', f0: 2244, attack: 0.002, peak: 0.04, decay: 0.18 });
    } else if (sym === 'T') {
      addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 1650, q: 2.5, attack: 0.002, peak: 0.1, decay: 0.025 });
      addNoise(v, v.gain, { t: t + 0.005, filterType: 'bandpass', fq0: 540, fq1: 980, q: 1.4, attack: 0.015, peak: 0.14, decay: 0.22 });
      addOsc(v, v.gain, { t: t + 0.005, type: 'triangle', f0: 220, f1: 290, attack: 0.01, peak: 0.09, decay: 0.16 });
      addNoise(v, v.gain, { t: t + 0.02, crackle: true, filterType: 'bandpass', fq0: 2500, q: 1.0, attack: 0.01, peak: 0.12, decay: 0.28 });
    } else if (sym === 'K') {
      addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 2550, q: 3.0, attack: 0.002, peak: 0.13, decay: 0.02 });
      addNoise(v, v.gain, { t: t + 0.034, filterType: 'bandpass', fq0: 2150, q: 2.8, attack: 0.002, peak: 0.11, decay: 0.022 });
      addOsc(v, v.gain, { t: t + 0.034, type: 'triangle', f0: 466, attack: 0.002, peak: 0.12, decay: 0.2 });
      addOsc(v, v.gain, { t: t + 0.034, type: 'sine', f0: 932, attack: 0.002, peak: 0.06, decay: 0.17 });
    } else if (sym === 'O') {
      addOsc(v, v.gain, { t, type: 'sine', f0: 1410, attack: 0.002, peak: 0.06, decay: 0.04 });
      addOsc(v, v.gain, { t, type: 'sine', f0: 349, attack: 0.022, peak: 0.13, decay: 0.34 });
      addOsc(v, v.gain, { t, type: 'sine', f0: 349, detune: 8, attack: 0.026, peak: 0.09, decay: 0.34 });
      addOsc(v, v.gain, { t: t + 0.01, type: 'sine', f0: 523, attack: 0.025, peak: 0.065, decay: 0.3 });
      addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 1900, fq1: 1100, q: 2.0, attack: 0.02, peak: 0.06, decay: 0.3 });
    } else {
      addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 1400, q: 2.0, attack: 0.002, peak: 0.1, decay: 0.03 });
      addOsc(v, v.gain, { t, type: 'triangle', f0: 440, attack: 0.003, peak: 0.12, decay: 0.2 });
      addOsc(v, v.gain, { t, type: 'sine', f0: 660, attack: 0.004, peak: 0.06, decay: 0.18 });
    }
  }

  function cueTick(v, t) {
    addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 3400, q: 3.0, attack: 0.002, peak: 0.1, decay: 0.012 });
    addOsc(v, v.gain, { t, type: 'sine', f0: 940, f1: 390, attack: 0.002, peak: 0.11, decay: 0.022 });
  }

  function cueFinish(v, t) {
    addOsc(v, v.gain, { t, type: 'sine', f0: 116, f1: 42, attack: 0.003, peak: 0.28, decay: 0.38 });
    addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 1350, fq1: 520, q: 1.6, attack: 0.003, peak: 0.2, decay: 0.16 });
    const gong = [196, 293.66, 392, 587.33];
    for (let i = 0; i < gong.length; i++) {
      addOsc(v, v.gain, { t: t + 0.006, type: i < 2 ? 'triangle' : 'sine', f0: gong[i], attack: 0.018, peak: 0.12 / (i * 0.55 + 1), decay: 0.78 - i * 0.08 });
    }
    const glints = [1760, 2217, 2637, 3136];
    for (let i = 0; i < glints.length; i++) {
      addOsc(v, v.gain, { t: t + 0.09 + i * 0.045, type: 'sine', f0: glints[i], attack: 0.004, peak: 0.045, decay: 0.26 });
    }
    addNoise(v, v.gain, { t: t + 0.05, crackle: true, filterType: 'bandpass', fq0: 2700, q: 1.0, attack: 0.04, peak: 0.11, decay: 0.72 });
  }

  function cueHold(v, t) {
    addOsc(v, v.gain, { t, type: 'sine', f0: 98, f1: 38, attack: 0.004, peak: 0.26, decay: 0.28 });
    addNoise(v, v.gain, { t, filterType: 'lowpass', fq0: 540, fq1: 160, q: 1.1, attack: 0.004, peak: 0.18, decay: 0.26 });
    const growl = addOsc(v, v.gain, { t: t + 0.04, type: 'sawtooth', f0: 74, f1: 49, attack: 0.035, peak: 0.075, decay: 0.42 });
    addOsc(v, v.gain, { t: t + 0.045, type: 'triangle', f0: 110, f1: 72, attack: 0.04, peak: 0.09, decay: 0.38 });
    if (growl) {
      addNoise(v, v.gain, { t: t + 0.06, filterType: 'lowpass', fq0: 240, fq1: 120, q: 1.2, attack: 0.04, peak: 0.12, decay: 0.46 });
    }
    addNoise(v, v.gain, { t: t + 0.22, filterType: 'bandpass', fq0: 1480, q: 2.6, attack: 0.002, peak: 0.09, decay: 0.03 });
  }

  function cueNeutral(v, t) {
    addNoise(v, v.gain, { t, filterType: 'bandpass', fq0: 660, fq1: 340, q: 1.5, attack: 0.003, peak: 0.08, decay: 0.045 });
    addOsc(v, v.gain, { t, type: 'sine', f0: 108, f1: 58, attack: 0.003, peak: 0.11, decay: 0.075 });
    addNoise(v, v.gain, { t: t + 0.01, filterType: 'lowpass', fq0: 420, q: 0.8, attack: 0.006, peak: 0.04, decay: 0.08 });
  }

  const cues = {
    tap: cueTap,
    launch: cueLaunch,
    stop: cueStop,
    strike: cueStrike,
    fire: cueFire,
    chest: cueChest,
    ignite: cueIgnite,
    orb: cueOrb,
    vault: cueVault,
    gift: cueGift,
    line: cueLine,
    tick: cueTick,
    finish: cueFinish,
    hold: cueHold,
    neutral: cueNeutral
  };

  function play(name, value = 0) {
    if (isMuted || !unlocked || !ctx || ctx.state === 'closed') return;
    if (globalThis.document && globalThis.document.hidden) return;
    const fn = typeof name === 'string' ? cues[name] : null;
    if (!fn) return;
    try {
      const voice = createVoice();
      if (!voice) return;
      const t = ctx.currentTime + 0.003;
      fn(voice, t, value);
      sealVoice(voice);
    } catch (_) {}
  }

  if (globalThis.document && typeof globalThis.document.addEventListener === 'function') {
    globalThis.document.addEventListener('visibilitychange', () => {
      if (globalThis.document.hidden) stopAll();
    });
  }
  if (typeof globalThis.addEventListener === 'function') {
    globalThis.addEventListener('pagehide', stopAll);
  }

  return {
    unlock,
    toggle,
    muted,
    play,
    stopAll
  };
})();
