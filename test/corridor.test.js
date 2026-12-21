import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { inCorridor } from '../site/lib/corridor.js';

const estaciones = JSON.parse(
  readFileSync(new URL('./fixtures/ina/estaciones.json', import.meta.url)),
);

test('every Station in the Prefectura network falls inside the Corridor frame', () => {
  const outside = estaciones.filter(
    (e) => !inCorridor({ lat: e.geom.coordinates[1], lon: e.geom.coordinates[0] }),
  );
  assert.deepEqual(outside.map((e) => e.nombre), []);
});

test('places far from the Corridor fall outside it', () => {
  assert.equal(inCorridor({ lat: -32.89, lon: -68.83 }), false); // Mendoza
  assert.equal(inCorridor({ lat: -24.78, lon: -65.41 }), false); // Salta
});
