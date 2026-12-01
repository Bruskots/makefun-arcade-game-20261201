// VOID SWARM — enemies.js
// Every hostile shape in the void: chasers that hunt, weavers that zig-zag,
// splitters that break into minis, spitters that shoot back, and the Hive
// Tyrant that rules every 5th wave. Each enemy knows how to move, draw
// itself, and what it drops when it dies.

import { ARENA, ENEMIES, clamp, randRange } from './config.js';

let nextId = 1;

export function makeEnemy(kind, x, y, wave, rng) {
  const def = ENEMIES[kind];
  const hpBonus = kind === 'tyrant' ? wave * 4 : Math.floor((wave - 1) / 4);
  return {
    id: nextId++,
    kind,
    x, y,
    vx: 0, vy: 0,
    radius: def.radius,
    hp: def.hp + hpBonus,
    maxHp: def.hp + hpBonus,
    speed: def.speed * (1 + Math.min(0.5, (wave - 1) * 0.03)),
    score: def.score,
    color: def.color,
    angle: rng() * Math.PI * 2,
    t: rng() * 10, // personal clock for sine wobble / firing
    fireTimer: randRange(rng, 1.2, 2.4),
    grazeTimer: 0,
    flash: 0, // hit flash, decays
    phase: rng() * Math.PI * 2,
  };
}

// Pick a spawn point just outside one of the four arena edges.
export function spawnPoint(rng) {
  const side = Math.floor(rng() * 4);
  const m = 30;
  if (side === 0) return { x: randRange(rng, 0, ARENA.w), y: -m };
  if (side === 1) return { x: ARENA.w + m, y: randRange(rng, 0, ARENA.h) };
  if (side === 2) return { x: randRange(rng, 0, ARENA.w), y: ARENA.h + m };
  return { x: -m, y: randRange(rng, 0, ARENA.h) };
}

// Which kinds may appear on this wave, with their spawn weights.
export function waveTable(wave) {
  const table = [
    { kind: 'chaser', weight: ENEMIES.chaser.spawnWeight },
    { kind: 'weaver', weight: wave >= 2 ? ENEMIES.weaver.spawnWeight : 0 },
    { kind: 'splitter', weight: wave >= 3 ? ENEMIES.splitter.spawnWeight : 0 },
    { kind: 'spitter', weight: wave >= 4 ? ENEMIES.spitter.spawnWeight : 0 },
  ];
  return table.filter((e) => e.weight > 0);
}

export function updateEnemy(e, dt, player, orbs, rng) {
  e.t += dt;
  e.flash = Math.max(0, e.flash - dt * 6);
  e.grazeTimer = Math.max(0, e.grazeTimer - dt);
  const dx = player.x - e.x;
  const dy = player.y - e.y;
  const d = Math.hypot(dx, dy) || 1;
  const nx = dx / d, ny = dy / d;

  switch (e.kind) {
    case 'chaser': {
      // Straight hunt, with a little wobble so it never feels robotic.
      const wob = Math.sin(e.t * 3 + e.phase) * 0.35;
      e.vx = (nx + -ny * wob) * e.speed;
      e.vy = (ny + nx * wob) * e.speed;
      break;
    }
    case 'weaver': {
      // Sine-wave strafe while closing in — hard to lead with the mouse.
      const perpX = -ny, perpY = nx;
      const sway = Math.sin(e.t * 4.5 + e.phase) * 0.9;
      e.vx = (nx * 0.55 + perpX * sway) * e.speed;
      e.vy = (ny * 0.55 + perpY * sway) * e.speed;
      break;
    }
    case 'splitter':
    case 'mini': {
      e.vx = nx * e.speed;
      e.vy = ny * e.speed;
      break;
    }
    case 'spitter': {
      // Keeps its distance and lobs plasma orbs at the player.
      const want = 260;
      const toward = d > want + 30 ? 1 : d < want - 30 ? -1 : 0;
      e.vx = nx * e.speed * toward + -ny * Math.sin(e.t * 2 + e.phase) * 40;
      e.vy = ny * e.speed * toward + nx * Math.sin(e.t * 2 + e.phase) * 40;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0 && d < 560) {
        e.fireTimer = randRange(rng, 1.8, 2.8);
        orbs.push({
          x: e.x, y: e.y,
          vx: nx * 210, vy: ny * 210,
          radius: 7, life: 4, color: ENEMIES.spitter.color,
        });
      }
      break;
    }
    case 'tyrant': {
      // Slow spiral advance; every few seconds it sprays a ring of orbs.
      e.angle += dt * 0.7;
      e.vx = nx * e.speed + Math.cos(e.angle) * 30;
      e.vy = ny * e.speed + Math.sin(e.angle) * 30;
      e.fireTimer -= dt;
      if (e.fireTimer <= 0) {
        e.fireTimer = 2.6;
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + e.angle * 0.3;
          orbs.push({
            x: e.x, y: e.y,
            vx: Math.cos(a) * 150, vy: Math.sin(a) * 150,
            radius: 8, life: 5, color: ENEMIES.tyrant.color,
          });
        }
      }
      break;
    }
    default:
      break;
  }

  e.x += e.vx * dt;
  e.y += e.vy * dt;
  // Soft bounce off the arena walls so nothing gets stuck outside.
  if (e.x < e.radius) { e.x = e.radius; e.vx = Math.abs(e.vx); }
  if (e.x > ARENA.w - e.radius) { e.x = ARENA.w - e.radius; e.vx = -Math.abs(e.vx); }
  if (e.y < e.radius) { e.y = e.radius; e.vy = Math.abs(e.vy); }
  if (e.y > ARENA.h - e.radius) { e.y = ARENA.h - e.radius; e.vy = -Math.abs(e.vy); }
}

