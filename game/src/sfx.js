// Tiny synthesized sounds — no audio files, just oscillators shaped per event: a
// swing's whoosh, a hit's thump, a guard's clang, the round bell. Created lazily on
// the first key press (browsers require a gesture) and silent forever if WebAudio is
// unavailable.

export function createSfx() {
  let ctx = null;
  let bus = null;

  function ensure() {
    if (ctx !== null) return ctx;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      bus = ctx.createGain();
      bus.gain.value = 0.16;
      bus.connect(ctx.destination);
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function blip({ from, to = from, span = 0.1, wave = 'square', loud = 1, wait = 0 }) {
    const audio = ensure();
    if (audio === null) return;
    const start = audio.currentTime + wait;
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(from, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, to), start + span);
    gain.gain.setValueAtTime(loud, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + span);
    osc.connect(gain).connect(bus);
    osc.start(start);
    osc.stop(start + span + 0.02);
  }

  return {
    unlock() { ensure(); },
    swing(heavy) { blip({ from: heavy ? 620 : 840, to: 180, span: heavy ? 0.13 : 0.08, wave: 'sawtooth', loud: 0.35 }); },
    hit(heavy) {
      blip({ from: heavy ? 210 : 260, to: 55, span: heavy ? 0.2 : 0.13, wave: 'sine', loud: 1 });
      blip({ from: 1200, to: 300, span: 0.05, wave: 'square', loud: 0.3 });
    },
    block() { blip({ from: 1180, to: 940, span: 0.07, wave: 'square', loud: 0.4 }); },
    jump() { blip({ from: 300, to: 560, span: 0.09, wave: 'triangle', loud: 0.3 }); },
    special() { blip({ from: 200, to: 1400, span: 0.22, wave: 'sawtooth', loud: 0.45 }); },
    ko() {
      blip({ from: 400, to: 40, span: 0.7, wave: 'sawtooth', loud: 0.7 });
      blip({ from: 160, to: 30, span: 0.9, wave: 'sine', loud: 1, wait: 0.05 });
    },
    bell() {
      blip({ from: 1244, span: 0.5, wave: 'triangle', loud: 0.7 });
      blip({ from: 1244, span: 0.6, wave: 'triangle', loud: 0.7, wait: 0.55 });
    },
    count() { blip({ from: 880, span: 0.09, wave: 'triangle', loud: 0.5 }); },
  };
}
