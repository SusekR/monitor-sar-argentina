import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankStations } from '../site/lib/ranking.js';

const station = (name, height, alertLevel = 5, evacuationLevel = 6) => ({
  name,
  alertLevel,
  evacuationLevel,
  reading: height === null ? null : { height, observedAt: '2026-12-21T03:00:00.000Z' },
});

test('Stations rank evacuation, then alert, then normal, then no data', () => {
  const ranked = rankStations([
    station('Normal', 1),
    station('Sin datos', null),
    station('Alerta', 5.2),
    station('Sin niveles', 3, null, null),
    station('Evacuación', 6.1),
  ]);
  assert.deepEqual(
    ranked.map((s) => s.name),
    ['Evacuación', 'Alerta', 'Normal', 'Sin datos', 'Sin niveles'],
  );
});

test('Stations with the same status are in alphabetical order', () => {
  const ranked = rankStations([
    station('Zárate', 1),
    station('Ávalos', 1),
    station('Corrientes', 1),
  ]);
  assert.deepEqual(ranked.map((s) => s.name), ['Ávalos', 'Corrientes', 'Zárate']);
});

test('Within no data, Stations with levels but no Reading come before Stations without levels', () => {
  const ranked = rankStations([
    station('A sin niveles', 3, null, null),
    station('B sin datos', null),
  ]);
  assert.deepEqual(ranked.map((s) => s.name), ['B sin datos', 'A sin niveles']);
});

test('ranking does not change the list it was given', () => {
  const list = [station('B', 1), station('A', 6.5)];
  rankStations(list);
  assert.deepEqual(list.map((s) => s.name), ['B', 'A']);
});
