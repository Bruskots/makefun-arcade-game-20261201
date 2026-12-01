// VOID SWARM — render.js
// Everything the player sees: the HUD (score top-centre, lives top-left,
// wave top-right, combo meter), the player drone, bullets, pickups, and the
// title / pause / game-over screens. Drawing only — rules live in world.js.

import { ARENA, PALETTE, PLAYER, PICKUPS } from './config.js';
import { SCREEN } from './world.js';
import { drawEnemy, nearestThreat } from './enemies.js';

const FONT = (px, bold = true) => `${bold ? 'bold ' : ''}${px}px "Courier New", monospace`;

function drawShip(ctx, x, y, angle, radius, color, invuln) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (invuln > 0 && Math.floor(invuln * 12) % 2 === 0) ctx.globalAlpha = 0.35;
  ctx.shadowColor = color;
  ctx.shadowBlur = 16;
  ctx.fillStyle = color;
  // Harvester drone: arrow hull, twin side pods, bright core.
  ctx.beginPath();
  ctx.moveTo(radius + 6, 0);
  ctx.lineTo(-radius * 0.8, radius * 0.75);
  ctx.lineTo(-radius * 0.35, 0);
  ctx.lineTo(-radius * 0.8, -radius * 0.75);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.playerCore;
  ctx.beginPath();
  ctx.arc(2, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPickup(ctx, pk) {
  const bob = Math.sin(pk.t * 3) * 3;
  const colors = { shield: PALETTE.shield, rapid: PALETTE.rapid, bomb: PALETTE.bomb };
  const labels = { shield: 'S', rapid: 'R', bomb: 'B' };
  const color = colors[pk.type] || '#fff';
  ctx.save();
  ctx.translate(pk.x, pk.y + bob);
  ctx.globalAlpha = Math.min(1, pk.life / 2);
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, pk.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(5,5,16,0.8)';
  ctx.fill();
  ctx.fillStyle = color;
  ctx.font = FONT(14);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labels[pk.type] || '?', 0, 1);
  ctx.restore();
}

