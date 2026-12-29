// Every sound is made here with WebAudio, from noise and oscillators: the granite rumble that
// rises with the stones' speed, brush strokes, the crack of stone on stone, the thrower's push,
// the dull thump of a stone leaving play, chimes for the score and a crowd swell, all over a
// faint night wind. Nothing is loaded; audio starts on the first key or click.

export function createSoundSynth() {
  let ctx = null;
  let master = null;
  let noise = null;
  let rumble = null;
  let muted = false;
  const volume = 0.75;

  function makeNoise() {
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let brown = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      brown = (brown + 0.02 * white) / 1.02;
      data[i] = i % 2 === 0 ? white * 0.6 : brown * 3.2;
    }
    return buffer;
  }

  function loop(filterType, frequency, gainValue) {
    const source = ctx.createBufferSource();
    source.buffer = noise;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    source.connect(filter).connect(gain).connect(master);
    source.start();
    return { source, filter, gain };
  }

  function init() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    ctx = new AudioContextClass();
    const compressor = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(compressor).connect(ctx.destination);
    noise = makeNoise();
    rumble = loop('lowpass', 140, 0);
    const wind = loop('bandpass', 380, 0.025);
    wind.filter.Q.value = 0.6;
    const lfo = ctx.createOscillator();
    const depth = ctx.createGain();
    lfo.frequency.value = 0.07;
    depth.gain.value = 160;
    lfo.connect(depth).connect(wind.filter.frequency);
    lfo.start();
  }

  function burst({ type = 'bandpass', frequency = 1000, q = 1, gain = 0.3, attack = 0.005, decay = 0.1, sweepTo = null }) {
    if (!ctx) return;
    const now = ctx.currentTime;
    const source = ctx.createBufferSource();
    source.buffer = noise;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(frequency, now);
    if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, now + attack + decay);
    filter.Q.value = q;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
    source.connect(filter).connect(amp).connect(master);
    source.start(now, Math.random() * 1.5);
    source.stop(now + attack + decay + 0.05);
  }

  function tone({ frequency, type = 'sine', gain = 0.2, attack = 0.01, decay = 0.4, delay = 0, slideTo = null }) {
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + attack + decay);
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(gain, now + attack);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + attack + decay);
    osc.connect(amp).connect(master);
    osc.start(now);
    osc.stop(now + attack + decay + 0.05);
  }

  return {
    unlock() {
      if (!ctx) init();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.setTargetAtTime(muted ? 0 : volume, ctx.currentTime, 0.05);
      return muted;
    },
    /** Granite on pebble: `level` 0..1 from the speed of everything moving. */
    setRumble(level) {
      if (!rumble) return;
      const now = ctx.currentTime;
      rumble.gain.gain.setTargetAtTime(Math.min(0.9, level * 0.9), now, 0.08);
      rumble.filter.frequency.setTargetAtTime(110 + level * 260, now, 0.1);
    },
    brushStroke(intensity) {
      burst({ type: 'highpass', frequency: 2200 + Math.random() * 900, q: 0.7, gain: 0.05 + 0.12 * intensity, attack: 0.01, decay: 0.09 });
    },
    /** Stone on stone, louder and brighter for a harder strike. */
    clack(impulse) {
      const hard = Math.min(1, impulse / 1.6);
      burst({ type: 'bandpass', frequency: 2600, q: 4, gain: 0.25 + 0.6 * hard, attack: 0.001, decay: 0.07 + 0.08 * hard });
      tone({ frequency: 1250 + hard * 300, type: 'triangle', gain: 0.12 + 0.3 * hard, attack: 0.001, decay: 0.16, slideTo: 700 });
      tone({ frequency: 180, gain: 0.15 * hard, attack: 0.002, decay: 0.12 });
    },
    push() {
      burst({ type: 'lowpass', frequency: 900, q: 0.8, gain: 0.12, attack: 0.03, decay: 0.35, sweepTo: 200 });
    },
    release() {
      burst({ type: 'bandpass', frequency: 700, q: 1.2, gain: 0.1, attack: 0.02, decay: 0.25, sweepTo: 300 });
    },
    thud() {
      tone({ frequency: 95, gain: 0.3, attack: 0.003, decay: 0.25, slideTo: 60 });
      burst({ type: 'lowpass', frequency: 400, gain: 0.15, decay: 0.15 });
    },
    warn() {
      tone({ frequency: 330, type: 'square', gain: 0.05, decay: 0.18 });
      tone({ frequency: 247, type: 'square', gain: 0.05, decay: 0.3, delay: 0.16 });
    },
    ui(kind) {
      if (kind === 'close') tone({ frequency: 520, gain: 0.08, decay: 0.08, slideTo: 380 });
      else tone({ frequency: kind === 'open' ? 520 : 760, gain: 0.08, decay: 0.08, slideTo: kind === 'open' ? 760 : 900 });
    },
    /** Rising bell notes, one for each point scored (a soft pair for a blank). */
    chime(points) {
      const scale = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093];
      const notes = Math.max(2, points + 1);
      for (let i = 0; i < notes; i += 1) {
        tone({ frequency: scale[Math.min(i, scale.length - 1)], type: 'sine', gain: 0.14, attack: 0.005, decay: 0.9, delay: i * 0.14 });
        tone({ frequency: scale[Math.min(i, scale.length - 1)] * 2.01, type: 'sine', gain: 0.03, attack: 0.005, decay: 0.5, delay: i * 0.14 });
      }
    },
    cheer(size) {
      for (let i = 0; i < 4; i += 1) burst({ type: 'bandpass', frequency: 900 + i * 400, q: 0.6, gain: 0.05 + 0.04 * size, attack: 0.25, decay: 1.2 + size * 0.3 });
    },
    coin() {
      for (let i = 0; i < 5; i += 1) tone({ frequency: 1800 + i * 120, type: 'triangle', gain: 0.05, decay: 0.06, delay: i * 0.09 });
    },
    victory(won) {
      const notes = won ? [523.25, 659.25, 783.99, 1046.5] : [440, 415.3, 392, 349.23];
      notes.forEach((frequency, i) => tone({ frequency, type: 'triangle', gain: 0.12, attack: 0.01, decay: 0.7, delay: i * 0.2 }));
      if (won) this.cheer(2);
    },
  };
}
