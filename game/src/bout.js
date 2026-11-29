// The bout: two fighters, a clock, and the flow of a match — the call, the fight, the
// round ending, the next round or the match ending. One file owns the phases and the
// timer, turns live hitboxes and travelling waves into landed blows (a guarded blow
// chips and sparks blue; a clean one stuns, shoves and feeds both meters), and decides
// who takes the round when a health bar empties or the clock runs out.
import { ATTACKS, EDGE_LEFT, EDGE_RIGHT, FLOOR_Y, ROUND_SECONDS, ROUNDS_NEEDED } from './tuning.js';
import { BODY_TALL, Fighter, HALF_WIDE, POSE_CHEER, POSE_DOWN, POSE_GUARD, POSE_REEL, POSE_STAND } from './fighter.js';

export const STAGE_CALL = 'call';
export const STAGE_FIGHT = 'fight';
export const STAGE_ROUND_OVER = 'roundOver';
export const STAGE_MATCH_OVER = 'matchOver';

const CALL_ROUND_FRAMES = 58;
const CALL_FIGHT_FRAMES = 36;
const ROUND_OVER_FRAMES = 124;
const CORNERS = [400, 880];

export function createBout(juice) {
  return {
    juice,
    fighters: [new Fighter(0, CORNERS[0], 1), new Fighter(1, CORNERS[1], -1)],
    shots: [],
    round: 1,
    stage: STAGE_CALL,
    phaseTime: 0,
    timeLeft: ROUND_SECONDS * 60,
    winner: null, // the round (then match) winner's slot; -1 for a drawn round
    callout: '',
    events: [],
  };
}

export function startBout(bout) {
  bout.round = 1;
  for (const fighter of bout.fighters) {
    fighter.rounds = 0;
    fighter.meter = 0;
  }
  openRound(bout);
}

function openRound(bout) {
  bout.fighters[0].resetForRound(CORNERS[0], 1);
  bout.fighters[1].resetForRound(CORNERS[1], -1);
  bout.shots.length = 0;
  bout.timeLeft = ROUND_SECONDS * 60;
  bout.winner = null;
  bout.stage = STAGE_CALL;
  bout.phaseTime = 0;
  bout.callout = `ROUND ${bout.round}`;
}

/** The clock as the HUD shows it: whole seconds, never below zero. */
export function secondsLeft(bout) {
  return Math.max(0, Math.ceil(bout.timeLeft / 60));
}

function idlePad() {
  return { back: false, fwd: false, up: false, guard: false, jab: false, heavy: false, special: false };
}

// What each phase does with one step; the fight phase is the only one that reads pads.
const PHASE_STEPS = {
  [STAGE_CALL](bout, events) {
    if (bout.phaseTime === CALL_ROUND_FRAMES) {
      bout.callout = 'FIGHT!';
      events.push({ type: 'count' });
    }
    if (bout.phaseTime >= CALL_ROUND_FRAMES + CALL_FIGHT_FRAMES) {
      bout.stage = STAGE_FIGHT;
      bout.phaseTime = 0;
      bout.callout = '';
    }
  },

  [STAGE_ROUND_OVER](bout, events) {
    for (const fighter of bout.fighters) fighter.step(idlePad(), bout.juice, events);
    if (bout.phaseTime === 1) events.push({ type: 'bell' });
    if (bout.phaseTime < ROUND_OVER_FRAMES) return;
    const champion = bout.fighters.find((f) => f.rounds >= ROUNDS_NEEDED);
    if (champion) {
      bout.stage = STAGE_MATCH_OVER;
      bout.phaseTime = 0;
    } else {
      bout.round += 1;
      openRound(bout);
    }
  },

  [STAGE_MATCH_OVER](bout, events) {
    for (const fighter of bout.fighters) fighter.step(idlePad(), bout.juice, events);
  },

  [STAGE_FIGHT](bout, events, pads) {
    const juice = bout.juice;
    if (juice.step()) return; // hitstop: the fighters freeze, the clock waits
    bout.timeLeft -= 1;
    const [a, b] = bout.fighters;
    for (const [fighter, foe] of [[a, b], [b, a]]) {
      if (fighter.pose === POSE_STAND && fighter.grounded) {
        fighter.facing = foe.x >= fighter.x ? 1 : -1;
      }
    }
    a.step(pads[0], juice, events);
    b.step(pads[1], juice, events);
    fireShots(bout, events);
    checkStrikes(bout, a, b, events);
    checkStrikes(bout, b, a, events);
    updateShots(bout, events);
    pushApart(bout);
    if (bout.timeLeft <= 0 && bout.stage === STAGE_FIGHT) finishRound(bout, null, events);
  },
};

/**
 * One fixed step of the whole bout. `pads` are the two players' inputs; outside the
 * fight the fighters stand (or lie) still and pads are ignored. Answers the events
 * raised this step (swings, hits, the bell, a KO) for sound and status.
 */
