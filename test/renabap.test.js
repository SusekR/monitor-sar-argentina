import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { encodeRing, prepareSettlements, simplifyRing } from '../job/renabap.js';
import { decodeRing, settlementCentre } from '../site/lib/renabap.js';
import { CORRIDOR_BOUNDS } from '../site/lib/corridor.js';

// Four real Settlements from Renabap's public register of 5 December 2023:
// Caritas (Corrientes), El Piso (Rosario), Monterrey I (Pilar) and, outside
// the Corridor, San Martín de Porres (Azul).
const sample = JSON.parse(readFileSync(new URL('./fixtures/renabap/sample.geojson', import.meta.url), 'utf8'));

test('only Settlements inside the Corridor are kept, with name, locality, department and province', () => {
  const prepared = prepareSettlements(sample, CORRIDOR_BOUNDS);
  assert.deepEqual(
    prepared.items.map(([id, name, locality, department, province]) => [id, name, locality, department, province]),
    [
      [2370, 'Caritas', 'Santa Ana De Los Guácaras', 'San Cosme', 'Corrientes'],
      [1746, 'El Piso', 'Rosario', 'Rosario', 'Santa Fe'],
      [1, 'Monterrey I', 'Presidente Derqui', 'Pilar', 'Buenos Aires'],
    ],
  );
});

test('the prepared file names Renabap and the date of the register, and carries no rating', () => {
  const prepared = prepareSettlements(sample, CORRIDOR_BOUNDS);
  assert.equal(prepared.source, 'Registro Nacional de Barrios Populares (Renabap)');
  assert.equal(prepared.date, '2023-12-05');
  const text = JSON.stringify(prepared);
  for (const word of ['inund', 'riesgo', 'frecuencia', 'Villa', 'Asentamiento']) {
    assert.ok(!text.includes(word), `${word} must not appear`);
  }
});

test('an outline survives being written small and read back, to the metre', () => {
  const ring = sample.features[0].geometry.coordinates[0][0];
  const back = decodeRing(encodeRing(ring));
  assert.equal(back.length, ring.length);
  back.forEach(([lat, lon], i) => {
    assert.ok(Math.abs(lat - ring[i][1]) < 1e-5);
    assert.ok(Math.abs(lon - ring[i][0]) < 1e-5);
  });
});

test('simplifying drops points on a straight edge and keeps the ring closed', () => {
  const square = [
    [0, 0],
    [0.5, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, 0],
  ];
  const simple = simplifyRing(square, 0.01);
  assert.deepEqual(simple, [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
    [0, 0],
  ]);
});

test('a tiny outline is never simplified away', () => {
  const tiny = [
    [0, 0],
    [0.00001, 0],
    [0.00001, 0.00001],
    [0, 0],
  ];
  assert.equal(simplifyRing(tiny, 1).length, 4);
});

test('the centre of a Settlement is the middle of its outline', () => {
  const prepared = prepareSettlements(sample, CORRIDOR_BOUNDS);
  const [lat, lon] = settlementCentre(prepared.items[0]);
  assert.ok(lat > -27.5 && lat < -27.4, `lat ${lat}`);
  assert.ok(lon > -58.7 && lon < -58.6, `lon ${lon}`);
});
