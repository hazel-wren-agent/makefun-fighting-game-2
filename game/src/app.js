// Boot and the one loop, held in a small Game object: pads are read every frame, the
// bout advances in fixed 1/60 s steps (several in a slow frame, none in a fast one),
// and the painter draws what is there. The game moves between the title, the bout
// (call, fight, round over, match over) and a pause.
//
// ?shot=title|clash|special|ko (with &seed=N) stages that scene instead of running the
// loop, paints it twice and sets window.__shotReady for a screenshot.
import { TICK } from './tuning.js';
import { createSfx } from './sfx.js';
import { createJuice } from './juice.js';
import { createPads } from './pads.js';
import { createBout, startBout, stepBout, STAGE_MATCH_OVER } from './bout.js';
import { createPainter } from './painter.js';
import { stageScene } from './tableau.js';

const MAX_FRAME = 0.25;
const SOUND_FOR_EVENT = {
  swing: (sfx, e) => sfx.swing(e.heavy),
  hit: (sfx, e) => sfx.hit(e.heavy),
  block: (sfx) => sfx.block(),
  jump: (sfx) => sfx.jump(),
  special: (sfx) => sfx.special(),
  wave: (sfx) => sfx.special(),
  ko: (sfx) => sfx.ko(),
  bell: (sfx) => sfx.bell(),
  count: (sfx) => sfx.count(),
};

function readQuery() {
  const params = new URLSearchParams(window.location.search);
  const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
  return {
    shot: params.get('shot'),
    seed: Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296),
  };
}

class Game {
  constructor(canvas, live, seed) {
    this.pads = createPads();
    this.sfx = createSfx();
    this.juice = createJuice(seed);
    this.bout = createBout(this.juice);
    this.painter = createPainter(canvas);
    this.live = live;
    this.mode = 'title';
    this.paused = false;
    this.tick = 0;
    this.accumulator = 0;
    this.last = performance.now();
    this.lastBanner = '';
  }

  say(message) { this.live.textContent = message; }

  sound(events) {
    for (const event of events) SOUND_FOR_EVENT[event.type]?.(this.sfx, event);
  }

  // Menus and pause: Enter starts and rematches, T returns to the title, Esc pauses.
  handleMenus() {
    const { pads, bout } = this;
    if (pads.tapped('Enter')) this.sfx.unlock();
    if (this.mode === 'title' && pads.tapped('Enter')) {
      startBout(bout);
      this.mode = 'match';
      this.paused = false;
      this.say('Match started. Round 1.');
    } else if (this.mode === 'match' && bout.stage === STAGE_MATCH_OVER && pads.tapped('Enter')) {
      startBout(bout);
      this.paused = false;
      this.say('Rematch. Round 1.');
    } else if (this.mode === 'match' && bout.stage === STAGE_MATCH_OVER && pads.tapped('KeyT')) {
      this.mode = 'title';
      this.say('Ring Rivals. Press Enter to fight.');
    } else if (this.mode === 'match' && pads.tapped('Escape')) {
      this.paused = !this.paused;
      bout.callout = this.paused ? 'PAUSED' : '';
      this.say(this.paused ? 'Paused.' : 'Playing.');
    }
  }

  // One animation frame: advance the bout in fixed steps, then paint.
  frame(now) {
    requestAnimationFrame((t) => this.frame(t));
    this.accumulator += Math.min((now - this.last) / 1000, MAX_FRAME);
    this.last = now;
    this.tick += 1;
    this.handleMenus();
    if (this.mode === 'match' && !this.paused) {
      while (this.accumulator >= TICK) {
        const events = stepBout(this.bout, [this.pads.pad(0), this.pads.pad(1)]);
        this.sound(events);
        this.accumulator -= TICK;
        if (this.bout.callout !== this.lastBanner) this.announceBanner();
      }
    } else {
      this.accumulator = 0;
    }
    this.pads.endStep();
    this.painter.paint({ mode: this.mode, bout: this.bout, juice: this.juice, tick: this.tick });
  }

  announceBanner() {
    this.lastBanner = this.bout.callout;
    if (this.bout.callout) this.say(this.bout.callout);
    if (this.bout.stage === STAGE_MATCH_OVER && this.bout.winner !== null && this.bout.winner >= 0) {
      this.say(`${this.bout.fighters[this.bout.winner].spec.name} wins the match.`);
    }
  }

  start() {
    this.say('Ring Rivals. Two players, one keyboard. Press Enter to fight.');
    requestAnimationFrame((t) => this.frame(t));
  }
}

function runShot(name, seed, painter) {
  const view = stageScene(name, seed);
  let painted = 0;
  function paintFrame() {
    painter.paint({ ...view, tick: 40 });
    painted += 1;
    if (painted < 2) requestAnimationFrame(paintFrame);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paintFrame);
}

const { shot, seed } = readQuery();
const canvas = document.getElementById('stage');
const live = document.getElementById('live');
if (shot) runShot(shot, seed, createPainter(canvas));
else new Game(canvas, live, seed).start();
