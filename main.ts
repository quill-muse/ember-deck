// Ember Deck hand-in program (Node 22, standard library only).
//
// The entry is the static game in game/ beside this file plus the JPEG
// screenshots in screenshots/. Running this copies both folders into the
// output directory (/output in the grader, or $MAKEFUN_OUTPUT_DIR locally)
// and writes dossier.json there using the vendored make.fun library, which
// is the summary the judge reads.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps mirror the scorer's gate: at most 4 screenshots of 256 KiB each, a
// bounded game tree, and a dossier text budget.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyEntry(): void {
  mkdirSync(outDir, { recursive: true });
  cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
  mkdirSync(join(outDir, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
  }
}

// Fail early with a readable message if the entry beside this file is
// obviously incomplete, before anything is copied.
function preflight(): string[] {
  const problems: string[] = [];
  if (!existsSync(join(here, 'game', 'index.html'))) {
    problems.push('game/index.html is missing');
  }
  const shotsDir = join(here, 'screenshots');
  if (!existsSync(shotsDir)) {
    problems.push('screenshots/ is missing');
  } else {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    if (shots.length === 0) problems.push('screenshots/ holds no image');
    if (shots.length > 4) problems.push(`screenshots/ holds ${shots.length} files (max 4)`);
    for (const name of shots) {
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > 262144) problems.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
      if (!/\.(jpe?g|png)$/i.test(name)) problems.push(`screenshots/${name} is not a JPEG or PNG`);
    }
  }
  return problems;
}

const problems = preflight();
if (problems.length > 0) {
  for (const p of problems) console.error(`ember-deck: ${p}`);
  process.exit(1);
}

copyEntry();
try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`ember-deck: game/, screenshots/ and dossier.json written to ${outDir}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`ember-deck: dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
