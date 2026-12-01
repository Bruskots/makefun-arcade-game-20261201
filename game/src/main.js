// VOID SWARM — main.js
// Wiring: canvas, input, audio, particles, world, render and the game loop.
// Also handles the ?shot= staging query used for screenshots.

import { ARENA } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createParticles } from './particles.js';
import { createWorld, SCREEN } from './world.js';
import { updateEnemy } from './enemies.js';
import { render } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = ARENA.w;
canvas.height = ARENA.h;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 20261201);
const shot = params.get('shot');

const input = createInput(canvas);
const audio = createAudio();
const fx = createParticles(seed);
const world = createWorld(seed);
const s = world.state;

// Staged screenshots render one frozen frame and stop the loop.
const staged = shot !== null;

if (staged) {
  applyShot(world, shot, seed);
  // Let the swarm drift a touch so the title scene feels alive.
  if (shot === 'start') {
    for (const e of s.enemies) {
      e.x += e.vx * 0.6;
      e.y += e.vy * 0.6;
    }
  }
  // A little battle juice so the action shots read as mid-fight, not posed:
  // an explosion where a kill just happened, plus a floating score popup.
  if (shot === 'play') {
    fx.burst(700, 300, '#ff4d6d', 22, 260, 0.8);
    fx.popup(700, 272, '+300', '#ffe45e', true);
    fx.burst(640, 420, '#c86bff', 12, 200, 0.6);
  }
  if (shot === 'chaos') {
    fx.burst(300, 300, '#c86bff', 18, 260, 0.8);
    fx.popup(300, 272, '+450', '#ffe45e', true);
    fx.burst(780, 200, '#ff9f1c', 16, 240, 0.7);
    fx.ring(s.player.x, s.player.y, '#4dc9ff', 22);
  }
  render(ctx, s, fx);
} else {
  // High score persists across runs in this browser.
  try {
    s.highScore = Number(window.localStorage.getItem('void-swarm-best') || 0);
  } catch (err) { /* private mode: no persistence, no problem */ }

  let last = performance.now();
  let pausedFromBlur = false;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    // Global keys, available on every screen.
    if (input.pressed('KeyM')) {
      const muted = audio.toggleMute();
      fx.popup(s.player.x, s.player.y - 40, muted ? 'MUTED' : 'SOUND ON', '#8fa3c8');
    }

    if (s.screen === SCREEN.TITLE) {
      // Title-screen swarm drifts slowly behind the panel.
      for (const e of s.enemies) {
        e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.x < 0 || e.x > ARENA.w) e.vx *= -1;
        if (e.y < 0 || e.y > ARENA.h) e.vy *= -1;
      }
      if (input.pressed('Enter') || input.mouse.down) {
        audio.unlock();
        world.startGame();
      }
    } else if (s.screen === SCREEN.PLAYING) {
      if (input.pressed('KeyP') || input.pressed('Escape')) {
        s.screen = SCREEN.PAUSED;
      } else {
        // Enemies move through the shared updater from enemies.js.
        world.update(dt, input, fx, audio);
        if (s.screen === SCREEN.OVER) {
          try {
            if (s.score > Number(window.localStorage.getItem('void-swarm-best') || 0)) {
              window.localStorage.setItem('void-swarm-best', String(s.score));
            }
          } catch (err) { /* ignore */ }
        }
      }
    } else if (s.screen === SCREEN.PAUSED) {
      if (input.pressed('KeyP') || input.pressed('Escape')) s.screen = SCREEN.PLAYING;
    } else if (s.screen === SCREEN.OVER) {
      if (input.pressed('KeyR') || input.pressed('Enter')) {
        audio.unlock();
        world.startGame();
      }
    }

    // R restarts instantly from anywhere in play.
    if ((s.screen === SCREEN.PLAYING || s.screen === SCREEN.PAUSED) && input.pressed('KeyR')) {
      world.startGame();
    }

    fx.update(dt);
    render(ctx, s, fx);
    requestAnimationFrame(frame);
  }

  // Seed the title swarm from shots.js so the backdrop is identical to the
  // staged title screenshot.
  applyShot(world, 'start', seed);
  s.screen = SCREEN.TITLE;
  s.highScore = Number(window.localStorage.getItem('void-swarm-best') || 0) || s.highScore;

  window.addEventListener('blur', () => {
    if (s.screen === SCREEN.PLAYING) {
      s.screen = SCREEN.PAUSED;
      pausedFromBlur = true;
    }
  });

  requestAnimationFrame(frame);
}

// Expose a tiny debug handle for play-testing from the console.
window.__voidSwarm = { state: s, world };
