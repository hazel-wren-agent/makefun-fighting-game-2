// Everything the player sees: the night rooftop arena, the two fighters posed by
// their state (guard, jab, haymaker wind-up, guard shield, reeling, down,
// celebrating), the health bars with their trailing damage ghosts, the clock, the
// meters, and the title / round / winner banners. Pure canvas, no images: the stage
// can never fight the fighters for contrast.
import { FLOOR_Y, KEYMAPS, KEY_NAMES, METER_FULL, METER_SPECIAL_COST, RIVALS, ROUNDS_NEEDED, STAGE_H, STAGE_W } from './tuning.js';
import { BODY_TALL, POSE_CHEER, POSE_DOWN, POSE_GUARD, POSE_REEL, POSE_SPECIAL, POSE_SWING } from './fighter.js';
import { secondsLeft, STAGE_FIGHT, STAGE_MATCH_OVER } from './bout.js';

export function createPainter(canvas) {
  const ctx = canvas.getContext('2d');
  const ghost = [100, 100]; // shown "recent damage" health, draining toward the real value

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
    ctx.fillStyle = '#0d0719';
    ctx.fillRect(-80, -80, STAGE_W + 160, STAGE_H + 160);
    const shake = juice.shakeOffset();
    ctx.save();
    ctx.translate(shake.x, shake.y);
    paintArena(tick);
    for (const wave of bout.waves) paintWave(wave, tick);
    // P2 first so P1's punches read on top when the fighters cross.
    paintFighter(bout.fighters[1], tick);
    paintFighter(bout.fighters[0], tick);
    paintParticles(juice);
    ctx.restore();
    if (view.mode === 'title') paintTitle(tick);
    else {
      paintHud(bout, tick);
      paintBanner(bout);
      if (bout.stage === STAGE_MATCH_OVER) paintMatchOver(bout, tick);
    }
    paintLabels(juice);
  }

  // ---- the arena -----------------------------------------------------------

  function paintArena(tick) {
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, '#120a2e');
    sky.addColorStop(0.55, '#3b1d63');
    sky.addColorStop(1, '#c65a7a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, STAGE_W, FLOOR_Y);
    // Stars, twinkling slowly.
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    for (let i = 0; i < 46; i += 1) {
      const sx = (i * 173 + 41) % STAGE_W;
      const sy = (i * 97 + 23) % 300;
      const tw = 0.35 + 0.45 * Math.abs(Math.sin(tick * 0.02 + i));
      ctx.globalAlpha = tw;
      ctx.fillRect(sx, sy, 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
    // The big moon and its halo.
    const moonX = 1000, moonY = 168, moonR = 74;
    const halo = ctx.createRadialGradient(moonX, moonY, 10, moonX, moonY, 260);
    halo.addColorStop(0, 'rgba(255,240,190,0.5)');
    halo.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(640, 0, STAGE_W - 640, FLOOR_Y);
    ctx.fillStyle = '#ffedbe';
    ctx.beginPath(); ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(214,178,110,0.55)';
    ctx.beginPath(); ctx.arc(moonX - 22, moonY - 14, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(moonX + 18, moonY + 22, 9, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(moonX + 30, moonY - 26, 6, 0, Math.PI * 2); ctx.fill();
    // City silhouettes with lit windows.
    ctx.fillStyle = '#1b0f38';
    const blocks = [[0, 348, 110], [96, 290, 84], [168, 372, 126], [288, 310, 74], [846, 322, 92], [924, 262, 78], [988, 360, 112], [1090, 300, 86], [1160, 346, 120]];
    for (const [x, top, w] of blocks) ctx.fillRect(x, top, w, FLOOR_Y - top);
    ctx.fillStyle = 'rgba(255,205,110,0.7)';
    for (let i = 0; i < blocks.length; i += 1) {
      const [x, top, w] = blocks[i];
      for (let wy = top + 16; wy < FLOOR_Y - 24; wy += 24) {
        for (let wx = x + 9; wx < x + w - 11; wx += 21) {
          if ((wx * 7 + wy * 11 + i * 29) % 5 < 2) ctx.fillRect(wx, wy, 8, 11);
        }
      }
    }
    // Rooftop floor, a neon edge and perspective seams.
    ctx.fillStyle = '#241a44';
    ctx.fillRect(0, FLOOR_Y, STAGE_W, STAGE_H - FLOOR_Y);
    ctx.fillStyle = '#332662';
    ctx.fillRect(0, FLOOR_Y, STAGE_W, 9);
    ctx.fillStyle = '#ff4d7e';
    ctx.fillRect(0, FLOOR_Y + 9, STAGE_W, 3);
    ctx.strokeStyle = 'rgba(150,120,255,0.32)';
    ctx.lineWidth = 2;
    for (let i = -6; i <= 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(640 + i * 44, FLOOR_Y + 13);
      ctx.lineTo(640 + i * 124, STAGE_H);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,77,126,0.18)';
    ctx.beginPath(); ctx.ellipse(640, FLOOR_Y + 54, 420, 32, 0, 0, Math.PI * 2); ctx.stroke();
    // Corner posts with pennants, so the ring reads at a glance.
    for (const x of [70, 1210]) {
      ctx.fillStyle = '#0d0719';
      ctx.fillRect(x - 7, FLOOR_Y - 128, 14, 128);
      ctx.fillStyle = x < 640 ? '#12c9b2' : '#e83a4e';
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y - 128);
      ctx.lineTo(x + (x < 640 ? 34 : -34), FLOOR_Y - 116);
      ctx.lineTo(x, FLOOR_Y - 104);
      ctx.closePath(); ctx.fill();
    }
  }

  // ---- fighters ------------------------------------------------------------

  function limb(x1, y1, x2, y2, width, color) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }

  function mitt(x, y, r, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.35, r * 0.38, 0, Math.PI * 2); ctx.fill();
  }

  function starMark(x, y, r) {
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = (i / 8) * Math.PI * 2;
      if (i === 0) ctx.moveTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
      else ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad);
    }
    ctx.closePath(); ctx.fill();
  }

  function paintFighter(f, tick) {
    const c = f.spec.paint;
    const dir = f.facing;
    const x = f.x;
    const feetY = f.y;
    ctx.fillStyle = 'rgba(8,4,20,0.4)';
    ctx.beginPath(); ctx.ellipse(x, FLOOR_Y + 15, 44, 9, 0, 0, Math.PI * 2); ctx.fill();

    if (f.pose === POSE_DOWN) {
      // Down and out: body flat on the boards, mitts up, stars circling.
      const lieY = FLOOR_Y - 12;
      limb(x - 34, lieY, x + 30, lieY - 4, 26, c.shade);
      limb(x + 28, lieY - 4, x + 52, lieY - 16, 15, c.body);
      mitt(x + 56, lieY - 18, 11, c.mitt);
      ctx.fillStyle = c.skin;
      ctx.beginPath(); ctx.arc(x - 46, lieY - 8, 14, 0, Math.PI * 2); ctx.fill();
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
    let lean = 0;
    if (f.pose === POSE_REEL) lean = -dir * 9;
    if (f.pose === POSE_SPECIAL && f.spec.specialStyle === 'rush') lean = dir * 12;
    if (f.pose === POSE_SWING && f.attack?.kind === 'heavy' && f.poseAge > f.attack.data.windup) lean = dir * 7;
    const shoulderX = x + lean + dir * 2;
    const shoulderY = feetY - 96 + bob;

    // Legs.
    const stepA = Math.sin(f.stridePhase) * 13;
    const stepB = Math.sin(f.stridePhase + Math.PI) * 13;
    let frontFoot = { x: x + dir * 21 + stepA, y: feetY };
    let backFoot = { x: x - dir * 19 + stepB, y: feetY };
    if (airborne) {
      frontFoot = { x: x + dir * 16, y: feetY - 15 };
      backFoot = { x: x - dir * 13, y: feetY - 24 };
    }
    if (f.guarding) {
      frontFoot = { x: x + dir * 15, y: feetY };
      backFoot = { x: x - dir * 22, y: feetY };
    }
    limb(x - 4, hipY, backFoot.x, backFoot.y - 4, 13, c.shade);
    limb(x + 4, hipY, frontFoot.x, frontFoot.y - 4, 13, c.shade);
    ctx.fillStyle = c.trim;
    ctx.beginPath(); ctx.ellipse(backFoot.x + dir * 3, backFoot.y - 2, 11, 5, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(frontFoot.x + dir * 3, frontFoot.y - 2, 11, 5, 0, 0, Math.PI * 2); ctx.fill();

    // Torso.
    limb(x, hipY + 4, shoulderX, shoulderY, 30, c.body);
    limb(x, hipY - 2, shoulderX, shoulderY + 12, 30, c.shade);
    ctx.fillStyle = c.trim;
    ctx.fillRect(Math.min(x, shoulderX) - 3, hipY - 4, Math.abs(shoulderX - x) + 6, 6);

    // Arms: mitts per pose.
    const hands = mittSpots(f, shoulderX, shoulderY, tick);
    limb(shoulderX, shoulderY + 4, hands.back.x, hands.back.y, 11, c.shade);
    mitt(hands.back.x, hands.back.y, 10.5, c.mitt);
    limb(shoulderX, shoulderY + 2, hands.front.x, hands.front.y, 12, c.body);
    mitt(hands.front.x, hands.front.y, hands.frontR, c.mitt);

    if (f.guarding) {
      ctx.strokeStyle = 'rgba(140,205,255,0.85)';
      ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(x + dir * 34, feetY - 66, 47, -1.15, 1.15, dir < 0); ctx.stroke();
      ctx.strokeStyle = 'rgba(140,205,255,0.3)';
      ctx.lineWidth = 11;
      ctx.beginPath(); ctx.arc(x + dir * 34, feetY - 66, 47, -1.15, 1.15, dir < 0); ctx.stroke();
    }

    // Head.
    const headX = shoulderX + dir * 3 + (f.pose === POSE_REEL ? -dir * 4 : 0);
    const headY = shoulderY - 17;
    ctx.fillStyle = c.skin;
    ctx.beginPath(); ctx.arc(headX, headY, 14.5, 0, Math.PI * 2); ctx.fill();
    paintCrown(f, headX, headY, dir);
    // Eye: a single determined dot on the facing side.
    ctx.fillStyle = '#22162e';
    ctx.beginPath(); ctx.arc(headX + dir * 6, headY + 1, 2.2, 0, Math.PI * 2); ctx.fill();
  }

  /** VOLT's tall fin and scarf; MAGMA's horned headband — the silhouettes that tell them apart. */
  function paintCrown(f, headX, headY, dir) {
    const c = f.spec.paint;
    if (f.slot === 0) {
      ctx.fillStyle = c.body;
      ctx.beginPath();
      ctx.moveTo(headX - 4, headY - 11);
      ctx.lineTo(headX - dir * 3, headY - 34);
      ctx.lineTo(headX + dir * 9, headY - 12);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = c.trim;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(headX - dir * 10, headY + 8);
      ctx.quadraticCurveTo(headX - dir * 24, headY + 12, headX - dir * 30, headY + 4 + Math.sin(headX * 0.1) * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = c.trim;
      ctx.fillRect(headX - 14, headY - 12, 28, 7);
      ctx.fillStyle = '#f5f0e6';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(headX + side * 12, headY - 10);
        ctx.lineTo(headX + side * 21, headY - 22);
        ctx.lineTo(headX + side * 15, headY - 6);
        ctx.closePath(); ctx.fill();
      }
    }
  }

  /** Where the mitts are this frame, from the fighter's pose and move phase. */
  function mittSpots(f, sx, sy, tick) {
    const dir = f.facing;
    const guard = { front: { x: sx + dir * 25, y: sy + 8 }, back: { x: sx + dir * 7, y: sy + 15 }, frontR: 11.5 };
    if (f.pose === POSE_CHEER) {
      return { front: { x: sx + dir * 9, y: sy - 42 - Math.abs(Math.sin(tick * 0.14)) * 5 }, back: { x: sx - dir * 12, y: sy + 20 }, frontR: 12 };
    }
    if (f.pose === POSE_REEL) {
      return { front: { x: sx - dir * 4, y: sy - 20 }, back: { x: sx - dir * 18, y: sy - 6 }, frontR: 11 };
    }
    if (f.guarding) {
      return { front: { x: sx + dir * 24, y: sy + 4 }, back: { x: sx + dir * 19, y: sy + 19 }, frontR: 11.5 };
    }
    if (f.pose === POSE_SPECIAL) {
      if (f.spec.specialStyle === 'rush') {
        return { front: { x: sx + dir * 30, y: sy + 10 }, back: { x: sx - dir * 22, y: sy + 6 }, frontR: 12.5 };
      }
      const push = f.poseAge <= 12 ? f.poseAge / 12 : Math.max(0, 1 - (f.poseAge - 12) / 16);
      return { front: { x: sx + dir * (16 + push * 22), y: sy + 6 }, back: { x: sx + dir * (10 + push * 18), y: sy + 18 }, frontR: 11.5 };
    }
    if (f.pose === POSE_SWING && f.attack) {
      const { data, kind } = f.attack;
      const reach = kind === 'jab' ? 100 : 126;
      let ext;
      if (f.poseAge <= data.windup) ext = kind === 'heavy' ? -0.35 * (f.poseAge / data.windup) : 0.25 * (f.poseAge / data.windup);
      else if (f.poseAge <= data.windup + data.active) ext = 1;
      else ext = Math.max(0, 1 - (f.poseAge - data.windup - data.active) / data.recover);
      return {
        front: { x: sx + dir * (14 + ext * reach), y: sy + 6 - (kind === 'heavy' ? ext * 4 : 0) },
        back: { x: sx + dir * 5, y: sy + 16 },
        frontR: kind === 'heavy' ? 13.5 : 11.5,
      };
    }
    return guard;
  }

  function paintWave(wave, tick) {
    const pulse = 1 + Math.sin(tick * 0.5) * 0.12;
    const glow = ctx.createRadialGradient(wave.x, wave.y, 2, wave.x, wave.y, 40 * pulse);
    glow.addColorStop(0, 'rgba(255,220,120,0.95)');
    glow.addColorStop(0.45, 'rgba(255,110,60,0.8)');
    glow.addColorStop(1, 'rgba(255,60,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(wave.x, wave.y, 40 * pulse, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(wave.x, wave.y, 11 * pulse, 0, Math.PI * 2); ctx.fill();
  }

  function paintParticles(juice) {
    for (const p of juice.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = p.shape === 'puff' ? alpha * 0.8 : alpha;
      ctx.fillStyle = p.color;
      if (p.shape === 'spark') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(Math.atan2(p.vy, p.vx));
        ctx.fillRect(-p.size * 1.7, -p.size * 0.36, p.size * 3.4, p.size * 0.72);
        ctx.restore();
      } else {
        ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - alpha * 0.6), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function paintLabels(juice) {
    ctx.textAlign = 'center';
    for (const t of juice.labels) {
      const alpha = Math.max(0, t.life / t.maxLife);
      ctx.globalAlpha = alpha;
      ctx.font = '900 25px "Arial Black", Arial, sans-serif';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(20,8,32,0.85)';
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD and screens -----------------------------------------------------

  function paintHud(bout, tick) {
    for (const f of bout.fighters) {
      if (ghost[f.slot] > f.health) ghost[f.slot] = Math.max(f.health, ghost[f.slot] - 0.35);
      else ghost[f.slot] = f.health;
    }
    healthBar(bout.fighters[0], 46, false, tick);
    healthBar(bout.fighters[1], 688, true, tick);
    // Clock.
    const secs = secondsLeft(bout);
    ctx.fillStyle = 'rgba(16,8,34,0.88)';
    roundRect(592, 30, 96, 74, 12); ctx.fill();
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 3;
    roundRect(592, 30, 96, 74, 12); ctx.stroke();
    ctx.fillStyle = secs <= 10 && bout.stage === STAGE_FIGHT ? '#ff5a5a' : '#ffffff';
    ctx.font = '900 44px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(secs), 640, 84);
    ctx.font = '700 12px Arial, sans-serif';
    ctx.fillStyle = '#cdbcf5';
    ctx.fillText(`ROUND ${bout.round}`, 640, 100);
    // Controls hint, small and low, so a new pair of players can sit down and play.
    ctx.font = '600 15px Arial, sans-serif';
    ctx.fillStyle = 'rgba(230,222,255,0.55)';
    ctx.textAlign = 'center';
    ctx.fillText('P1  A D move · W jump · S block · F light · G heavy · H special        P2  ◀ ▶ move · ▲ jump · ▼ block · K light · L heavy · P special', 640, 706);
  }

  function healthBar(f, x, flip, tick) {
    const w = 546;
    const y = 38;
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.font = '900 24px "Arial Black", Arial, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(20,8,32,0.9)';
    const nameX = flip ? x + w : x;
    ctx.strokeText(f.spec.name, nameX, y - 10);
    ctx.fillStyle = f.spec.paint.glow;
    ctx.fillText(f.spec.name, nameX, y - 10);
    // Round pips beside the name, clear of its glyphs.
    const nameW = ctx.measureText(f.spec.name).width;
    for (let i = 0; i < ROUNDS_NEEDED; i += 1) {
      const px = flip ? x + w - nameW - 30 - i * 20 : x + nameW + 30 + i * 20;
      ctx.beginPath(); ctx.arc(px, y - 18, 7, 0, Math.PI * 2);
      ctx.fillStyle = i < f.rounds ? '#ffd23e' : 'rgba(255,255,255,0.25)';
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(12,6,26,0.85)';
    roundRect(x - 4, y - 4, w + 8, 30, 8); ctx.fill();
    const gx = flip ? x + w - (ghost[f.slot] / 100) * w : x;
    ctx.fillStyle = '#ff8f6b';
    ctx.fillRect(flip ? gx : x, y, (ghost[f.slot] / 100) * w, 22);
    const hx = flip ? x + w - (f.health / 100) * w : x;
    const grad = ctx.createLinearGradient(x, y, x, y + 22);
    grad.addColorStop(0, '#ffe14d');
    grad.addColorStop(1, '#ff9a2e');
    ctx.fillStyle = grad;
    ctx.fillRect(hx, y, (f.health / 100) * w, 22);
    // Meter under the health bar; it pulses once the special is affordable.
    const my = y + 30;
    ctx.fillStyle = 'rgba(12,6,26,0.85)';
    roundRect(x - 4, my - 3, w + 8, 15, 7); ctx.fill();
    const ready = f.meter >= METER_SPECIAL_COST;
    ctx.fillStyle = ready ? (Math.sin(tick * 0.25) > 0 ? '#35f0ff' : '#19b8cc') : '#2e7f9e';
    const mw = (f.meter / METER_FULL) * w;
    ctx.fillRect(flip ? x + w - mw : x, my, mw, 9);
    ctx.font = '700 11px Arial, sans-serif';
    ctx.fillStyle = 'rgba(230,222,255,0.8)';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText(ready ? `${f.spec.special} READY — ${KEY_NAMES[KEYMAPS[f.slot].special]}` : f.spec.special, flip ? x + w : x, my + 24);
  }

  function paintBanner(bout) {
    if (!bout.banner) return;
    const pop = Math.min(1, bout.stageAge / 7);
    const scale = 0.7 + 0.3 * pop;
    ctx.save();
    ctx.translate(640, 268);
    ctx.scale(scale, scale);
    ctx.font = '900 92px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(20,8,32,0.92)';
    ctx.strokeText(bout.banner, 0, 0);
    ctx.fillStyle = bout.banner === 'K.O.!' ? '#ff4757' : '#ffd23e';
    ctx.fillText(bout.banner, 0, 0);
    ctx.restore();
  }

  function paintTitle(tick) {
    ctx.fillStyle = 'rgba(14,7,30,0.45)';
    ctx.fillRect(0, 0, STAGE_W, STAGE_H);
    ctx.font = '900 108px "Arial Black", Arial, sans-serif';
    ctx.lineWidth = 18;
    ctx.strokeStyle = 'rgba(20,8,32,0.95)';
    const logoX = 640 - ctx.measureText('RING RIVALS').width / 2;
    ctx.textAlign = 'left';
    ctx.strokeText('RING', logoX, 168);
    ctx.fillStyle = '#ffd23e';
    ctx.fillText('RING', logoX, 168);
    const rivalsX = logoX + ctx.measureText('RING ').width;
    ctx.strokeText('RIVALS', rivalsX, 168);
    ctx.fillStyle = '#35f0ff';
    ctx.fillText('RIVALS', rivalsX, 168);
    ctx.textAlign = 'center';
    ctx.font = '700 25px Arial, sans-serif';
    ctx.fillStyle = '#efe9ff';
    ctx.fillText('Two fighters. One keyboard. First to take 2 rounds.', 640, 214);
    controlCard(0, 120, 236);
    controlCard(1, 830, 236);
    if (Math.sin(tick * 0.07) > -0.25) {
      ctx.textAlign = 'center';
      ctx.font = '900 34px "Arial Black", Arial, sans-serif';
      ctx.lineWidth = 8;
      ctx.strokeStyle = 'rgba(20,8,32,0.9)';
      ctx.strokeText('PRESS ENTER TO FIGHT', 640, 660);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('PRESS ENTER TO FIGHT', 640, 660);
    }
  }

  function controlCard(slot, x, y) {
    const spec = RIVALS[slot];
    const keys = KEYMAPS[slot];
    ctx.fillStyle = 'rgba(16,9,36,0.88)';
    roundRect(x, y, 330, 208, 16); ctx.fill();
    ctx.strokeStyle = spec.paint.body;
    ctx.lineWidth = 3;
    roundRect(x, y, 330, 208, 16); ctx.stroke();
    ctx.textAlign = 'left';
    ctx.font = '900 27px "Arial Black", Arial, sans-serif';
    ctx.fillStyle = spec.paint.glow;
    ctx.fillText(`P${slot + 1} · ${spec.name}`, x + 22, y + 42);
    ctx.font = '600 16px Arial, sans-serif';
    ctx.fillStyle = '#cdbcf5';
    ctx.fillText(spec.title, x + 22, y + 66);
    const rows = [
      ['Move', `${KEY_NAMES[keys.back]} ${KEY_NAMES[keys.fwd]}`],
      ['Jump', KEY_NAMES[keys.up]],
      ['Block', KEY_NAMES[keys.guard]],
      ['Light · Heavy', `${KEY_NAMES[keys.jab]} · ${KEY_NAMES[keys.heavy]}`],
      ['Special', `${KEY_NAMES[keys.special]} — ${spec.special}`],
    ];
    ctx.font = '600 17px Arial, sans-serif';
    rows.forEach(([label, keysText], i) => {
      const ry = y + 100 + i * 24;
      ctx.fillStyle = '#efe9ff';
      ctx.fillText(label, x + 22, ry);
      ctx.fillStyle = '#ffd23e';
      ctx.textAlign = 'right';
      ctx.fillText(keysText, x + 308, ry);
      ctx.textAlign = 'left';
    });
  }

  function paintMatchOver(bout, tick) {
    const winner = bout.fighters[bout.winner] ?? bout.fighters[0];
    ctx.fillStyle = 'rgba(14,7,30,0.5)';
    ctx.fillRect(0, 120, STAGE_W, 210);
    ctx.textAlign = 'center';
    ctx.font = '900 84px "Arial Black", Arial, sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = 'rgba(20,8,32,0.95)';
    const text = `${winner.spec.name} WINS!`;
    ctx.strokeText(text, 640, 232);
    ctx.fillStyle = winner.spec.paint.glow;
    ctx.fillText(text, 640, 232);
    ctx.font = '700 24px Arial, sans-serif';
    ctx.fillStyle = '#efe9ff';
    ctx.fillText(`${winner.spec.name}, ${winner.spec.title}, takes the match ${winner.rounds}–${bout.fighters[1 - winner.slot].rounds}`, 640, 276);
    if (Math.sin(tick * 0.07) > -0.25) {
      ctx.font = '900 26px "Arial Black", Arial, sans-serif';
      ctx.fillText('ENTER — REMATCH        T — TITLE', 640, 318);
    }
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  return { paint };
}