export function stepBout(bout, pads) {
  const events = bout.events;
  events.length = 0;
  bout.phaseTime += 1;
  PHASE_STEPS[bout.stage](bout, events, pads);
  return events;
}

/** Two bodies cannot share the same patch of rooftop. */
function pushApart(bout) {
  const [a, b] = bout.fighters;
  if (a.pose === POSE_DOWN || b.pose === POSE_DOWN) return;
  const overlap = HALF_WIDE * 2 - Math.abs(a.x - b.x);
  if (overlap <= 0 || Math.abs(a.y - b.y) >= 40) return;
  const shove = (overlap / 2) * (a.x <= b.x ? -1 : 1);
  a.x = Math.min(EDGE_RIGHT, Math.max(EDGE_LEFT, a.x - shove));
  b.x = Math.min(EDGE_RIGHT, Math.max(EDGE_LEFT, b.x + shove));
}

/** MAGMA's special lets its wave fly on the cast's 12th frame, once per cast. */
function fireShots(bout, events) {
  for (const fighter of bout.fighters) {
    if (fighter.pose !== 'special' || fighter.spec.specialStyle !== 'wave') continue;
    if (fighter.poseAge !== 12 || !fighter.attack || fighter.attack.landed) continue;
    fighter.attack.landed = true;
    bout.shots.push({
      owner: fighter.slot,
      x: fighter.x + fighter.facing * (HALF_WIDE + 18),
      y: fighter.y - 76,
      vx: fighter.facing * ATTACKS.wave.speed,
      life: 190,
    });
    events.push({ type: 'wave', fighter });
  }
}

/** Fly every wave one step; one that reaches its target lands as a blow. */
function updateShots(bout, events) {
  const data = ATTACKS.wave;
  for (let i = bout.shots.length - 1; i >= 0; i -= 1) {
    const shot = bout.shots[i];
    shot.x += shot.vx;
    shot.life -= 1;
    const gone = shot.life <= 0 || shot.x < EDGE_LEFT - 30 || shot.x > EDGE_RIGHT + 30;
    if (gone) {
      bout.shots.splice(i, 1);
      continue;
    }
    const target = bout.fighters[1 - shot.owner];
    const nearX = Math.abs(shot.x - target.x) < data.size + HALF_WIDE - 6;
    const nearY = Math.abs(shot.y - (target.y - 62)) < 74;
    if (target.pose === POSE_DOWN || !nearX || !nearY) continue;
    applyHit(bout, bout.fighters[shot.owner], target, 'wave', data, shot.x, shot.y, events);
    bout.shots.splice(i, 1);
  }
}

/** Test one attacker's live hitbox against the defender and land it if it connects. */
function checkStrikes(bout, attacker, defender, events) {
  if (defender.pose === POSE_DOWN) return;
  const box = attacker.liveHitbox();
  if (!box) return;
  const dx = Math.abs(box.x - defender.x);
  const dy = Math.abs(box.y - (defender.y - BODY_TALL / 2));
  if (dx >= box.halfW + HALF_WIDE || dy >= box.halfH + BODY_TALL / 2) return;
  attacker.attack.landed = true;
  applyHit(bout, attacker, defender, box.kind, box.data, box.x, box.y, events);
}

/**
 * One landed blow. A guarded fighter takes chip damage and a short guard stun; a
 * clean hit deals full damage, stuns, shoves, and feeds both meters (the defender's
 * faster, so a losing fighter earns their comeback special). A blow that empties the
 * health bar ends the round.
 */
function applyHit(bout, attacker, defender, kind, data, atX, atY, events) {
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
  if (defender.health <= 0) finishRound(bout, defender, events);
}

/**
 * End the round: `loser` is the fighter who was knocked out, or null when the clock
 * ran out (then the healthier fighter takes it, or nobody on a draw).
 */
function finishRound(bout, loser, events) {
  const [a, b] = bout.fighters;
  if (loser) {
    bout.callout = 'K.O.!';
    loser.pose = POSE_DOWN;
    loser.poseAge = 0;
    loser.vy = -5.5;
    const winner = bout.fighters[1 - loser.slot];
    winner.rounds += 1;
    winner.pose = POSE_CHEER;
    winner.poseAge = 0;
    bout.winner = winner.slot;
    bout.juice.burst(loser.x, loser.y - 70, '#ffffff', 1.6);
    events.push({ type: 'ko', fighter: loser });
  } else {
    bout.callout = 'TIME UP';
    if (a.health === b.health) {
      bout.winner = -1;
    } else {
      const winner = a.health > b.health ? a : b;
      winner.rounds += 1;
      winner.pose = POSE_CHEER;
      winner.poseAge = 0;
      bout.winner = winner.slot;
    }
    events.push({ type: 'timeup' });
  }
  bout.stage = STAGE_ROUND_OVER;
  bout.phaseTime = 0;
}
