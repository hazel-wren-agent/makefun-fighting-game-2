// Boot and the one loop: pads are read every frame, the bout advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), and the painter draws what is
// there. The game moves between the title, the bout (call, fight, round over, match
// over) and a pause.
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

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('stage');
const live = document.getElementById('live');
const painter = createPainter(canvas);

function runShot(name) {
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

function runGame() {
  const pads = createPads();
  const sfx = createSfx();
  const juice = createJuice(seed);
  const bout = createBout(juice);
  let mode = 'title';
  let paused = false;
  let tick = 0;
  let accumulator = 0;
  let last = performance.now();
  let lastBanner = '';

  function announce(message) {
    live.textContent = message;
  }

  function playEvents(events) {
    for (const event of events) {
      if (event.type === 'swing') sfx.swing(event.heavy);
      else if (event.type === 'hit') sfx.hit(event.heavy);
      else if (event.type === 'block') sfx.block();
      else if (event.type === 'jump') sfx.jump();
      else if (event.type === 'special' || event.type === 'wave') sfx.special();
      else if (event.type === 'ko') sfx.ko();
      else if (event.type === 'bell') sfx.bell();
      else if (event.type === 'count') sfx.count();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    tick += 1;

    if (pads.tapped('Enter')) sfx.unlock();
    if (mode === 'title' && pads.tapped('Enter')) {
      startBout(bout);
      mode = 'match';
      paused = false;
      announce('Match started. Round 1.');
    } else if (mode === 'match' && bout.stage === STAGE_MATCH_OVER && pads.tapped('Enter')) {
      startBout(bout);
      paused = false;
      announce('Rematch. Round 1.');
    } else if (mode === 'match' && bout.stage === STAGE_MATCH_OVER && pads.tapped('KeyT')) {
      mode = 'title';
      announce('Ring Rivals. Press Enter to fight.');
    } else if (mode === 'match' && pads.tapped('Escape')) {
      paused = !paused;
      bout.banner = paused ? 'PAUSED' : '';
      announce(paused ? 'Paused.' : 'Playing.');
    }

    if (mode === 'match' && !paused) {
      while (accumulator >= TICK) {
        const events = stepBout(bout, [pads.pad(0), pads.pad(1)]);
        playEvents(events);
        accumulator -= TICK;
        if (bout.banner !== lastBanner) {
          lastBanner = bout.banner;
          if (bout.banner) announce(bout.banner);
          if (bout.stage === STAGE_MATCH_OVER && bout.winner !== null && bout.winner >= 0) {
            announce(`${bout.fighters[bout.winner].spec.name} wins the match.`);
          }
        }
      }
    } else {
      accumulator = 0;
    }
    pads.endStep();
    painter.paint({ mode, bout, juice, tick });
  }

  announce('Ring Rivals. Two players, one keyboard. Press Enter to fight.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
