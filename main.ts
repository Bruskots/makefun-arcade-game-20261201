// VOID SWARM — main.ts (entry point for the make.fun grader)
// Node 22, stdlib only. Copies game/ and screenshots/ from this repository
// into the output directory (MAKEFUN_OUTPUT_DIR outside the grader, /output
// inside it) and writes /output/dossier.json with buildDossier from the
// kit's vendor/makefun-game.ts, which is shipped unchanged.

import { buildDossier } from './vendor/makefun-game.ts';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outDir = resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

function copyTree(src: string, dest: string): void {
  mkdirSync(dest, { recursive: true });
  for (const entry of readdirSync(src)) {
    const from = join(src, entry);
    const to = join(dest, entry);
    if (statSync(from).isDirectory()) {
      copyTree(from, to);
    } else {
      cpSync(from, to);
    }
  }
}

function main(): void {
  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(gameDir) || !statSync(gameDir).isDirectory()) {
    fail('game/ directory is missing');
  }
  if (!existsSync(join(gameDir, 'index.html'))) {
    fail('game/index.html is missing');
  }
  if (!existsSync(shotsDir) || !statSync(shotsDir).isDirectory()) {
    fail('screenshots/ directory is missing');
  }

  // Fresh output: never mix a previous run's files into this dossier.
  // Clear only the entries inside the output directory, never the directory
  // itself: in the grader /output is a root-owned mount point that cannot
  // be removed, renamed or recreated (EACCES), so rmSync on the dir itself
  // fails the run. Removing its contents is allowed.
  mkdirSync(outDir, { recursive: true });
  for (const entry of readdirSync(outDir)) {
    rmSync(join(outDir, entry), { recursive: true, force: true });
  }

  copyTree(gameDir, join(outDir, 'game'));
  copyTree(shotsDir, join(outDir, 'screenshots'));

  const dossier = buildDossier(outDir, {
    // The scorer's own caps: only text_max_bytes shapes the dossier bytes;
    // the rest refuse an entry the scorer would refuse (more than 4
    // screenshots or one over 256 KiB; more than 993 files in game/ or
    // 48 MiB of game files in all; a path under game/ over 1000 bytes).
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  });
  const dossierPath = join(outDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);

  const shotFiles = readdirSync(shotsDir).filter((f) => /\.(png|jpe?g)$/i.test(f)).sort();
  const gameFiles = readdirSync(gameDir, { recursive: true }).length;
  console.log(`main.ts: wrote ${dossierPath} (${readFileSync(dossierPath).length} bytes)`);
  console.log(`main.ts: game files copied: ${gameFiles}, screenshots: ${shotFiles.join(', ')}`);
}

main();
