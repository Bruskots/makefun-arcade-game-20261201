// VOID SWARM — tools/shots.mjs
// Takes the 4 staged screenshots with headless Chromium (Playwright).
// Reads shots.json, serves the repo over HTTP, renders each ?shot= state
// at 1280x853 and saves a JPEG (quality 82, capped well under 256 KiB).
// Usage: node tools/shots.mjs [port]

import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { join, extname, resolve, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';

// Playwright is installed via npx (its package lives in the npx cache, not
// in a node_modules folder this script can resolve), so find it there.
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
const port = Number(process.argv[2] ?? 8901);
const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

const server = createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url ?? '/').split('?')[0]);
  let filePath = join(root, urlPath === '/' ? 'game/index.html' : urlPath);
  if (!filePath.startsWith(root) || !existsSync(filePath) || statSync(filePath).isDirectory()) {
    res.writeHead(404);
    res.end('not found');
    return;
  }
  res.writeHead(200, { 'Content-Type': MIME[extname(filePath)] ?? 'application/octet-stream' });
  res.end(readFileSync(filePath));
});

await new Promise((resolveListen) => server.listen(port, resolveListen));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 853 } });
page.on('pageerror', (err) => console.error('PAGE ERROR:', err.message));
page.on('console', (msg) => {
  if (msg.type() === 'error') console.error('CONSOLE ERROR:', msg.text());
});

for (const shot of shots) {
  const url = `http://localhost:${port}/game/index.html${shot.query}`;
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.waitForTimeout(700);
  const out = join(root, 'screenshots', shot.name);
  await page.locator('#wrap').screenshot({ path: out, type: 'jpeg', quality: 82 });
  const size = statSync(out).size;
  console.log(`${shot.name}: ${size} bytes (${(size / 1024).toFixed(1)} KiB)`);
  if (size > 256 * 1024) console.error(`  WARNING: over 256 KiB!`);
}

await browser.close();
server.close();
console.log('done');
