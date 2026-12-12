// Lanterndeep hand-in: copy game/ and screenshots/ to the output directory
// and write dossier.json with the kit's buildDossier, byte for byte the way
// the scorer rebuilds it. Deterministic: same repository, same bytes.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = dirname(fileURLToPath(import.meta.url));
const output = process.env.MAKEFUN_OUTPUT_DIR || '/output';

function countEntries(dir: string): number {
  let total = 0;
  for (const name of readdirSync(dir)) {
    total++;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) total += countEntries(path);
  }
  return total;
}

for (const part of ['game', 'screenshots']) {
  if (!existsSync(join(here, part))) throw new Error('missing ' + part + '/ beside main.ts');
}
const gameEntries = countEntries(join(here, 'game'));
if (gameEntries > 993) throw new Error('game/ holds ' + gameEntries + ' entries, over the 993 cap');

mkdirSync(output, { recursive: true });
cpSync(join(here, 'game'), join(output, 'game'), { recursive: true });
cpSync(join(here, 'screenshots'), join(output, 'screenshots'), { recursive: true });

const dossier = buildDossier(output, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
});
writeFileSync(join(output, 'dossier.json'), dossier);
console.log('lanterndeep: game/ (' + gameEntries + ' entries), screenshots/ and dossier.json ('
  + dossier.length + ' bytes) written to ' + output);
