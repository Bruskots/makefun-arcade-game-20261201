// VOID SWARM — shots.js
// Deterministic staged states for the screenshots. The game reads the URL
// query `?shot=start|play|chaos|over&seed=N` and renders a fixed, repeatable
// scene from its own code — never a mock-up, always the real renderer.

import { ARENA, PLAYER, mulberry32 } from './config.js';
import { SCREEN } from './world.js';
import { makeEnemy } from './enemies.js';

// A small fixed flock drifting behind the title screen.
function titleSwarm(rng) {
  const kinds = ['chaser', 'weaver', 'splitter', 'spitter'];
  const out = [];
  for (let i = 0; i < 9; i++) {
    const e = makeEnemy(kinds[i % kinds.length], 90 + rng() * (ARENA.w - 180), 230 + rng() * 260, 1, rng);
    e.vx = (rng() - 0.5) * 40;
    e.vy = (rng() - 0.5) * 40;
    out.push(e);
  }
  return out;
}

// A mid-wave-2 firefight: player centre-left, a spread of enemies, bullets
// in flight, one pickup on the floor, combo x3 running.
function playScene(s, rng) {
  s.screen = SCREEN.PLAYING;
  s.score = 2840;
  s.wave = 2;
  s.lives = 3;
  s.combo = 9;
  s.comboMult = 3;
  s.comboTimer = 1.9;
  s.kills = 23;
  s.player.x = ARENA.w * 0.42;
  s.player.y = ARENA.h * 0.55;
  s.player.angle = 0.35;
  s.player.alive = true;
  const kinds = ['chaser', 'chaser', 'weaver', 'weaver', 'splitter', 'spitter', 'chaser'];
  const spots = [
    [700, 150], [820, 300], [640, 420], [760, 520], [520, 170], [880, 470], [600, 330],
  ];
  for (let i = 0; i < kinds.length; i++) {
    const e = makeEnemy(kinds[i], spots[i][0], spots[i][1], 2, rng);
    e.angle = Math.atan2(s.player.y - e.y, s.player.x - e.x);
    s.enemies.push(e);
  }
  for (let i = 0; i < 5; i++) {
    const a = 0.35 + (i - 2) * 0.08;
    s.bullets.push({
      x: s.player.x + 40 + i * 46,
      y: s.player.y + Math.sin(a) * 40 + (i - 2) * 8,
      vx: Math.cos(a) * 640, vy: Math.sin(a) * 640,
      radius: 4, life: 1,
    });
  }
  s.pickups.push({ x: 350, y: 480, vx: 0, vy: 0, type: 'shield', radius: 13, life: 8, t: 1 });
}

// Wave-5 chaos: the Hive Tyrant plus a full swarm, combo x6, one life lost,
// bomb ready, screen full of plasma.
function chaosScene(s, rng) {
  s.screen = SCREEN.PLAYING;
  s.score = 18750;
  s.wave = 5;
  s.lives = 2;
  s.combo = 21;
  s.comboMult = 6;
  s.comboTimer = 2.1;
  s.kills = 118;
  s.player.x = ARENA.w * 0.5;
  s.player.y = ARENA.h * 0.62;
  s.player.angle = -1.2;
  s.player.alive = true;
  s.player.shield = 4;
  s.bombReady = true;
  s.banner = 'HIVE TYRANT';
  s.bannerTimer = 0.9;
  const tyrant = makeEnemy('tyrant', ARENA.w * 0.5, 215, 5, rng);
  tyrant.hp = 34;
  s.enemies.push(tyrant);
  const kinds = ['chaser', 'weaver', 'splitter', 'spitter', 'mini', 'chaser', 'weaver', 'spitter', 'mini', 'chaser'];
  const spots = [
    [180, 180], [300, 300], [780, 200], [860, 380], [240, 470],
    [700, 480], [420, 240], [560, 420], [120, 380], [900, 540],
  ];
  for (let i = 0; i < kinds.length; i++) {
    s.enemies.push(makeEnemy(kinds[i], spots[i][0], spots[i][1], 5, rng));
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + 0.4;
    s.orbs.push({
      x: ARENA.w * 0.5 + Math.cos(a) * 105,
      y: 215 + Math.sin(a) * 105,
      vx: Math.cos(a) * 150, vy: Math.sin(a) * 150,
      radius: 8, life: 4, color: '#ff2e88',
    });
  }
  for (let i = 0; i < 6; i++) {
    const a = -1.2 + (i - 2.5) * 0.07;
    s.bullets.push({
      x: s.player.x + 50 + i * 42,
      y: s.player.y - 60 + (i - 2.5) * 14,
      vx: Math.cos(a) * 640, vy: Math.sin(a) * 640,
      radius: 4, life: 1,
    });
  }
}

// Game over with a fixed final score, after a wave-4 run.
function overScene(s, rng) {
  s.screen = SCREEN.OVER;
  s.score = 12480;
  s.highScore = 12480;
  s.wave = 4;
  s.wavesCleared = 3;
  s.lives = 0;
  s.kills = 87;
  s.timePlayed = 214; // 3:34 survived
  s.deathCause = 'a splitter';
  s.player.alive = false;
  s.player.x = ARENA.w * 0.5;
  s.player.y = ARENA.h * 0.55;
  const kinds = ['chaser', 'weaver', 'splitter', 'spitter'];
  for (let i = 0; i < 5; i++) {
    s.enemies.push(makeEnemy(
      kinds[i % kinds.length],
      150 + rng() * (ARENA.w - 300),
      120 + rng() * 200,
      4, rng,
    ));
  }
}

export function applyShot(world, name, seed) {
  const rng = mulberry32(seed);
  const s = world.state;
  s.enemies = [];
  s.bullets = [];
  s.orbs = [];
  s.pickups = [];
  s.highScore = Math.max(s.highScore, 12480);
  switch (name) {
    case 'start':
      s.screen = SCREEN.TITLE;
      s.enemies = titleSwarm(rng);
      break;
    case 'play':
      playScene(s, rng);
      break;
    case 'chaos':
      chaosScene(s, rng);
      break;
    case 'over':
      overScene(s, rng);
      break;
    default:
      s.screen = SCREEN.TITLE;
      s.enemies = titleSwarm(rng);
      break;
  }
  return s;
}

export const SHOT_NAMES = ['start', 'play', 'chaos', 'over'];
