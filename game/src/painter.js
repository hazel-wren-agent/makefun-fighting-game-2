// Everything the player sees, painted through one small Brush: the night rooftop
// arena, the two fighters posed by their state, the health bars with their trailing
// damage ghosts, the clock, the meters, and the title / round / winner banners. Pure
// canvas, no images: the stage can never fight the fighters for contrast.
import { FLOOR_Y, KEYMAPS, KEY_NAMES, METER_FULL, RIVALS, ROUNDS_NEEDED, SPECIAL_PRICE, STAGE_H, STAGE_W } from './tuning.js';
import { BODY_TALL, POSE_CHEER, POSE_DOWN, POSE_GUARD, POSE_REEL, POSE_SPECIAL, POSE_SWING } from './fighter.js';
import { secondsLeft, STAGE_FIGHT, STAGE_MATCH_OVER } from './bout.js';

export function createPainter(canvas) {
  const ctx = canvas.getContext('2d');
  const ghost = [100, 100]; // shown "recent damage" health, draining toward the real value

  // ---- the brush: every mark on the canvas goes through these few verbs --------

  function line(x1, y1, x2, y2, w, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }

  function disc(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function ring(x, y, r, w, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  function box(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }

  function poly(points, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
    ctx.closePath();
    ctx.fill();
  }

  function panel(x, y, w, h, r, fill, stroke, lw = 3) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  }

  function text(str, x, y, font, color, align = 'center', outline = null, lw = 5) {
    ctx.font = font;
    ctx.textAlign = align;
    if (outline) {
      ctx.lineWidth = lw;
      ctx.strokeStyle = outline;
      ctx.strokeText(str, x, y);
    }
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function verticalGradient(stops, y1) {
    const g = ctx.createLinearGradient(0, 0, 0, y1);
    for (const [at, color] of stops) g.addColorStop(at, color);
    return g;
  }

  function radialGlow(x, y, r, inner, outer) {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, inner);
    g.addColorStop(1, outer);
    return g;
  }

  function fitCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth || STAGE_W;
    const h = canvas.clientHeight || STAGE_H;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }
    const scale = Math.min(canvas.width / STAGE_W, canvas.height / STAGE_H);
    ctx.setTransform(scale, 0, 0, scale, (canvas.width - STAGE_W * scale) / 2, (canvas.height - STAGE_H * scale) / 2);
  }

  function paint(view) {
    fitCanvas();
    const { bout, juice, tick } = view;
    box(-80, -80, STAGE_W + 160, STAGE_H + 160, '#0d0719');
    const shake = juice.shakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);
    paintArena(tick);
    for (const shot of bout.shots) paintShot(shot, tick);
    // P2 first so P1's punches read on top when the fighters cross.
    paintFighter(bout.fighters[1], tick);
    paintFighter(bout.fighters[0], tick);
    paintParticles(juice);
    ctx.restore();
    if (view.mode === 'title') paintTitle(tick);
    else {
      paintHud(bout, tick);
      paintCallout(bout);
      if (bout.stage === STAGE_MATCH_OVER) paintMatchOver(bout, tick);
    }
    paintLabels(juice);
  }

  // ---- the arena -------------------------------------------------------------

  // [x, top, width] of each tower in the skyline.
  const TOWERS = [[0, 348, 110], [96, 290, 84], [168, 372, 126], [288, 310, 74], [846, 322, 92], [924, 262, 78], [988, 360, 112], [1090, 300, 86], [1160, 346, 120]];

  function paintArena(tick) {
    ctx.fillStyle = verticalGradient([[0, '#120a2e'], [0.55, '#3b1d63'], [1, '#c65a7a']], FLOOR_Y);
    ctx.fillRect(0, 0, STAGE_W, FLOOR_Y);
    for (let i = 0; i < 46; i += 1) {
      ctx.globalAlpha = 0.35 + 0.45 * Math.abs(Math.sin(tick * 0.02 + i));
      box((i * 173 + 41) % STAGE_W, (i * 97 + 23) % 300, 2.5, 2.5, '#ffffff');
    }
    ctx.globalAlpha = 1;
    // The big moon, its halo and its craters.
    ctx.fillStyle = radialGlow(1000, 168, 260, 'rgba(255,240,190,0.5)', 'rgba(255,240,190,0)');
    ctx.fillRect(640, 0, STAGE_W - 640, FLOOR_Y);
    disc(1000, 168, 74, '#ffedbe');
    disc(978, 154, 13, 'rgba(214,178,110,0.55)');
    disc(1018, 190, 9, 'rgba(214,178,110,0.55)');
    disc(1030, 142, 6, 'rgba(214,178,110,0.55)');
    // City silhouettes, lit window by lit window.
    for (let i = 0; i < TOWERS.length; i += 1) {
      const [x, top, w] = TOWERS[i];
      box(x, top, w, FLOOR_Y - top, '#1b0f38');
      for (let wy = top + 16; wy < FLOOR_Y - 24; wy += 24) {
        for (let wx = x + 9; wx < x + w - 11; wx += 21) {
          if ((wx * 7 + wy * 11 + i * 29) % 5 < 2) box(wx, wy, 8, 11, 'rgba(255,205,110,0.7)');
        }
      }
    }
    // Rooftop floor, a neon edge and perspective seams.
    box(0, FLOOR_Y, STAGE_W, STAGE_H - FLOOR_Y, '#241a44');
    box(0, FLOOR_Y, STAGE_W, 9, '#332662');
    box(0, FLOOR_Y + 9, STAGE_W, 3, '#ff4d7e');
    ctx.strokeStyle = 'rgba(150,120,255,0.32)';
    ctx.lineWidth = 2;
    for (let i = -6; i <= 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(640 + i * 44, FLOOR_Y + 13);
      ctx.lineTo(640 + i * 124, STAGE_H);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,77,126,0.18)';
    ctx.beginPath();
    ctx.ellipse(640, FLOOR_Y + 54, 420, 32, 0, 0, Math.PI * 2);
    ctx.stroke();
    // Corner posts with pennants, so the ring reads at a glance.
    for (const x of [70, 1210]) {
      const side = x < 640 ? 1 : -1;
      box(x - 7, FLOOR_Y - 128, 14, 128, '#0d0719');
      poly([[x, FLOOR_Y - 128], [x + side * 34, FLOOR_Y - 116], [x, FLOOR_Y - 104]], side > 0 ? '#12c9b2' : '#e83a4e');
    }
  }

  function paintShot(shot, tick) {
    const pulse = 1 + Math.sin(tick * 0.5) * 0.12;
    const core = ctx.createRadialGradient(shot.x, shot.y, 2, shot.x, shot.y, 40 * pulse);
    core.addColorStop(0, 'rgba(255,220,120,0.95)');
    core.addColorStop(0.45, 'rgba(255,110,60,0.8)');
    core.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(shot.x, shot.y, 40 * pulse, 0, Math.PI * 2);
    ctx.fill();
    disc(shot.x, shot.y, 11 * pulse, '#fff3c4');
  }

  // ---- fighters --------------------------------------------------------------

  // Where each joint sits for a fighter's current pose, as offsets from the shoulder.
  // Guard is the neutral pose; every other pose overrides the mitts (and sometimes the
  // feet) from it. Returns { frontHand, backHand, frontFoot, backFoot, lean }.
  function poseJoints(f, shoulderX, shoulderY, hipY, feetY, tick) {
    const dir = f.facing;
    const guard = {
      frontHand: { x: shoulderX + dir * 25, y: shoulderY + 8, r: 11.5 },
      backHand: { x: shoulderX + dir * 7, y: shoulderY + 15, r: 10.5 },
      frontFoot: { x: f.x + dir * 21 + Math.sin(f.stridePhase) * 13, y: feetY },
      backFoot: { x: f.x - dir * 19 + Math.sin(f.stridePhase + Math.PI) * 13, y: feetY },
      lean: 0,
    };
    if (f.pose === POSE_CHEER) {
      guard.frontHand = { x: shoulderX + dir * 9, y: shoulderY - 42 - Math.abs(Math.sin(tick * 0.14)) * 5, r: 12 };
      guard.backHand = { x: shoulderX - dir * 12, y: shoulderY + 20, r: 10.5 };
      return guard;
    }
    if (f.pose === POSE_REEL) {
      guard.frontHand = { x: shoulderX - dir * 4, y: shoulderY - 20, r: 11 };
      guard.backHand = { x: shoulderX - dir * 18, y: shoulderY - 6, r: 10.5 };
      guard.lean = -dir * 9;
      return guard;
    }
    if (f.guarding) {
      guard.frontHand = { x: shoulderX + dir * 24, y: shoulderY + 4, r: 11.5 };
      guard.backHand = { x: shoulderX + dir * 19, y: shoulderY + 19, r: 10.5 };
      guard.frontFoot = { x: f.x + dir * 15, y: feetY };
      guard.backFoot = { x: f.x - dir * 22, y: feetY };
      return guard;
    }
    if (f.pose === POSE_SPECIAL) {
      if (f.spec.specialStyle === 'rush') {
        guard.frontHand = { x: shoulderX + dir * 30, y: shoulderY + 10, r: 12.5 };
        guard.backHand = { x: shoulderX - dir * 22, y: shoulderY + 6, r: 10.5 };
        guard.lean = dir * 12;
      } else {
        const push = f.poseAge <= 12 ? f.poseAge / 12 : Math.max(0, 1 - (f.poseAge - 12) / 16);
        guard.frontHand = { x: shoulderX + dir * (16 + push * 22), y: shoulderY + 6, r: 11.5 };
        guard.backHand = { x: shoulderX + dir * (10 + push * 18), y: shoulderY + 18, r: 10.5 };
      }
      return guard;
    }
    if (f.pose === POSE_SWING && f.attack) {
      const { data, kind } = f.attack;
      const reach = kind === 'jab' ? 100 : 126;
      let ext;
      if (f.poseAge <= data.windup) ext = kind === 'heavy' ? -0.35 * (f.poseAge / data.windup) : 0.25 * (f.poseAge / data.windup);
      else if (f.poseAge <= data.windup + data.active) ext = 1;
      else ext = Math.max(0, 1 - (f.poseAge - data.windup - data.active) / data.recover);
      guard.frontHand = {
        x: shoulderX + dir * (14 + ext * reach),
        y: shoulderY + 6 - (kind === 'heavy' ? ext * 4 : 0),
        r: kind === 'heavy' ? 13.5 : 11.5,
      };
      guard.backHand = { x: shoulderX + dir * 5, y: shoulderY + 16, r: 10.5 };
      if (kind === 'heavy' && f.poseAge > data.windup) guard.lean = dir * 7;
      return guard;
    }
    void hipY;
    return guard;
  }

  /** VOLT's tall fin and scarf; MAGMA's horned headband — the silhouettes that tell them apart. */
  function paintCrown(f, headX, headY, dir) {
    const c = f.spec.paint;
    if (f.slot === 0) {
      poly([[headX - 4, headY - 11], [headX - dir * 3, headY - 34], [headX + dir * 9, headY - 12]], c.body);
      ctx.strokeStyle = c.trim;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX - dir * 10, headY + 8);
      ctx.quadraticCurveTo(headX - dir * 24, headY + 12, headX - dir * 30, headY + 4 + Math.sin(headX * 0.1) * 2);
      ctx.stroke();
    } else {
      box(headX - 14, headY - 12, 28, 7, c.trim);
      for (const side of [-1, 1]) {
        poly([[headX + side * 12, headY - 10], [headX + side * 21, headY - 22], [headX + side * 15, headY - 6]], '#f5f0e6');
      }
    }
  }

  function starMark(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = (i / 8) * Math.PI * 2;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      else ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
  }

  function paintFighter(f, tick) {
    const c = f.spec.paint;
    const dir = f.facing;
    const x = f.x;
    const feetY = f.y;
    ctx.fillStyle = 'rgba(8,4,20,0.4)';
    ctx.beginPath();
    ctx.ellipse(x, FLOOR_Y + 15, 44, 9, 0, 0, Math.PI * 2);
    ctx.fill();

    if (f.pose === POSE_DOWN) {
      // Down and out: body flat on the boards, mitts up, stars circling.
      const lieY = FLOOR_Y - 12;
      line(x - 34, lieY, x + 30, lieY - 4, 26, c.shade);
      line(x + 28, lieY - 4, x + 52, lieY - 16, 15, c.body);
      disc(x + 56, lieY - 18, 11, c.mitt);
      disc(x + 56 - 3, lieY - 22, 4, 'rgba(255,255,255,0.35)');
      disc(x - 46, lieY - 8, 14, c.skin);
      paintCrown(f, x - 46, lieY - 8, dir);
      ctx.fillStyle = '#ffe14d';
      for (let i = 0; i < 3; i += 1) {
        const a = tick * 0.09 + (i * Math.PI * 2) / 3;
        starMark(x - 46 + Math.cos(a) * 22, lieY - 30 + Math.sin(a) * 6, 5);
      }
      return;
    }

    const bob = f.pose === 'stand' ? Math.sin(tick * 0.11 + f.slot * 2.1) * 2.4 : 0;
    const airborne = feetY < FLOOR_Y - 2;
    const hipY = feetY - 52 + bob * 0.4;
    const shoulderY = feetY - 96 + bob;
    const joints = poseJoints(f, x + dir * 2, shoulderY, hipY, feetY, tick);
    const shoulderX = x + joints.lean + dir * 2;
    // Recompute the mitts against the leaned shoulder.
    const hands = poseJoints(f, shoulderX, shoulderY, hipY, feetY, tick);
    const feet = hands;
    if (airborne) {
      feet.frontFoot = { x: x + dir * 16, y: feetY - 15 };
      feet.backFoot = { x: x - dir * 13, y: feetY - 24 };
    }
    // Legs.
    line(x - 4, hipY, feet.backFoot.x, feet.backFoot.y - 4, 13, c.shade);
    line(x + 4, hipY, feet.frontFoot.x, feet.frontFoot.y - 4, 13, c.shade);
    ctx.fillStyle = c.trim;
    ctx.beginPath();
    ctx.ellipse(feet.backFoot.x + dir * 3, feet.backFoot.y - 2, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(feet.frontFoot.x + dir * 3, feet.frontFoot.y - 2, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Torso.
    line(x, hipY + 4, shoulderX, shoulderY, 30, c.body);
    line(x, hipY - 2, shoulderX, shoulderY + 12, 30, c.shade);
    box(Math.min(x, shoulderX) - 3, hipY - 4, Math.abs(shoulderX - x) + 6, 6, c.trim);
    // Arms: back arm first, then the front arm and its mitt.
    line(shoulderX, shoulderY + 4, hands.backHand.x, hands.backHand.y, 11, c.shade);
    disc(hands.backHand.x, hands.backHand.y, hands.backHand.r, c.mitt);
    line(shoulderX, shoulderY + 2, hands.frontHand.x, hands.frontHand.y, 12, c.body);
    disc(hands.frontHand.x, hands.frontHand.y, hands.frontHand.r, c.mitt);
    disc(hands.frontHand.x - hands.frontHand.r * 0.3, hands.frontHand.y - hands.frontHand.r * 0.35, hands.frontHand.r * 0.38, 'rgba(255,255,255,0.35)');

    if (f.guarding) {
      // A guard reads as a crescent shield on the fighter's facing side.
      for (const [w, color] of [[11, 'rgba(140,205,255,0.3)'], [5, 'rgba(140,205,255,0.85)']]) {
        ctx.strokeStyle = color;
        ctx.lineWidth = w;
        ctx.beginPath();
        ctx.arc(x + dir * 34, feetY - 66, 47, -1.15, 1.15, dir < 0);
        ctx.stroke();
      }
    }

    // Head.
    const headX = shoulderX + dir * 3 + (f.pose === POSE_REEL ? -dir * 4 : 0);
    const headY = shoulderY - 17;
    disc(headX, headY, 14.5, c.skin);
    paintCrown(f, headX, headY, dir);
    // Eye: a single determined dot on the facing side.
    disc(headX + dir * 6, headY + 1, 2.2, '#22162e');
  }

  function paintParticles(juice) {
    for (const p of juice.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = p.shape === 'puff' ? alpha * 0.8 : alpha;
      if (p.shape === 'spark') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size * 1.7, -p.size * 0.36, p.size * 3.4, p.size * 0.72);
        ctx.restore();
      } else {
        disc(p.x, p.y, p.size * (1.6 - alpha * 0.6), p.color);
      }
    }
    ctx.globalAlpha = 1;
  }

  function paintLabels(juice) {
    for (const t of juice.labels) {
      const alpha = Math.max(0, t.life / t.maxLife);
      ctx.globalAlpha = alpha;
      text(t.text, t.x, t.y, '900 25px "Arial Black", Arial, sans-serif', t.color, 'center', 'rgba(20,8,32,0.85)', 5);
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD and screens ---------------------------------------------------------

  // One fighter's vitals: name, round pips, health bar with its ghost, meter below.
  function vitals(f, x, flip, tick) {
    const w = 546;
    const y = 38;
    if (ghost[f.slot] > f.health) ghost[f.slot] = Math.max(f.health, ghost[f.slot] - 0.35);
    else ghost[f.slot] = f.health;
    const nameX = flip ? x + w : x;
    const align = flip ? 'right' : 'left';
    text(f.spec.name, nameX, y - 10, '900 24px "Arial Black", Arial, sans-serif', f.spec.paint.glow, align, 'rgba(20,8,32,0.9)', 6);
    const nameW = ctx.measureText(f.spec.name).width;
    for (let i = 0; i < ROUNDS_NEEDED; i += 1) {
      const px = flip ? x + w - nameW - 30 - i * 20 : x + nameW + 30 + i * 20;
      disc(px, y - 18, 7, i < f.rounds ? '#ffd23e' : 'rgba(255,255,255,0.25)');
    }
    panel(x - 4, y - 4, w + 8, 30, 8, 'rgba(12,6,26,0.85)', null);
    const gx = flip ? x + w - (ghost[f.slot] / 100) * w : x;
    box(gx, y, (ghost[f.slot] / 100) * w, 22, '#ff8f6b');
    const grad = ctx.createLinearGradient(x, y, x, y + 22);
    grad.addColorStop(0, '#ffe14d');
    grad.addColorStop(1, '#ff9a2e');
    ctx.fillStyle = grad;
    const hx = flip ? x + w - (f.health / 100) * w : x;
    ctx.fillRect(hx, y, (f.health / 100) * w, 22);
    // Meter under the health bar; it pulses once the special is affordable.
    const my = y + 30;
    panel(x - 4, my - 3, w + 8, 15, 7, 'rgba(12,6,26,0.85)', null);
    const ready = f.meter >= SPECIAL_PRICE;
    const mw = (f.meter / METER_FULL) * w;
    box(flip ? x + w - mw : x, my, mw, 9, ready ? (Math.sin(tick * 0.25) > 0 ? '#35f0ff' : '#19b8cc') : '#2e7f9e');
    text(
      ready ? `${f.spec.special} READY — ${KEY_NAMES[KEYMAPS[f.slot].special]}` : f.spec.special,
      flip ? x + w : x, my + 24, '700 11px Arial, sans-serif', 'rgba(230,222,255,0.8)', align,
    );
  }

  function paintHud(bout, tick) {
    vitals(bout.fighters[0], 46, false, tick);
    vitals(bout.fighters[1], 688, true, tick);
    // Clock.
    const secs = secondsLeft(bout);
    panel(592, 30, 96, 74, 12, 'rgba(16,8,34,0.88)', '#ffd23e', 3);
    text(String(secs), 640, 84, '900 44px "Arial Black", Arial, sans-serif', secs <= 10 && bout.stage === STAGE_FIGHT ? '#ff5a5a' : '#ffffff');
    text(`ROUND ${bout.round}`, 640, 100, '700 12px Arial, sans-serif', '#cdbcf5');
    // Controls hint, small and low, so a new pair of players can sit down and play.
    text(
      'P1  A D move · W jump · S block · F light · G heavy · H special        P2  ◀ ▶ move · ▲ jump · ▼ block · K light · L heavy · P special',
      640, 706, '600 15px Arial, sans-serif', 'rgba(230,222,255,0.55)',
    );
  }

  function paintCallout(bout) {
    if (!bout.callout) return;
    const pop = Math.min(1, bout.phaseTime / 7);
    const scale = 0.7 + 0.3 * pop;
    ctx.save();
    ctx.translate(640, 268);
    ctx.scale(scale, scale);
    text(bout.callout, 0, 0, '900 92px "Arial Black", Arial, sans-serif', bout.callout === 'K.O.!' ? '#ff4757' : '#ffd23e', 'center', 'rgba(20,8,32,0.92)', 14);
    ctx.restore();
  }

  function paintTitle(tick) {
    box(0, 0, STAGE_W, STAGE_H, 'rgba(14,7,30,0.45)');
    const logoX = 640 - ctx.measureText('RING RIVALS').width / 2;
    ctx.font = '900 108px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(20,8,32,0.95)';
    ctx.strokeText('RING', logoX, 168);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('RING', logoX, 168);
    const rivalsX = logoX + ctx.measureText('RING ').width;
    ctx.strokeText('RIVALS', rivalsX, 168);
    ctx.fillStyle = '#35f0ff';
    ctx.fillText('RIVALS', rivalsX, 168);
    text('Two fighters. One keyboard. First to take 2 rounds.', 640, 214, '700 25px Arial, sans-serif', '#efe9ff');
    controlCard(0, 120, 236);
    controlCard(1, 830, 236);
    if (Math.sin(tick * 0.07) > -0.25) {
      text('PRESS ENTER TO FIGHT', 640, 660, '900 34px "Arial Black", Arial, sans-serif', '#ffffff', 'center', 'rgba(20,8,32,0.9)', 8);
    }
  }

  function controlCard(slot, x, y) {
    const spec = RIVALS[slot];
    const keys = KEYMAPS[slot];
    panel(x, y, 330, 208, 16, 'rgba(16,9,36,0.88)', spec.paint.body, 3);
    text(`P${slot + 1} · ${spec.name}`, x + 22, y + 42, '900 27px "Arial Black", Arial, sans-serif', spec.paint.glow, 'left');
    text(spec.title, x + 22, y + 66, '600 16px Arial, sans-serif', '#cdbcf5', 'left');
    const rows = [
      ['Move', `${KEY_NAMES[keys.back]} ${KEY_NAMES[keys.fwd]}`],
      ['Jump', KEY_NAMES[keys.up]],
      ['Block', KEY_NAMES[keys.guard]],
      ['Light · Heavy', `${KEY_NAMES[keys.jab]} · ${KEY_NAMES[keys.heavy]}`],
      ['Special', `${KEY_NAMES[keys.special]} — ${spec.special}`],
    ];
    rows.forEach(([label, keysText], i) => {
      const ry = y + 100 + i * 24;
      text(label, x + 22, ry, '600 17px Arial, sans-serif', '#efe9ff', 'left');
      text(keysText, x + 308, ry, '600 17px Arial, sans-serif', '#ffd23e', 'right');
    });
  }

  function paintMatchOver(bout, tick) {
    const winner = bout.fighters[bout.winner] ?? bout.fighters[0];
    box(0, 120, STAGE_W, 210, 'rgba(14,7,30,0.5)');
    text(`${winner.spec.name} WINS!`, 640, 232, '900 84px "Arial Black", Arial, sans-serif', winner.spec.paint.glow, 'center', 'rgba(20,8,32,0.95)', 14);
    text(
      `${winner.spec.name}, ${winner.spec.title}, takes the match ${winner.rounds}–${bout.fighters[1 - winner.slot].rounds}`,
      640, 276, '700 24px Arial, sans-serif', '#efe9ff',
    );
    if (Math.sin(tick * 0.07) > -0.25) {
      text('ENTER — REMATCH        T — TITLE', 640, 318, '900 26px "Arial Black", Arial, sans-serif', '#efe9ff');
    }
  }

  return { paint };
}
