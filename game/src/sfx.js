// Synthesized sound, no audio files: every effect is a short oscillator sweep from a
// preset table, so adding a sound is one row, not one function. The audio context is
// created lazily on the first key press (browsers require a gesture) and the module
// stays silent forever when WebAudio is unavailable.

// One row per effect: [start Hz, end Hz, seconds, wave, loudness, delay seconds].
const PRESETS = {
  swingLight: [840, 180, 0.08, 'sawtooth', 0.35, 0],
  swingHeavy: [620, 180, 0.13, 'sawtooth', 0.35, 0],
  thumpLight: [260, 55, 0.13, 'sine', 1, 0],
  thumpHeavy: [210, 55, 0.2, 'sine', 1, 0],
  crack: [1200, 300, 0.05, 'square', 0.3, 0],
  clang: [1180, 940, 0.07, 'square', 0.4, 0],
  hop: [300, 560, 0.09, 'triangle', 0.3, 0],
  surge: [200, 1400, 0.22, 'sawtooth', 0.45, 0],
  koFall: [400, 40, 0.7, 'sawtooth', 0.7, 0],
  koBoom: [160, 30, 0.9, 'sine', 1, 0.05],
  bellA: [1244, 1244, 0.5, 'triangle', 0.7, 0],
  bellB: [1244, 1244, 0.6, 'triangle', 0.7, 0.55],
  tick: [880, 880, 0.09, 'triangle', 0.5, 0],
};

export function createSfx() {
  let audio = null;
  let bus = null;

  function ensureAudio() {
    if (audio !== null) return audio;
    try {
      audio = new (window.AudioContext || window.webkitAudioContext)();
      bus = audio.createGain();
      bus.gain.value = 0.16;
      bus.connect(audio.destination);
    } catch {
      audio = null;
    }
    return audio;
  }

  // Play one preset row, or a list of them together for a layered effect.
  function play(names) {
    const ctx = ensureAudio();
    if (ctx === null) return;
    for (const name of names) {
      const [from, to, span, wave, loud, wait] = PRESETS[name];
      const at = ctx.currentTime + wait;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(from, at);
      osc.frequency.exponentialRampToValueAtTime(Math.max(24, to), at + span);
      gain.gain.setValueAtTime(loud, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + span);
      osc.connect(gain).connect(bus);
      osc.start(at);
      osc.stop(at + span + 0.02);
    }
  }

  return {
    unlock() { ensureAudio(); },
    swing(heavy) { play([heavy ? 'swingHeavy' : 'swingLight']); },
    hit(heavy) { play([heavy ? 'thumpHeavy' : 'thumpLight', 'crack']); },
    block() { play(['clang']); },
    jump() { play(['hop']); },
    special() { play(['surge']); },
    ko() { play(['koFall', 'koBoom']); },
    bell() { play(['bellA', 'bellB']); },
    count() { play(['tick']); },
  };
}
