// GRAVITYARD — the hand-in program (Node 22, standard library only).
//
// It copies this repository's game/ and screenshots/ to /output and writes
// /output/dossier.json with the vendored make.fun library, exactly as the kit
// describes. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's own caps, so a local run refuses exactly what the grader refuses.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`dossier.json written: ${countGameFiles()} game files, ${countShots()} screenshots`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(dossierHint());
  process.exitCode = 1;
}

function countGameFiles() {
  let n = 0;
  const walk = (dir) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) walk(join(dir, e.name));
      else n += 1;
    }
  };
  walk(join(out, 'game'));
  return n;
}

function countShots() {
  return readdirSync(join(out, 'screenshots'))
    .filter((name) => !name.startsWith('.') && statSync(join(out, 'screenshots', name)).isFile())
    .length;
}

/** One line of local diagnosis when buildDossier refuses the entry. */
function dossierHint() {
  const shots = existsSync(join(here, 'screenshots'))
    ? readdirSync(join(here, 'screenshots')).filter((n) => !n.startsWith('.'))
    : [];
  const oversize = shots
    .map((n) => ({ n, bytes: statSync(join(here, 'screenshots', n)).size }))
    .filter((s) => s.bytes > 262144)
    .map((s) => `${s.n} is ${s.bytes} bytes (max 262144)`);
  const lines = [`screenshots: ${shots.length} file(s): ${shots.join(', ') || '(none)'}`];
  if (oversize.length > 0) lines.push(`oversize: ${oversize.join('; ')}`);
  if (shots.length > 4) lines.push('too many screenshots (max 4)');
  return lines.join('\n');
}
