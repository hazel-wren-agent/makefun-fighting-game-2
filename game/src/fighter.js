// One fighter: where they stand, how much fight is left in them, and the little state
// machine that moves them — standing, swinging, reeling, guarding, dashing, down, or
// celebrating. This file moves a single fighter and starts its moves; bout.js decides
// when a swing connects with the other fighter.
import { ATTACKS, EDGE_LEFT, EDGE_RIGHT, FALL, FLOOR_Y, FULL_HEALTH, METER_FULL, RIVALS, SPECIAL_PRICE } from './tuning.js';

export const POSE_STAND = 'stand';
export const POSE_SWING = 'swing';
export const POSE_REEL = 'reel';
export const POSE_GUARD = 'guard';
export const POSE_SPECIAL = 'special';
export const POSE_DOWN = 'down';
export const POSE_CHEER = 'cheer';

// How wide and tall a fighter's body is for hit tests.
export const HALF_WIDE = 30;
export const BODY_TALL = 118;

const BUSY_POSES = new Set([POSE_SWING, POSE_REEL, POSE_GUARD, POSE_SPECIAL, POSE_DOWN, POSE_CHEER]);

export class Fighter {
  constructor(slot, x, facing) {
    this.slot = slot;
    this.spec = RIVALS[slot];
    this.x = x;
    this.y = FLOOR_Y;
    this.vy = 0;
    this.facing = facing;
    this.health = FULL_HEALTH;
    this.meter = 0;
    this.pose = POSE_STAND;
    this.poseAge = 0;
    this.attack = null; // { kind, data, landed } while swinging
    this.stunLeft = 0;
    this.shove = 0; // knockback / dash speed, applied then bled off
    this.stridePhase = 0;
    this.guarding = false;
    this.rounds = 0;
  }

  /** Back to a corner for a fresh round; round wins and some meter carry over. */
  resetForRound(x, facing) {
    this.x = x;
    this.y = FLOOR_Y;
    this.vy = 0;
    this.facing = facing;
    this.health = FULL_HEALTH;
    this.meter = Math.min(this.meter, METER_FULL - 25);
    this.pose = POSE_STAND;
    this.poseAge = 0;
    this.attack = null;
    this.stunLeft = 0;
    this.shove = 0;
    this.guarding = false;
  }

  get grounded() { return this.y >= FLOOR_Y; }
  get busy() { return BUSY_POSES.has(this.pose); }

  /** Open a move when the fighter is free to act; answers the kind started, or nothing. */
  beginMove(kind) {
    if (this.busy) return null;
    if (kind === 'special') {
      if (this.meter < SPECIAL_PRICE) return null;
      this.meter -= SPECIAL_PRICE;
      this.pose = POSE_SPECIAL;
      this.poseAge = 0;
      this.attack = { kind, landed: false };
      return kind;
    }
    this.pose = POSE_SWING;
    this.poseAge = 0;
    this.attack = { kind, data: ATTACKS[kind], landed: false };
    return kind;
  }

