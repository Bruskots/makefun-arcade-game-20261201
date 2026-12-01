// VOID SWARM — particles.js
// Explosion sparks, drifting starfield, floating score popups and the
// screen-shake trauma value. Pure visual juice, no gameplay decisions.

import { ARENA, mulberry32 } from './config.js';

export function createParticles(seed = 1337) {
  const rng = mulberry32(seed);
  const sparks = [];
  const popups = [];
  const stars = [];
  let trauma = 0; // 0..1, decays; shake amplitude follows trauma^2

  for (let i = 0; i < 90; i++) {
    stars.push({
      x: rng() * ARENA.w,
      y: rng() * ARENA.h,
      z: 0.3 + rng() * 0.7, // depth: nearer stars drift faster and shine brighter
      r: 0.6 + rng() * 1.4,
    });
  }

  function burst(x, y, color, count, speed, life = 0.7) {
    for (let i = 0; i < count; i++) {
      const a = rng() * Math.PI * 2;
      const s = speed * (0.3 + rng() * 0.7);
      sparks.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: life * (0.5 + rng() * 0.5),
        maxLife: life,
        size: 1.5 + rng() * 2.5,
        color,
      });
    }
  }

  function ring(x, y, color, count = 26) {
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      sparks.push({
        x, y,
        vx: Math.cos(a) * 260,
        vy: Math.sin(a) * 260,
        life: 0.45, maxLife: 0.45,
        size: 2.5, color,
      });
    }
  }

  function popup(x, y, text, color = '#eaf6ff', big = false) {
    popups.push({ x, y, text, color, life: 0.9, maxLife: 0.9, big });
  }

  function addShake(amount) { trauma = Math.min(1, trauma + amount); }

  function update(dt) {
    trauma = Math.max(0, trauma - dt * 1.6);
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life -= dt;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vx *= 0.96;
      s.vy *= 0.96;
    }
    for (let i = popups.length - 1; i >= 0; i--) {
      const p = popups[i];
      p.life -= dt;
      p.y -= 42 * dt;
      if (p.life <= 0) popups.splice(i, 1);
    }
    for (const st of stars) {
      st.y += 12 * st.z * dt;
      if (st.y > ARENA.h + 2) { st.y = -2; st.x = rng() * ARENA.w; }
    }
  }

  function shakeOffset() {
    const mag = trauma * trauma * 14;
    return { x: (rng() - 0.5) * 2 * mag, y: (rng() - 0.5) * 2 * mag };
  }

  function drawBackground(ctx) {
    ctx.fillStyle = '#050510';
    ctx.fillRect(0, 0, ARENA.w, ARENA.h);
    // Faint perspective grid, pulsing very gently.
    ctx.strokeStyle = 'rgba(38, 38, 90, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= ARENA.w; x += 80) { ctx.moveTo(x, 0); ctx.lineTo(x, ARENA.h); }
    for (let y = 0; y <= ARENA.h; y += 80) { ctx.moveTo(0, y); ctx.lineTo(ARENA.w, y); }
    ctx.stroke();
    for (const st of stars) {
      // Gentle twinkle: each star breathes at its own phase.
      ctx.globalAlpha = (0.25 + 0.55 * st.z) * (0.7 + 0.3 * Math.sin(Date.now() / 500 + st.x));
      ctx.fillStyle = '#cfe4ff';
      ctx.fillRect(st.x, st.y, st.r, st.r);
    }
    ctx.globalAlpha = 1;
    // Arena border glow.
    ctx.strokeStyle = 'rgba(63, 242, 255, 0.35)';
    ctx.lineWidth = 2;
    ctx.strokeRect(4, 4, ARENA.w - 8, ARENA.h - 8);
  }

  function draw(ctx) {
    for (const s of sparks) {
      ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const p of popups) {
      ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife * 1.4));
      ctx.fillStyle = p.color;
      ctx.font = p.big ? 'bold 20px monospace' : 'bold 14px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(p.text, p.x, p.y);
    }
    ctx.globalAlpha = 1;
  }

  return {
    sparks, popups, stars,
    burst, ring, popup, addShake, update, shakeOffset,
    drawBackground, draw,
    get trauma() { return trauma; },
  };
}
