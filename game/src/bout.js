// The bout: two fighters, a clock, and the flow of a match — call, fight, round over,
// next round or match over. This file owns the phases and the timer, turns each
// fighter's live hitbox into a landed blow (a guarded blow chips and sparks blue; a
// clean one stuns, shoves and feeds both meters), and flies MAGMA's wave until it
// lands or leaves the ring.
import { ATTACKS, EDGE_LEFT, EDGE_RIGHT, FLOOR_Y, ROUND_SECONDS, ROUNDS_NEEDED } from './tuning.js';
import { BODY_TALL, Fighter, HALF_WIDE, POSE_CHEER, POSE_DOWN, POSE_GUARD, POSE_REEL, POSE_STAND } from './fighter.js';

export const STAGE_CALL = 'call';
export const STAGE_FIGHT = 'fight';
export const STAGE_ROUND_OVER = 'roundOver';
export const STAGE_MATCH_OVER = 'matchOver';

const CALL_ROUND_FRAMES = 58;
const CALL_FIGHT_FRAMES = 36;
const ROUND_OVER_FRAMES = 124;

const START_X = [400, 880];

export function createBout(juice) {
  return {
    juice,
    fighters: [new Fighter(0, START_X[0], 1), new Fighter(1, START_X[1], -1)],
    waves: [],
    round: 1,
    stage: STAGE_CALL,
    stageAge: 0,
    clockFrames: ROUND_SECONDS * 60,
    winner: null, // the round (then match) winner's slot; -1 for a drawn round
    banner: '',
    events: [],
  };
}

export function startBout(bout) {
  bout.round = 1;
  bout.fighters[0].rounds = 0;
  bout.fighters[1].rounds = 0;
  bout.fighters[0].meter = 0;
  bout.fighters[1].meter = 0;
  startRound(bout);
}

function startRound(bout) {
  bout.fighters[0].resetForRound(START_X[0], 1);
  bout.fighters[1].resetForRound(START_X[1], -1);
  bout.waves.length = 0;
  bout.clockFrames = ROUND_SECONDS * 60;
  bout.winner = null;
  bout.stage = STAGE_CALL;
  bout.stageAge = 0;
  bout.banner = `ROUND ${bout.round}`;
}

/** The clock as the HUD shows it: whole seconds, never below zero. */
export function secondsLeft(bout) {
  return Math.max(0, Math.ceil(bout.clockFrames / 60));
}

function idlePad() {
  return { back: false, fwd: false, up: false, guard: false, jab: false, heavy: false, special: false };
}

/**
 * One fixed step of the whole bout. `pads` are the two players' inputs; during the
 * call and the round-over pause the fighters stand (or lie) still and pads are ignored.
 * Answers the events raised this step (swings, hits, the bell, a KO) for sound and status.
 */
export function stepBout(bout, pads) {
  const juice = bout.juice;
  const events = bout.events;
  events.length = 0;
  bout.stageAge += 1;
  const frozen = juice.step();

  if (bout.stage === STAGE_CALL) {
    if (bout.stageAge === CALL_ROUND_FRAMES) {
      bout.banner = 'FIGHT!';
      events.push({ type: 'count' });
    }
    if (bout.stageAge >= CALL_ROUND_FRAMES + CALL_FIGHT_FRAMES) {
      bout.stage = STAGE_FIGHT;
      bout.stageAge = 0;
      bout.banner = '';
    }
    return events;
  }

  if (bout.stage === STAGE_ROUND_OVER) {
    for (const fighter of bout.fighters) fighter.step(idlePad(), juice, events);
    if (bout.stageAge === 1) events.push({ type: 'bell' });
    if (bout.stageAge >= ROUND_OVER_FRAMES) {
      const champion = bout.fighters.find((f) => f.rounds >= ROUNDS_NEEDED);
      if (champion) {
        bout.stage = STAGE_MATCH_OVER;
        bout.stageAge = 0;
      } else {
        bout.round += 1;
        startRound(bout);
      }
    }
    return events;
  }

  if (bout.stage === STAGE_MATCH_OVER) {
    for (const fighter of bout.fighters) fighter.step(idlePad(), juice, events);
    return events;
  }

  // STAGE_FIGHT.
  if (!frozen) {
    bout.clockFrames -= 1;
    turnToFace(bout);
    bout.fighters[0].step(pads[0], juice, events);
    bout.fighters[1].step(pads[1], juice, events);
    launchWaves(bout, events);
    testBlow(bout, bout.fighters[0], bout.fighters[1], events);
    testBlow(bout, bout.fighters[1], bout.fighters[0], events);
    stepWaves(bout, events);
    keepApart(bout);
  }
  if (bout.clockFrames <= 0 && bout.stage === STAGE_FIGHT) endRoundOnTime(bout, events);
  return events;
}

/** Fighters turn to face each other whenever both are free to act. */
function turnToFace(bout) {
  const [a, b] = bout.fighters;
  for (const [fighter, foe] of [[a, b], [b, a]]) {
    if (fighter.pose === POSE_STAND && fighter.grounded) {
      fighter.facing = foe.x >= fighter.x ? 1 : -1;
    }
  }
}