function drawHud(ctx, s) {
  const p = s.player;
  // --- Score, big, top-centre ---
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = PALETTE.text;
  ctx.font = FONT(34);
  ctx.shadowColor = '#3ff2ff';
  ctx.shadowBlur = 12;
  ctx.fillText(String(s.score).padStart(6, '0'), ARENA.w / 2, 44);
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT(11);
  ctx.fillText('SCORE', ARENA.w / 2, 18);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT(12);
  ctx.fillText(`BEST ${Math.max(s.highScore, s.score)}`, ARENA.w / 2, 64);

  // --- Combo meter under the score ---
  if (s.comboMult > 1) {
    const w = 120;
    const frac = s.comboTimer / 2.6;
    ctx.fillStyle = 'rgba(255,228,94,0.25)';
    ctx.fillRect(ARENA.w / 2 - w / 2, 74, w, 8);
    ctx.fillStyle = '#ffe45e';
    ctx.fillRect(ARENA.w / 2 - w / 2, 74, w * frac, 8);
    ctx.fillStyle = '#ffe45e';
    ctx.font = FONT(15);
    ctx.fillText(`COMBO x${s.comboMult}`, ARENA.w / 2, 102);
  }

  // --- Lives, top-left corner: ship icons + count ---
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT(11);
  ctx.fillText('LIVES', 16, 18);
  for (let i = 0; i < Math.max(0, s.lives); i++) {
    drawShip(ctx, 28 + i * 30, 38, -Math.PI / 2, 10, PALETTE.player, 0);
  }
  if (s.lives <= 0) {
    ctx.fillStyle = PALETTE.danger;
    ctx.font = FONT(14);
    ctx.fillText('—', 20, 44);
  }

  // --- Wave number, top-right ---
  ctx.textAlign = 'right';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT(11);
  ctx.fillText('WAVE', ARENA.w - 16, 18);
  ctx.fillStyle = PALETTE.text;
  ctx.font = FONT(30);
  ctx.fillText(String(s.wave), ARENA.w - 16, 46);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT(11);
  ctx.fillText(`KILLS ${s.kills}`, ARENA.w - 16, 64);

  // --- Active power-up timers, bottom-left ---
  ctx.textAlign = 'left';
  let ty = ARENA.h - 18;
  if (p.shield > 0) {
    ctx.fillStyle = PALETTE.shield;
    ctx.font = FONT(13);
    ctx.fillText(`SHIELD ${p.shield.toFixed(0)}s`, 16, ty);
    ty -= 20;
  }
  if (p.rapid > 0) {
    ctx.fillStyle = PALETTE.rapid;
    ctx.font = FONT(13);
    ctx.fillText(`RAPID ${p.rapid.toFixed(0)}s`, 16, ty);
    ty -= 20;
  }
  if (s.bombReady) {
    ctx.fillStyle = PALETTE.bomb;
    ctx.font = FONT(13);
    ctx.fillText('BOMB READY — press B', 16, ty);
  }

  // --- Wave banner ---
  if (s.bannerTimer > 0) {
    const a = Math.min(1, s.bannerTimer / 0.5);
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = FONT(44);
    ctx.shadowColor = '#ff2e88';
    ctx.shadowBlur = 24;
    ctx.fillText(s.banner, ARENA.w / 2, ARENA.h / 2 - 40);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }

  // --- Graze flash ring around the player ---
  if (s.grazeFlash > 0) {
    ctx.strokeStyle = `rgba(125,255,206,${s.grazeFlash * 4})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, PLAYER.grazeRadius, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(5,5,16,0.82)';
  ctx.strokeStyle = 'rgba(63,242,255,0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
}

function drawTitle(ctx, s) {
  ctx.fillStyle = 'rgba(5,5,16,0.55)';
  ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#3ff2ff';
  ctx.font = FONT(64);
  ctx.shadowColor = '#3ff2ff';
  ctx.shadowBlur = 30;
  ctx.fillText('VOID SWARM', ARENA.w / 2, 150);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff2e88';
  ctx.font = FONT(20);
  ctx.fillText('— NEON ARENA SURVIVAL —', ARENA.w / 2, 186);

  panel(ctx, ARENA.w / 2 - 260, 220, 520, 210);
  ctx.fillStyle = PALETTE.text;
  ctx.font = FONT(16);
  ctx.fillText('Pilot your harvester drone. Survive the swarm.', ARENA.w / 2, 254);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT(14);
  ctx.fillText('WASD / ARROWS — move        MOUSE — aim', ARENA.w / 2, 288);
  ctx.fillText('HOLD CLICK / SPACE — fire        B — void bomb', ARENA.w / 2, 314);
  ctx.fillText('P — pause        M — mute        R — restart', ARENA.w / 2, 340);
  ctx.fillStyle = '#ffe45e';
  ctx.font = FONT(14);
  ctx.fillText('Chain kills for x8 combo — graze bullets for bonus points.', ARENA.w / 2, 376);
  ctx.fillText('Every 5th wave: the HIVE TYRANT.', ARENA.w / 2, 400);

  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(22);
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 300);
  ctx.globalAlpha = pulse;
  ctx.fillText('CLICK OR PRESS ENTER TO START', ARENA.w / 2, 480);
  ctx.globalAlpha = 1;
  if (s.highScore > 0) {
    ctx.fillStyle = PALETTE.dim;
    ctx.font = FONT(14);
    ctx.fillText(`BEST SCORE ${s.highScore}`, ARENA.w / 2, 514);
  }
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(5,5,16,0.6)';
  ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(48);
  ctx.fillText('PAUSED', ARENA.w / 2, ARENA.h / 2 - 10);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT(16);
  ctx.fillText('Press P or Esc to resume', ARENA.w / 2, ARENA.h / 2 + 30);
}

function drawGameOver(ctx, s) {
  ctx.fillStyle = 'rgba(5,5,16,0.72)';
  ctx.fillRect(0, 0, ARENA.w, ARENA.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff3b30';
  ctx.font = FONT(52);
  ctx.shadowColor = '#ff3b30';
  ctx.shadowBlur = 24;
  ctx.fillText('GAME OVER', ARENA.w / 2, 150);
  ctx.shadowBlur = 0;

  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT(14);
  ctx.fillText('FINAL SCORE', ARENA.w / 2, 196);
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(56);
  ctx.fillText(String(s.score), ARENA.w / 2, 256);

  ctx.fillStyle = PALETTE.text;
  ctx.font = FONT(18);
  ctx.fillText(`Waves survived: ${s.wavesCleared}      Kills: ${s.kills}`, ARENA.w / 2, 300);
  const mins = Math.floor(s.timePlayed / 60);
  const secs = Math.floor(s.timePlayed % 60);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT(15);
  ctx.fillText(`Survived ${mins}:${String(secs).padStart(2, '0')}`, ARENA.w / 2, 326);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = FONT(15);
  ctx.fillText(`Destroyed by ${s.deathCause || 'the swarm'}`, ARENA.w / 2, 352);
  ctx.fillStyle = '#ffe45e';
  ctx.font = FONT(16);
  ctx.fillText(`BEST ${Math.max(s.highScore, s.score)}`, ARENA.w / 2, 386);

  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(20);
  const pulse = 0.65 + 0.35 * Math.sin(Date.now() / 300);
  ctx.globalAlpha = pulse;
  ctx.fillText('PRESS R FOR INSTANT RESTART', ARENA.w / 2, 452);
  ctx.globalAlpha = 1;
}

export function render(ctx, s, fx) {
  ctx.save();
  const shake = fx.shakeOffset();
  ctx.translate(shake.x, shake.y);

  fx.drawBackground(ctx);

  if (s.screen === SCREEN.TITLE) {
    // A quiet swarm drifts behind the title for atmosphere.
    for (const e of s.enemies) drawEnemy(ctx, e, false);
    drawHud(ctx, { ...s, score: 0, lives: 3, wave: 1, kills: 0, comboMult: 1 });
    drawTitle(ctx, s);
    ctx.restore();
    return;
  }

  // Pickups under the action.
  for (const pk of s.pickups) drawPickup(ctx, pk);

  // Enemy orbs.
  for (const o of s.orbs) {
    ctx.save();
    ctx.shadowColor = o.color;
    ctx.shadowBlur = 12;
    ctx.fillStyle = o.color;
    ctx.beginPath();
    ctx.arc(o.x, o.y, o.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Enemies, nearest threat ringed.
  const threat = nearestThreat(s.enemies, s.player);
  for (const e of s.enemies) drawEnemy(ctx, e, e === threat);

  // Bullets.
  for (const b of s.bullets) {
    ctx.save();
    ctx.shadowColor = '#ffe45e';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#ffe45e';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(b.x, b.y, b.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Player drone (with shield bubble).
  if (s.player.alive) {
    const p = s.player;
    if (p.shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(77,201,255,0.8)';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#4dc9ff';
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius + 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawShip(ctx, p.x, p.y, p.angle, p.radius, PALETTE.player, p.invuln);
    // Aim tick: a short line toward the mouse so firing feels precise.
    ctx.save();
    ctx.strokeStyle = 'rgba(234,246,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(p.x + Math.cos(p.angle) * (p.radius + 4), p.y + Math.sin(p.angle) * (p.radius + 4));
    ctx.lineTo(p.x + Math.cos(p.angle) * (p.radius + 16), p.y + Math.sin(p.angle) * (p.radius + 16));
    ctx.stroke();
    ctx.restore();
  }

  fx.draw(ctx);
  drawHud(ctx, s);

  if (s.bombFlash > 0) {
    ctx.fillStyle = `rgba(255,107,53,${s.bombFlash * 1.6})`;
    ctx.fillRect(-20, -20, ARENA.w + 40, ARENA.h + 40);
  }

  if (s.screen === SCREEN.PAUSED) drawPaused(ctx);
  if (s.screen === SCREEN.OVER) drawGameOver(ctx, s);

  ctx.restore();
}
