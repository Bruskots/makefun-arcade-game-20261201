// VOID SWARM — config.js
// Every tunable number for the game lives here: arena, player, enemies,
// waves, scoring and the neon palette. No logic, just data.

export const ARENA = { w: 960, h: 640 };

export const PALETTE = {
  bg: '#050510',
  grid: '#141432',
  player: '#3ff2ff',
  playerCore: '#e8feff',
  bullet: '#ffe45e',
  chaser: '#ff4d6d',
  weaver: '#c86bff',
  splitter: '#ff9f1c',
  mini: '#ffb703',
  spitter: '#7dff5e',
  tyrant: '#ff2e88',
  shield: '#4dc9ff',
  rapid: '#ffe45e',
  bomb: '#ff6b35',
  text: '#eaf6ff',
  dim: '#8fa3c8',
  danger: '#ff3b30',
};

export const PLAYER = {
  radius: 14,
  accel: 2600,
  maxSpeed: 340,
  drag: 0.88, // per-frame velocity retention at 60fps
  fireInterval: 0.16, // seconds between shots
  rapidInterval: 0.07,
  bulletSpeed: 640,
  bulletRadius: 4,
  bulletDamage: 1,
  lives: 3,
  invulnTime: 2.0, // seconds of mercy after a hit
  grazeRadius: 46, // near-miss ring around the player
};

// Enemy stat table. hp scales a little with wave number in enemies.js.
export const ENEMIES = {
  chaser:   { radius: 16, speed: 118, hp: 1, score: 100, color: PALETTE.chaser,   spawnWeight: 10 },
  weaver:   { radius: 14, speed: 150, hp: 1, score: 150, color: PALETTE.weaver,   spawnWeight: 7 },
  splitter: { radius: 22, speed: 82,  hp: 3, score: 250, color: PALETTE.splitter, spawnWeight: 5 },
  mini:     { radius: 9,  speed: 205, hp: 1, score: 60,  color: PALETTE.mini,     spawnWeight: 0 },
  spitter:  { radius: 17, speed: 70,  hp: 2, score: 200, color: PALETTE.spitter,  spawnWeight: 5 },
  tyrant:   { radius: 46, speed: 52,  hp: 60, score: 5000, color: PALETTE.tyrant, spawnWeight: 0 },
};

export const WAVES = {
  // How many enemies a wave fields, before the wave-clear bonus.
  baseCount: 6,
  perWave: 3,
  maxAlive: 14, // trickle cap: never more than this many on screen
  spawnInterval: 0.9, // seconds between spawns, shrinks per wave
  minSpawnInterval: 0.32,
  betweenWavePause: 2.4, // seconds of breathing room
  tyrantEvery: 5, // every 5th wave the Hive Tyrant appears
};

export const PICKUPS = {
  dropChance: 0.09, // chance an enemy drops a pickup
  types: ['shield', 'rapid', 'bomb'],
  shieldTime: 8, // seconds of invulnerability
  rapidTime: 8, // seconds of rapid fire
  magnetRadius: 90, // pickups drift toward the player inside this ring
  lifeTime: 9, // seconds before a pickup fades
};

export const SCORING = {
  comboWindow: 2.6, // seconds to keep the kill chain alive
  comboMax: 8,
  grazePoints: 25,
  grazeCooldown: 0.35, // per-enemy graze cooldown
  waveBonusPerWave: 250,
};

// Deterministic RNG (mulberry32) so staged screenshots are reproducible.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
export function dist2(ax, ay, bx, by) { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; }
export function randRange(rng, lo, hi) { return lo + rng() * (hi - lo); }
export function pickWeighted(rng, entries) {
  let total = 0;
  for (const e of entries) total += e.weight;
  let roll = rng() * total;
  for (const e of entries) {
    roll -= e.weight;
    if (roll <= 0) return e.kind;
  }
  return entries[entries.length - 1].kind;
}
