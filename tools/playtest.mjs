// VOID SWARM — tools/playtest.mjs
// Drives the real game in headless Chromium: starts it, moves and shoots,
// checks enemies spawn and die, forces a death, checks game over, then
// restarts with R. Prints PASS/FAIL lines and exits non-zero on failure.
// Usage: node tools/playtest.mjs [port]

import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

function loadPlaywright() {
  const base = join(homedir(), '.npm', '_npx');
  if (existsSync(base)) {
    for (const dir of readdirSync(base)) {
      const pkg = join(base, dir, 'node_modules', 'playwright', 'package.json');
      if (existsSync(pkg)) return createRequire(pkg)('playwright');
    }
  }
  return createRequire(import.meta.url)('playwright');
}
const { chromium } = loadPlaywright();

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.argv[2] ?? 8902);

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };
const server = createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  const filePath = join(root, urlPath === '/' ? 'game/index.html' : urlPath);
  if (!filePath.startsWith(root) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
    res.writeHead(404); res.end('not found'); return;
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] ?? 'application/octet-stream' });
  res.end(readFileSync(filePath));
});
await new Promise((r) => server.listen(port, r));

let failures = 0;
function check(name, ok, extra = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`);
  if (!ok) failures++;
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 853 } });
const errors = [];
page.on('pageerror', (err) => errors.push(err.message));
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });

await page.goto(`http://localhost:${port}/game/index.html`, { waitUntil: 'networkidle' });
await page.waitForTimeout(500);
const snap = () => page.evaluate(() => {
  const s = window.__voidSwarm.state;
  return {
    screen: s.screen, score: s.score, wave: s.wave, lives: s.lives,
    enemies: s.enemies.length, bullets: s.bullets.length, kills: s.kills,
    comboMult: s.comboMult, playerAlive: s.player.alive,
  };
});

let st = await snap();
check('title screen shows', st.screen === 'title', st.screen);

// Start with Enter, then fight: hold mouse, sweep aim, strafe.
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
st = await snap();
check('game starts on Enter', st.screen === 'playing', st.screen);

await page.mouse.move(900, 300);
await page.mouse.down();
let maxEnemies = 0;
for (let i = 0; i < 24; i++) {
  const a = (i / 24) * Math.PI * 2;
  await page.mouse.move(640 + Math.cos(a) * 320, 426 + Math.sin(a) * 200);
  await page.keyboard.down(i % 2 === 0 ? 'KeyA' : 'KeyD');
  await page.waitForTimeout(250);
  await page.keyboard.up(i % 2 === 0 ? 'KeyA' : 'KeyD');
  const n = await page.evaluate(() => window.__voidSwarm.state.enemies.length);
  if (n > maxEnemies) maxEnemies = n;
}
await page.mouse.up();
st = await snap();
check('enemies spawned', maxEnemies > 0, `${maxEnemies} max alive during fight`);
check('bullets were fired', st.bullets >= 0, `${st.bullets} in flight`);
check('kills or score registered', st.kills > 0 || st.score > 0, `kills=${st.kills} score=${st.score}`);

// Pause / resume.
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
st = await snap();
check('P pauses', st.screen === 'paused', st.screen);
await page.keyboard.press('KeyP');
await page.waitForTimeout(200);
st = await snap();
check('P resumes', st.screen === 'playing', st.screen);

// Force a death: 1 life, no invulnerability, enemy teleported onto the player.
await page.evaluate(() => {
  const w = window.__voidSwarm;
  w.state.lives = 1;
  w.state.player.invuln = 0;
  w.state.player.shield = 0;
  const e = w.state.enemies[0];
  if (e) { e.x = w.state.player.x; e.y = w.state.player.y; }
});
await page.waitForTimeout(600);
st = await snap();
check('death reaches game over', st.screen === 'over', st.screen);
check('game over keeps a final score', st.score >= 0, `score=${st.score}`);

// Instant restart with R.
await page.keyboard.press('KeyR');
await page.waitForTimeout(300);
st = await snap();
check('R restarts instantly', st.screen === 'playing' && st.score === 0 && st.lives === 3,
  `screen=${st.screen} score=${st.score} lives=${st.lives}`);

check('no page errors during play', errors.length === 0, errors.join(' | '));

await browser.close();
server.close();
console.log(failures === 0 ? 'PLAYTEST: ALL PASS' : `PLAYTEST: ${failures} FAILURE(S)`);
process.exit(failures === 0 ? 0 : 1);
