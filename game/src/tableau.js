// The screenshot scenes behind ?shot=title|clash|special|ko. Each scene is a small
// recipe: the bout's starting state plus a timeline of pad inputs, played through the
// very same stepBout a live game runs — so every frame is a moment the game itself
// can produce — and the seeded juice makes it identical on every visit.

import { createJuice } from './juice.js';
import { createBout, startBout, stepBout, STAGE_FIGHT } from './bout.js';

function pad(over = {}) {
  return { back: false, fwd: false, up: false, guard: false, jab: false, heavy: false, special: false, ...over };
}
const IDLE = [pad(), pad()];

// A timeline is [frames, pad1, pad2] steps; a pad function receives the step index.
function runTimeline(bout, timeline) {
  for (const [frames, first, second] of timeline) {
    for (let i = 0; i < frames; i += 1) {
      const p1 = typeof first === 'function' ? first(i) : first;
      const p2 = typeof second === 'function' ? second(i) : second;
      stepBout(bout, [p1, p2]);
    }
  }
}

function freshBout(seed, seconds) {
  const juice = createJuice(seed);
  const bout = createBout(juice);
  startBout(bout);
  bout.stage = STAGE_FIGHT;
  bout.phaseTime = 0;
  bout.callout = '';
  bout.timeLeft = seconds * 60;
  return bout;
}

const SCENES = {
  // VOLT's haymaker connects: step until MAGMA reels, then hold the frame while the
  // spark bursts and hitstop freezes them both.
  clash(seed) {
    const bout = freshBout(seed, 47);
    const [volt, magma] = bout.fighters;
    Object.assign(volt, { health: 85, meter: 80, x: 470 });
    Object.assign(magma, { health: 62, meter: 40, x: 700 });
    runTimeline(bout, [
      [14, pad({ fwd: true }), (i) => pad({ back: i < 6 })],
      [1, pad({ heavy: true }), pad()],
    ]);
    for (let i = 0; i < 40 && magma.pose !== 'reel'; i += 1) stepBout(bout, IDLE);
    runTimeline(bout, [[3, pad(), pad()]]);
    return { mode: 'match', bout, juice: bout.juice };
  },

  // MAGMA's wave crosses half the ring toward a guarding VOLT.
  special(seed) {
    const bout = freshBout(seed, 52);
    const [volt, magma] = bout.fighters;
    Object.assign(volt, { health: 74, x: 800 });
    Object.assign(magma, { health: 91, meter: 100, x: 320 });
    runTimeline(bout, [
      [1, pad({ guard: true }), pad({ special: true })],
      [34, pad({ guard: true }), pad()],
    ]);
    return { mode: 'match', bout, juice: bout.juice };
  },

  // Round 2, MAGMA on 9 health: the haymaker ends it, and the K.O. banner hangs while
  // the loser settles and the winner's arm goes up.
  ko(seed) {
    const bout = freshBout(seed, 38);
    const [volt, magma] = bout.fighters;
    bout.round = 2;
    volt.rounds = 1;
    Object.assign(volt, { health: 47, meter: 65, x: 480 });
    Object.assign(magma, { health: 9, x: 672 });
    runTimeline(bout, [
      [12, pad({ fwd: true }), pad()],
      [1, pad({ heavy: true }), pad()],
    ]);
    for (let i = 0; i < 60 && bout.stage !== 'roundOver'; i += 1) stepBout(bout, IDLE);
    runTimeline(bout, [[26, pad(), pad()]]);
    return { mode: 'match', bout, juice: bout.juice };
  },
};

/**
 * Stage the named scene and return the view the painter draws: { mode, bout, juice }.
 * Any other name is the title.
 */
export function stageScene(name, seed) {
  const scene = SCENES[name];
  if (scene) return scene(seed);
  const juice = createJuice(seed);
  const bout = createBout(juice);
  return { mode: 'title', bout, juice };
}