// The enemy that is closest to the player — render highlights it.
export function nearestThreat(enemies, player) {
  let best = null;
  let bestD = Infinity;
  for (const e of enemies) {
    const d = (e.x - player.x) ** 2 + (e.y - player.y) ** 2;
    if (d < bestD) { bestD = d; best = e; }
  }
  return best;
}

export function drawEnemy(ctx, e, isThreat) {
  ctx.save();
  ctx.translate(e.x, e.y);
  const flash = e.flash > 0;
  const color = flash ? '#ffffff' : e.color;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.shadowColor = e.color;
  ctx.shadowBlur = isThreat ? 22 : 12;

  switch (e.kind) {
    case 'chaser': {
      // Sharp dart pointing at the player.
      const a = Math.atan2(e.vy, e.vx);
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(e.radius + 4, 0);
      ctx.lineTo(-e.radius, e.radius * 0.7);
      ctx.lineTo(-e.radius * 0.4, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.7);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'weaver': {
      // Spinning diamond.
      ctx.rotate(e.t * 2.2);
      ctx.beginPath();
      ctx.moveTo(0, -e.radius);
      ctx.lineTo(e.radius * 0.8, 0);
      ctx.lineTo(0, e.radius);
      ctx.lineTo(-e.radius * 0.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, 0, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'splitter': {
      // Hexagon with a pulsing core — it breaks apart when killed.
      ctx.rotate(Math.sin(e.t) * 0.2);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + e.t * 0.5;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(0, 0, 5 + Math.sin(e.t * 6) * 2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'mini': {
      ctx.rotate(e.t * 5);
      ctx.fillRect(-e.radius * 0.7, -e.radius * 0.7, e.radius * 1.4, e.radius * 1.4);
      break;
    }
    case 'spitter': {
      // Orb with a cannon mouth aimed along its travel direction.
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0b2b12';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
      const aim = Math.atan2(e.vy, e.vx);
      ctx.fillStyle = '#d6ffd6';
      ctx.beginPath();
      ctx.arc(Math.cos(aim) * e.radius * 0.55, Math.sin(aim) * e.radius * 0.55, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'tyrant': {
      // Big crowned hexagon: the Hive Tyrant.
      ctx.rotate(e.t * 0.4);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * e.radius;
        const py = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffd6ec';
      ctx.lineWidth = 3;
      ctx.stroke();
      // Crown spikes.
      ctx.fillStyle = '#ffd6ec';
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * (e.radius + 8), Math.sin(a) * (e.radius + 8), 4, 0, Math.PI * 2);
        ctx.fill();
      }
      // HP bar above the boss.
      ctx.rotate(-e.t * 0.4);
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(-34, -e.radius - 18, 68, 7);
      ctx.fillStyle = ENEMIES.tyrant.color;
      ctx.fillRect(-33, -e.radius - 17, 66 * clamp(e.hp / e.maxHp, 0, 1), 5);
      break;
    }
    default:
      break;
  }
  ctx.restore();

  if (isThreat) {
    // Nearest-threat ring: the player always knows what to watch.
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(e.x, e.y, e.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