/** Two bodies cannot share the same patch of rooftop. */
function keepApart(bout) {
  const [a, b] = bout.fighters;
  if (a.pose === POSE_DOWN || b.pose === POSE_DOWN) return;
  const overlap = HALF_WIDE * 2 - Math.abs(a.x - b.x);
  if (overlap > 0 && Math.abs(a.y - b.y) < 40) {
    const push = (overlap / 2) * (a.x <= b.x ? -1 : 1);
    a.x -= push;
    b.x += push;
    a.x = Math.min(EDGE_RIGHT, Math.max(EDGE_LEFT, a.x));
    b.x = Math.min(EDGE_RIGHT, Math.max(EDGE_LEFT, b.x));
  }
}

/** MAGMA's special lets its wave fly on the cast's 12th frame, once per cast. */
function launchWaves(bout, events) {
  for (const fighter of bout.fighters) {
    if (fighter.pose === 'special' && fighter.spec.specialStyle === 'wave'
      && fighter.poseAge === 12 && fighter.attack && !fighter.attack.landed) {
      fighter.attack.landed = true;
      bout.waves.push({
        owner: fighter.slot,
        x: fighter.x + fighter.facing * (HALF_WIDE + 18),
        y: fighter.y - 76,
        vx: fighter.facing * ATTACKS.wave.speed,
        life: 190,
      });
      events.push({ type: 'wave', fighter });
    }
  }
}

function stepWaves(bout, events) {
  for (let i = bout.waves.length - 1; i >= 0; i -= 1) {
    const wave = bout.waves[i];
    wave.x += wave.vx;
    wave.life -= 1;
    if (wave.life <= 0 || wave.x < EDGE_LEFT - 30 || wave.x > EDGE_RIGHT + 30) {
      bout.waves.splice(i, 1);
      continue;
    }
    const target = bout.fighters[1 - wave.owner];
    if (target.pose !== POSE_DOWN
      && Math.abs(wave.x - target.x) < ATTACKS.wave.size + HALF_WIDE - 6
      && Math.abs(wave.y - (target.y - 62)) < 74) {
      landBlow(bout, bout.fighters[wave.owner], target, 'wave', ATTACKS.wave, wave.x, wave.y, events);
      bout.waves.splice(i, 1);
    }
  }
}

/** Test one attacker's live hitbox against the defender and land it if it connects. */
function testBlow(bout, attacker, defender, events) {
  if (defender.pose === POSE_DOWN) return;
  const box = attacker.liveHitbox();
  if (!box) return;
  const dx = Math.abs(box.x - defender.x);
  const dy = Math.abs(box.y - (defender.y - BODY_TALL / 2));
  if (dx < box.halfW + HALF_WIDE && dy < box.halfH + BODY_TALL / 2) {
    attacker.attack.landed = true;
    landBlow(bout, attacker, defender, box.kind, box.data, box.x, box.y, events);
  }
}

/**
 * One landed blow: a guarded fighter takes chip damage and a short guard stun; a clean
 * hit deals full damage, stuns, shoves, and feeds both meters (the defender's faster,
 * so a losing fighter earns their comeback special). A blow that empties the health
 * bar ends the round.
 */
function landBlow(bout, attacker, defender, kind, data, atX, atY, events) {
  const juice = bout.juice;
  const guarded = defender.guarding && defender.pose === POSE_STAND && defender.grounded;
  if (guarded) {
    defender.health = Math.max(1, defender.health - data.chip);
    defender.pose = POSE_GUARD;
    defender.stunLeft = data.guardStun;
    defender.poseAge = 0;
    defender.shove = attacker.facing * data.push * 0.45;
    juice.guardSpark(atX, atY);
    juice.floatText(defender.x, defender.y - BODY_TALL - 26, data.chip, true);
    events.push({ type: 'block', fighter: defender });
  } else {
    defender.health = Math.max(0, defender.health - data.hurt);
    defender.pose = POSE_REEL;
    defender.stunLeft = data.stun;
    defender.poseAge = 0;
    defender.attack = null;
    defender.shove = attacker.facing * data.push;
    if (defender.y < FLOOR_Y) defender.vy = Math.min(defender.vy, -2.2);
    juice.burst(atX, atY, attacker.spec.paint.glow, kind === 'jab' ? 0.55 : 1);
    juice.floatText(defender.x, defender.y - BODY_TALL - 26, data.hurt, false);
    events.push({ type: 'hit', heavy: kind !== 'jab', fighter: defender });
  }
  attacker.addMeter(ATTACKS[kind]?.meter ?? 8);
  defender.addMeter(7);
  if (defender.health <= 0) endRoundByKO(bout, defender, events);
}

function endRoundByKO(bout, loser, events) {
  loser.pose = POSE_DOWN;
  loser.poseAge = 0;
  loser.vy = -5.5;
  const winner = bout.fighters[1 - loser.slot];
  winner.rounds += 1;
  winner.pose = POSE_CHEER;
  winner.poseAge = 0;
  bout.winner = winner.slot;
  bout.banner = 'K.O.!';
  bout.stage = STAGE_ROUND_OVER;
  bout.stageAge = 0;
  bout.juice.burst(loser.x, loser.y - 70, '#ffffff', 1.6);
  events.push({ type: 'ko', fighter: loser });
}

function endRoundOnTime(bout, events) {
  const [a, b] = bout.fighters;
  bout.banner = 'TIME UP';
  if (a.health === b.health) {
    bout.winner = -1;
  } else {
    const winner = a.health > b.health ? a : b;
    winner.rounds += 1;
    winner.pose = POSE_CHEER;
    winner.poseAge = 0;
    bout.winner = winner.slot;
  }
  bout.stage = STAGE_ROUND_OVER;
  bout.stageAge = 0;
  events.push({ type: 'timeup' });
}