  /**
   * One fixed step under a pad. `events` collects what happened for the caller to play
   * as sound: swing, jump, land, special. Facing is the bout's job (it needs both
   * fighters); everything else about moving and acting is here.
   */
  step(pad, juice, events) {
    this.poseAge += 1;

    if (this.pose === POSE_DOWN || this.pose === POSE_CHEER) {
      this.applyMotion(juice);
      return;
    }

    if (this.pose === POSE_REEL || this.pose === POSE_GUARD) {
      this.stunLeft -= 1;
      if (this.stunLeft <= 0) this.pose = POSE_STAND;
      this.applyMotion(juice);
      return;
    }

    if (this.pose === POSE_SPECIAL) {
      this.stepSpecial(juice);
      this.applyMotion(juice);
      return;
    }

    if (this.pose === POSE_SWING) {
      const swing = this.attack;
      const span = swing.data.windup + swing.data.active + swing.data.recover;
      if (this.poseAge === swing.data.windup) {
        events.push({ type: 'swing', heavy: swing.kind === 'heavy', fighter: this });
      }
      if (this.poseAge > span) {
        this.pose = POSE_STAND;
        this.attack = null;
      }
      this.applyMotion(juice);
      return;
    }

    // Standing: the only pose that listens to the pad.
    this.guarding = pad.guard && this.grounded;
    if (pad.jab && this.beginMove('jab')) return;
    if (pad.heavy && this.beginMove('heavy')) return;
    if (pad.special && this.beginMove('special')) {
      events.push({ type: 'special', fighter: this });
      return;
    }
    if (this.guarding) {
      this.applyMotion(juice);
      return;
    }

    let drift = 0;
    if (pad.back) drift -= 1;
    if (pad.fwd) drift += 1;
    if (drift !== 0) {
      this.x += drift * this.spec.stride;
      this.stridePhase += 0.22;
    }
    if (pad.up && this.grounded) {
      this.vy = -this.spec.leap;
      this.y += this.vy;
      events.push({ type: 'jump', fighter: this });
    }
    this.applyMotion(juice);
  }

  /** VOLT's rush: a fast dash with a live hitbox. MAGMA's cast: a short rooted pose. */
  stepSpecial(juice) {
    if (this.spec.specialStyle === 'rush') {
      const dashSpan = 15;
      if (this.poseAge <= dashSpan) {
        this.shove = this.facing * 11.5;
        if (this.poseAge % 3 === 0) juice.dust(this.x - this.facing * 22, FLOOR_Y, 1);
      } else if (this.poseAge > dashSpan + 14) {
        this.pose = POSE_STAND;
        this.attack = null;
      }
    } else if (this.poseAge > 28) {
      this.pose = POSE_STAND;
      this.attack = null;
    }
  }

  /** Gravity, shove and dash speed, the floor, and the ring's edges. */
  applyMotion(juice) {
    if (Math.abs(this.shove) > 0.05) {
      this.x += this.shove;
      this.shove *= this.y < FLOOR_Y ? 0.92 : 0.78;
    } else {
      this.shove = 0;
    }
    if (this.y < FLOOR_Y || this.vy < 0) {
      this.vy += FALL;
      this.y += this.vy;
      if (this.y >= FLOOR_Y) {
        this.y = FLOOR_Y;
        this.vy = 0;
        juice.dust(this.x, FLOOR_Y, 3);
      }
    }
    this.x = Math.min(EDGE_RIGHT, Math.max(EDGE_LEFT, this.x));
  }

  /**
   * The live hitbox of the fighter's current blow, or null: a jab or haymaker inside
   * its active frames, VOLT anywhere along the rush; MAGMA's wave travels on its own
   * as a projectile instead.
   */
  liveHitbox() {
    if (this.pose === POSE_SWING && this.attack && !this.attack.landed) {
      const { data } = this.attack;
      if (this.poseAge > data.windup && this.poseAge <= data.windup + data.active) {
        return {
          kind: this.attack.kind,
          data,
          x: this.x + this.facing * (HALF_WIDE + data.reach / 2),
          y: this.y - 74,
          halfW: data.reach / 2,
          halfH: data.tall / 2,
        };
      }
    }
    if (this.pose === POSE_SPECIAL && this.attack && !this.attack.landed
      && this.spec.specialStyle === 'rush' && this.poseAge <= 15) {
      return {
        kind: 'special',
        data: ATTACKS.rush,
        x: this.x + this.facing * (HALF_WIDE + 14),
        y: this.y - 62,
        halfW: 34,
        halfH: 52,
      };
    }
    return null;
  }

  /** Meter bookkeeping shared by both ends of a landed blow. */
  addMeter(amount) {
    this.meter = Math.min(METER_FULL, this.meter + amount);
  }
}
