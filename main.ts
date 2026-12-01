// Emberwing Harvest — build entry (Node 22, stdlib only).
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json via the vendored make.fun library. Deterministic: no
// timestamps, files copied in sorted order, output dir itself never removed.
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function cleanContents(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
    return;
  }
  for (const entry of readdirSync(dir).sort()) {
    rmSync(join(dir, entry), { recursive: true, force: true });
  }
}

function copyTree(name: string): void {
  const src = join(repoRoot, name);
  const dest = join(outputDir, name);
  if (existsSync(src)) {
    cpSync(src, dest, { recursive: true });
  } else {
    mkdirSync(dest, { recursive: true });
  }
}

cleanContents(outputDir);
copyTree('game');
copyTree('screenshots');

const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(outputDir, 'dossier.json'), dossier);

console.log(`Emberwing Harvest built into ${outputDir}`);
