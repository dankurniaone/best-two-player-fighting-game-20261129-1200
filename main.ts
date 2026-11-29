// Ember Clash — the hand-in program (Node 22, standard library only).
//
// The game lives in game/ as plain static files a desktop browser opens offline.
// This program copies game/ and screenshots/ next to this file into the output
// directory (/output in the grader, or $MAKEFUN_OUTPUT_DIR when run locally) and
// writes /output/dossier.json with the vendored make.fun library, which is the
// summary the judge reads. Run it locally like this:
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps the scorer itself enforces: 4 screenshots at most 256 KiB each, game/ at
// most 993 entries and 48 MiB, and the dossier text capped at 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isDir(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

// Quick pre-flight in plain words, so a local run fails early with a readable
// reason instead of only the library's first refusal.
function preflight(): string[] {
  const problems: string[] = [];
  if (!isDir(join(repoRoot, 'game'))) problems.push('game/ is missing: the playable game lives there');
  else if (!existsSync(join(repoRoot, 'game', 'index.html'))) problems.push('game/index.html is missing: the page a browser opens');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!isDir(shotsDir)) {
    problems.push('screenshots/ is missing: it holds the 3 or 4 screenshots');
  } else {
    const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
    if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} files, need 3 or 4`);
    for (const name of shots) {
      const bytes = lstatSync(join(shotsDir, name)).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes, over the 256 KiB cap`);
    }
  }
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  for (const p of problems) console.error(`main.ts: ${p}`);
  process.exitCode = 1;
} else {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(repoRoot, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  cpSync(join(repoRoot, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  try {
    writeFileSync(join(outDir, 'dossier.json'), buildDossier(outDir, caps));
    const shots = readdirSync(join(outDir, 'screenshots')).filter((n) => !n.startsWith('.')).sort();
    console.log(`main.ts: wrote ${join(outDir, 'dossier.json')} with ${shots.length} screenshots (${shots.join(', ')})`);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`main.ts: no dossier.json written: ${err.message}`);
      process.exitCode = 1;
    } else {
      throw err;
    }
  }
}
