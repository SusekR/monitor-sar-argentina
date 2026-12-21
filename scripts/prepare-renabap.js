// Run once to (re)build site/layers/renabap-2023.json from Renabap's public
// register (see job/renabap.js for what is kept):
//
//   curl -L -o /tmp/renabap.geojson <RENABAP_URL>
//   node scripts/prepare-renabap.js /tmp/renabap.geojson

import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { prepareSettlements } from '../job/renabap.js';
import { CORRIDOR_BOUNDS } from '../site/lib/corridor.js';

const input = process.argv[2];
if (!input) {
  console.error('Uso: node scripts/prepare-renabap.js <registro.geojson>');
  process.exit(1);
}
const out = new URL('../site/layers/renabap-2023.json', import.meta.url);
const prepared = prepareSettlements(JSON.parse(await readFile(input, 'utf8')), CORRIDOR_BOUNDS);
const text = JSON.stringify(prepared);
await writeFile(out, text);
const points = prepared.items.reduce((sum, item) => sum + item[5].reduce((n, ring) => n + ring.length / 2, 0), 0);
console.log(
  `${prepared.items.length} Settlements, ${points} points: ${(text.length / 1024).toFixed(0)} KB, ` +
    `${(gzipSync(text).length / 1024).toFixed(0)} KB compressed → ${out.pathname}`,
);
