// The screenshot scenes behind ?shot=title|clash|special|ko. Each one drives the real
// bout with scripted pads — the same stepBout a live game runs — so every frame is a
// moment the game itself can produce, and the seeded juice makes it identical on
// every visit.
import { createJuice } from './juice.js';
import { createBout, startBout, stepBout, STAGE_FIGHT } from './bout.js';

function pad(overrides = {}) {
  return { back: false, fwd: false, up: false, guard: false, jab: false, heavy: false, special: false, ...overrides };
}

const IDLE_PADS = [pad(), pad()];

/** Run `frames` steps of the bout under a pad script: script(step) returns [pad1, pad2]. */
function run(bout, frames, script) {
  for (let i = 0; i < frames; i += 1) stepBout(bout, script ? script(i) : IDLE_PADS);
}

/** A bout already past its call, mid-round-1, with the clock and health set for the scene. */
function liveBout(seed, seconds) {
  const juice = createJuice(seed);
  const bout = createBout(juice);
  startBout(bout);
  bout.stage = STAGE_FIGHT;
  bout.stageAge = 0;
  bout.banner = '';
  bout.clockFrames = seconds * 60;
  return bout;
}

/**
 * Stage the named scene and return the view the painter draws: { mode, bout, juice }.
 * Any other name is the title.
 */
export function stageScene(name, seed) {
  if (name === 'clash') {
    const bout = liveBout(seed, 47);
    const [volt, magma] = bout.fighters;
    volt.health = 85;
    magma.health = 62;
    volt.meter = 80;
    magma.meter = 40;
    volt.x = 470;
    magma.x = 700;
    run(bout, 14, (i) => [pad({ fwd: true }), pad({ back: i < 6 })]);
    run(bout, 1, () => [pad({ heavy: true }), pad()]);
    // Step until the haymaker lands, then a few frames more while hitstop holds the
    // fighters and the spark bursts — the frame the screenshot takes.
    for (let i = 0; i < 40 && magma.pose !== 'reel'; i += 1) stepBout(bout, IDLE_PADS);
    run(bout, 3);
    return { mode: 'match', bout, juice: bout.juice };
  }

  if (name === 'special') {
    const bout = liveBout(seed, 52);
    const [volt, magma] = bout.fighters;
    volt.x = 800;
    magma.x = 320;
    volt.health = 74;
    magma.health = 91;
    magma.meter = 100;
    run(bout, 1, () => [pad({ guard: true }), pad({ special: true })]);
    // The wave leaves on the cast's 12th frame; let it cross half the ring toward VOLT,
    // who is braced behind his guard.
    run(bout, 34, () => [pad({ guard: true }), pad()]);
    return { mode: 'match', bout, juice: bout.juice };
  }

  if (name === 'ko') {
    const bout = liveBout(seed, 38);
    const [volt, magma] = bout.fighters;
    bout.round = 2;
    volt.rounds = 1;
    volt.health = 47;
    magma.health = 9;
    volt.meter = 65;
    volt.x = 480;
    magma.x = 672;
    run(bout, 12, () => [pad({ fwd: true }), pad()]);
    run(bout, 1, () => [pad({ heavy: true }), pad()]);
    for (let i = 0; i < 60 && bout.stage !== 'roundOver'; i += 1) stepBout(bout, IDLE_PADS);
    run(bout, 26); // the loser settles, the winner's arm goes up, K.O. hangs over the ring
    return { mode: 'match', bout, juice: bout.juice };
  }

  const juice = createJuice(seed);
  const bout = createBout(juice);
  return { mode: 'title', bout, juice };
}
