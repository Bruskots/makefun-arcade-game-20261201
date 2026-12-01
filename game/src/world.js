// VOID SWARM — world.js
// The game state and its rules: the player drone, bullets, waves, pickups,
// collisions, combo scoring and death. Render.js only draws what lives here.

import {
  ARENA, PLAYER, ENEMIES, WAVES, PICKUPS, SCORING,
  clamp, dist2, mulberry32, pickWeighted, randRange,
} from './config.js';
import { makeEnemy, spawnPoint, waveTable, updateEnemy } from './enemies.js';

export const SCREEN = {
  TITLE: 'title',
  PLAYING: 'playing',
  PAUSED: 'paused',
  OVER: 'over',
};

export function createWorld(seed = 20261201) {
  const rng = mulberry32(seed);
  const state = {
    screen: SCREEN.TITLE,
    score: 0,
    highScore: 0,
    wave: 1,
    lives: PLAYER.lives,
    combo: 0,
    comboMult: 1,
    comboTimer: 0,
    kills: 0,
    wavesCleared: 0,
    timePlayed: 0,
    player: {
      x: ARENA.w / 2, y: ARENA.h / 2,
      vx: 0, vy: 0,
      angle: -Math.PI / 2,
      radius: PLAYER.radius,
      invuln: 0,
      shield: 0,
      rapid: 0,
      fireTimer: 0,
      alive: true,
    },
    bullets: [],
    enemies: [],
    orbs: [], // enemy projectiles
    pickups: [],
    spawnQueue: 0,
    spawnTimer: 0,
    betweenWaves: 0,
    waveActive: false,
    deathCause: '',
    bombReady: false,
    banner: '', // big centre announcement ("WAVE 2", "HIVE TYRANT")
    bannerTimer: 0,
    grazeFlash: 0,
    bombFlash: 0,
  };

  function startGame() {
    state.score = 0;
    state.wave = 1;
    state.lives = PLAYER.lives;
    state.combo = 0;
    state.comboMult = 1;
    state.comboTimer = 0;
    state.kills = 0;
    state.wavesCleared = 0;
    state.timePlayed = 0;
    state.player.x = ARENA.w / 2;
    state.player.y = ARENA.h / 2;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.invuln = 2;
    state.player.shield = 0;
    state.player.rapid = 0;
    state.player.alive = true;
    state.bullets = [];
    state.enemies = [];
    state.orbs = [];
    state.pickups = [];
    state.deathCause = '';
    state.bombReady = false;
    state.screen = SCREEN.PLAYING;
    beginWave(1);
  }

  function beginWave(n) {
    state.wave = n;
    state.waveActive = true;
    const count = WAVES.baseCount + (n - 1) * WAVES.perWave;
    state.spawnQueue = count;
    state.spawnTimer = 0.4;
    if (n % WAVES.tyrantEvery === 0) {
      const p = spawnPoint(rng);
      state.enemies.push(makeEnemy('tyrant', p.x, p.y, n, rng));
      state.banner = 'HIVE TYRANT';
    } else {
      state.banner = `WAVE ${n}`;
    }
    state.bannerTimer = 1.6;
  }

  function addScore(base, x, y, fx) {
    const pts = base * state.comboMult;
    state.score += pts;
    if (fx) fx.popup(x, y, `+${pts}`, '#ffe45e', state.comboMult >= 4);
    return pts;
  }

  function registerKill(audio) {
    state.kills++;
    state.combo++;
    state.comboTimer = SCORING.comboWindow;
    const nextMult = Math.min(SCORING.comboMax, 1 + Math.floor(state.combo / 4));
    if (nextMult > state.comboMult && audio) audio.comboUp(nextMult);
    state.comboMult = nextMult;
  }

  function killEnemy(e, fx, audio, silent) {
    registerKill(audio);
    addScore(e.score, e.x, e.y, fx);
    fx.burst(e.x, e.y, e.color, e.kind === 'tyrant' ? 60 : 18, e.kind === 'tyrant' ? 340 : 240);
    if (e.kind === 'tyrant') fx.ring(e.x, e.y, '#ff2e88', 40);
    if (!silent) audio.explosion(e.kind === 'tyrant' || e.kind === 'splitter');
    fx.addShake(e.kind === 'tyrant' ? 0.7 : 0.18);

    // Splitters break into two minis.
    if (e.kind === 'splitter') {
      for (let i = 0; i < 2; i++) {
        const m = makeEnemy('mini', e.x + (i === 0 ? -12 : 12), e.y, state.wave, rng);
        m.vx = (i === 0 ? -1 : 1) * 160;
        state.enemies.push(m);
      }
    }
    // Pickups drop from slain enemies.
    if (rng() < PICKUPS.dropChance && e.kind !== 'mini') {
      const type = PICKUPS.types[Math.floor(rng() * PICKUPS.types.length)];
      state.pickups.push({
        x: e.x, y: e.y, vx: 0, vy: 0,
        type, radius: 13, life: PICKUPS.lifeTime, t: rng() * 10,
      });
    }
  }

  function damagePlayer(cause, fx, audio) {
    const p = state.player;
    if (!p.alive || p.invuln > 0) return;
    if (p.shield > 0) {
      // Shield absorbs the hit and pops.
      p.shield = 0;
      p.invuln = 1.2;
      fx.ring(p.x, p.y, '#4dc9ff', 30);
      audio.hit();
      fx.addShake(0.35);
      return;
    }
    state.lives--;
    state.combo = 0;
    state.comboMult = 1;
    p.invuln = PLAYER.invulnTime;
    fx.burst(p.x, p.y, '#3ff2ff', 30, 300);
    fx.ring(p.x, p.y, '#ff3b30', 24);
    fx.addShake(0.8);
    audio.hit();
    if (state.lives <= 0) {
      p.alive = false;
      state.deathCause = cause;
      state.screen = SCREEN.OVER;
      if (state.score > state.highScore) state.highScore = state.score;
      audio.gameOver();
      fx.burst(p.x, p.y, '#3ff2ff', 70, 420, 1.2);
    }
  }

  function useBomb(fx, audio) {
    if (state.screen !== SCREEN.PLAYING) return;
    state.bombFlash = 0.35;
    audio.bomb();
    fx.addShake(0.9);
    // Every enemy on screen takes heavy damage; minis die outright.
    for (const e of [...state.enemies]) {
      e.hp -= e.kind === 'tyrant' ? 25 : 99;
      e.flash = 0.3;
      if (e.hp <= 0) killEnemy(e, fx, audio, true);
    }
    state.enemies = state.enemies.filter((e) => e.hp > 0);
    state.orbs = [];
    fx.popup(state.player.x, state.player.y - 40, 'VOID BOMB!', '#ff6b35', true);
  }

  function applyPickup(pk, fx, audio) {
    const p = state.player;
    if (pk.type === 'shield') {
      p.shield = PICKUPS.shieldTime;
      fx.popup(p.x, p.y - 30, 'SHIELD!', '#4dc9ff', true);
    } else if (pk.type === 'rapid') {
      p.rapid = PICKUPS.rapidTime;
      fx.popup(p.x, p.y - 30, 'RAPID FIRE!', '#ffe45e', true);
    } else if (pk.type === 'bomb') {
      fx.popup(p.x, p.y - 30, 'BOMB READY — press B!', '#ff6b35', true);
      state.bombReady = true;
    }
    audio.pickup();
    fx.ring(p.x, p.y, '#ffffff', 18);
  }

  function update(dt, input, fx, audio) {
    if (state.screen !== SCREEN.PLAYING) return;
    state.timePlayed += dt;
    const p = state.player;

    // --- Timers ---
    p.invuln = Math.max(0, p.invuln - dt);
    p.shield = Math.max(0, p.shield - dt);
    p.rapid = Math.max(0, p.rapid - dt);
    p.fireTimer -= dt;
    state.bombFlash = Math.max(0, state.bombFlash - dt);
    state.grazeFlash = Math.max(0, state.grazeFlash - dt);
    state.bannerTimer = Math.max(0, state.bannerTimer - dt);
    if (state.comboTimer > 0) {
      state.comboTimer -= dt;
      if (state.comboTimer <= 0) { state.combo = 0; state.comboMult = 1; }
    }

    // --- Movement + aim ---
    const mv = input.moveVector();
    p.vx += mv.x * PLAYER.accel * dt;
    p.vy += mv.y * PLAYER.accel * dt;
    const damp = Math.pow(PLAYER.drag, dt * 60);
    p.vx *= damp;
    p.vy *= damp;
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > PLAYER.maxSpeed) {
      p.vx = (p.vx / speed) * PLAYER.maxSpeed;
      p.vy = (p.vy / speed) * PLAYER.maxSpeed;
    }
    p.x = clamp(p.x + p.vx * dt, PLAYER.radius + 6, ARENA.w - PLAYER.radius - 6);
    p.y = clamp(p.y + p.vy * dt, PLAYER.radius + 6, ARENA.h - PLAYER.radius - 6);
    p.angle = Math.atan2(input.mouse.y - p.y, input.mouse.x - p.x);

    // --- Fire ---
    if (input.firing() && p.fireTimer <= 0) {
      p.fireTimer = p.rapid > 0 ? PLAYER.rapidInterval : PLAYER.fireInterval;
      const spread = p.rapid > 0 ? 0.06 : 0;
      const a = p.angle + (rng() - 0.5) * spread;
      state.bullets.push({
        x: p.x + Math.cos(a) * 20,
        y: p.y + Math.sin(a) * 20,
        vx: Math.cos(a) * PLAYER.bulletSpeed,
        vy: Math.sin(a) * PLAYER.bulletSpeed,
        radius: PLAYER.bulletRadius,
        life: 1.1,
      });
      audio.laser();
    }
    if (input.pressed('KeyB') && state.bombReady) {
      state.bombReady = false;
      useBomb(fx, audio);
    }

    // --- Spawning ---
    if (state.spawnQueue > 0) {
      state.spawnTimer -= dt;
      const interval = Math.max(
        WAVES.minSpawnInterval,
        WAVES.spawnInterval - state.wave * 0.05,
      );
      if (state.spawnTimer <= 0 && state.enemies.length < WAVES.maxAlive) {
        state.spawnTimer = interval;
        state.spawnQueue--;
        const kind = pickWeighted(rng, waveTable(state.wave));
        const pos = spawnPoint(rng);
        state.enemies.push(makeEnemy(kind, pos.x, pos.y, state.wave, rng));
      }
    }

    // --- Bullets ---
    for (let i = state.bullets.length - 1; i >= 0; i--) {
      const b = state.bullets[i];
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.life -= dt;
      if (b.life <= 0 || b.x < -20 || b.x > ARENA.w + 20 || b.y < -20 || b.y > ARENA.h + 20) {
        state.bullets.splice(i, 1);
      }
    }

    // --- Enemies ---
    for (const e of state.enemies) {
      updateEnemy(e, dt, p, state.orbs, rng);
    }

    // --- Enemy orbs ---
    for (let i = state.orbs.length - 1; i >= 0; i--) {
      const o = state.orbs[i];
      o.x += o.vx * dt;
      o.y += o.vy * dt;
      o.life -= dt;
      if (o.life <= 0 || o.x < -20 || o.x > ARENA.w + 20 || o.y < -20 || o.y > ARENA.h + 20) {
        state.orbs.splice(i, 1);
      }
    }

    // --- Pickups drift + magnet ---
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const pk = state.pickups[i];
      pk.t += dt;
      pk.life -= dt;
      const d2 = dist2(pk.x, pk.y, p.x, p.y);
      if (d2 < PICKUPS.magnetRadius * PICKUPS.magnetRadius) {
        const d = Math.sqrt(d2) || 1;
        pk.vx += ((p.x - pk.x) / d) * 900 * dt;
        pk.vy += ((p.y - pk.y) / d) * 900 * dt;
      }
      pk.vx *= 0.94;
      pk.vy *= 0.94;
      pk.x += pk.vx * dt;
      pk.y += pk.vy * dt;
      if (pk.life <= 0) state.pickups.splice(i, 1);
    }

    // --- Collisions: bullets vs enemies ---
    for (let bi = state.bullets.length - 1; bi >= 0; bi--) {
      const b = state.bullets[bi];
      let consumed = false;
      for (let ei = state.enemies.length - 1; ei >= 0; ei--) {
        const e = state.enemies[ei];
        const rr = b.radius + e.radius;
        if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
          e.hp -= PLAYER.bulletDamage;
          e.flash = 0.12;
          fx.burst(b.x, b.y, '#ffe45e', 3, 120, 0.25);
          state.bullets.splice(bi, 1);
          consumed = true;
          if (e.hp <= 0) {
            killEnemy(e, fx, audio, false);
            state.enemies.splice(ei, 1);
          }
          break;
        }
      }
      if (consumed) continue;
    }

    // --- Collisions: enemies vs player (graze + hit) ---
    for (const e of state.enemies) {
      const rr = e.radius + p.radius;
      const d2 = dist2(e.x, e.y, p.x, p.y);
      if (d2 < rr * rr) {
        damagePlayer(`a ${e.kind}`, fx, audio);
        // Knock the enemy back so one touch is not a double hit.
        const d = Math.sqrt(d2) || 1;
        e.x = p.x + ((e.x - p.x) / d) * (rr + 2);
        e.y = p.y + ((e.y - p.y) / d) * (rr + 2);
        if (state.screen !== SCREEN.PLAYING) return;
      } else if (d2 < (PLAYER.grazeRadius + e.radius) ** 2 && e.grazeTimer <= 0) {
        // Near miss: graze bonus, keeps the risk/reward loop humming.
        e.grazeTimer = SCORING.grazeCooldown;
        state.score += SCORING.grazePoints * state.comboMult;
        state.grazeFlash = 0.15;
        fx.popup(p.x, p.y - 26, `GRAZE +${SCORING.grazePoints * state.comboMult}`, '#7dffce');
        audio.graze();
      }
    }

    // --- Collisions: orbs vs player ---
    for (let i = state.orbs.length - 1; i >= 0; i--) {
      const o = state.orbs[i];
      const rr = o.radius + p.radius - 2;
      if (dist2(o.x, o.y, p.x, p.y) < rr * rr) {
        state.orbs.splice(i, 1);
        damagePlayer('plasma fire', fx, audio);
        if (state.screen !== SCREEN.PLAYING) return;
      }
    }

    // --- Collisions: pickups vs player ---
    for (let i = state.pickups.length - 1; i >= 0; i--) {
      const pk = state.pickups[i];
      const rr = pk.radius + p.radius;
      if (dist2(pk.x, pk.y, p.x, p.y) < rr * rr) {
        applyPickup(pk, fx, audio);
        state.pickups.splice(i, 1);
      }
    }

    // --- Wave clear ---
    if (state.spawnQueue === 0 && state.enemies.length === 0 && state.waveActive) {
      state.waveActive = false;
      state.wavesCleared++;
      const bonus = SCORING.waveBonusPerWave * state.wave;
      state.score += bonus;
      fx.popup(ARENA.w / 2, ARENA.h / 2 - 60, `WAVE CLEAR +${bonus}`, '#ffe45e', true);
      audio.waveHorn();
      state.betweenWaves = WAVES.betweenWavePause;
    }
    if (!state.waveActive && state.betweenWaves > 0) {
      state.betweenWaves -= dt;
      if (state.betweenWaves <= 0) beginWave(state.wave + 1);
    }
  }

  return {
    state,
    rng,
    startGame,
    beginWave,
    useBomb,
    damagePlayer,
    update,
    get bombReady() { return !!state.bombReady; },
  };
}
