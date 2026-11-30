// Tiny synthesised sound effects, made with the Web Audio API — no audio files, no samples.
// Every sound is a short oscillator or noise burst shaped by an envelope. Silent until the
// player first interacts, as browsers require.
export function createAudio() {
  let context = null;
  let enabled = true;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      context = new AudioContext();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, slideTo) {
    const ctx = ensure();
    if (!ctx || !enabled) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(amp).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + dur);
  }

  function noise(dur, gain, lowpass) {
    const ctx = ensure();
    if (!ctx || !enabled) return;
    const length = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start();
  }

  return {
    /** Unlock audio on the first user gesture. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },
    toggle() {
      enabled = !enabled;
      return enabled;
    },
    hit(heavy) {
      noise(heavy ? 0.16 : 0.09, heavy ? 0.5 : 0.32, heavy ? 900 : 1600);
      tone(heavy ? 160 : 220, heavy ? 0.14 : 0.08, 'square', 0.22, 70);
    },
    block() {
      tone(520, 0.07, 'triangle', 0.18, 340);
      noise(0.05, 0.14, 3200);
    },
    special() {
      tone(280, 0.3, 'sawtooth', 0.16, 880);
      noise(0.22, 0.12, 2400);
    },
    ko() {
      tone(90, 0.5, 'sawtooth', 0.3, 40);
      noise(0.4, 0.3, 700);
    },
    round() {
      tone(660, 0.09, 'square', 0.14);
      setTimeout(() => tone(880, 0.14, 'square', 0.14), 90);
    },
  };
}
