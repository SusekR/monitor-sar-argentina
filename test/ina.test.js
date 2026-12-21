import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildStations } from '../job/ina.js';

// Saved copies of INA's real responses from 21 December 2026.
const fixture = (name) =>
  JSON.parse(readFileSync(new URL(`./fixtures/ina/${name}.json`, import.meta.url)));
const estaciones = fixture('estaciones');
const series = fixture('series');
const observaciones = fixture('observaciones');

const stations = buildStations({ estaciones, series, observaciones });
const byId = (id) => stations.find((s) => s.id === id);

test('every Station in the Prefectura network is kept', () => {
  assert.equal(stations.length, 85);
});

test('a Station carries its name, river, province, position and both levels', () => {
  const andresito = byId(8);
  assert.equal(andresito.name, 'Andresito');
  assert.equal(andresito.river, 'IGUAZU');
  assert.equal(andresito.province, 'MISIONES');
  assert.deepEqual(andresito.position, { lat: -25.5833333333333, lon: -53.9833333333333 });
  assert.equal(andresito.alertLevel, 10.5);
  assert.equal(andresito.evacuationLevel, 13.5);
});

test('a Station carries its latest Reading in metres with its observation time', () => {
  assert.deepEqual(byId(8).reading, { height: 3.3, observedAt: '2026-12-21T03:00:00.000Z' });
});

test('the latest Reading is found through the Station series even when the ids differ', () => {
  // Series 18621 is the direct-measurement series of Station 5430.
  const station = byId(5430);
  assert.ok(station.reading, 'Station 5430 should have a Reading');
  assert.equal(station.reading.observedAt, '2026-12-21T03:00:00.000Z');
});

test('a Station read every few minutes keeps only its latest Reading', () => {
  const station = byId(52);
  assert.equal(station.reading.observedAt, '2026-12-21T21:29:00.000Z');
  assert.equal(station.reading.height, 1.05638);
});

test('a Station with no Reading in the window has a null Reading', () => {
  assert.equal(byId(56).reading, null);
});

test('a Station without levels keeps null levels', () => {
  const withoutLevels = stations.filter((s) => s.alertLevel === null);
  assert.equal(withoutLevels.length, 85 - 74);
  for (const s of withoutLevels) assert.equal(s.evacuationLevel, null);
});

const NOW = Date.parse('2026-12-21T22:00:00.000Z');
const withHistory = buildStations({ estaciones, series, observaciones, now: NOW });
const historyOf = (id) => withHistory.find((s) => s.id === id).readings;

test('a Station carries its Readings of the last 7 days, oldest first', () => {
  assert.deepEqual(historyOf(8), [
    ['2026-12-19T03:00:00.000Z', 2.2],
    ['2026-12-20T03:00:00.000Z', 4],
    ['2026-12-21T03:00:00.000Z', 3.3],
  ]);
});

test('a Station read every few minutes keeps one Reading per hour, the last of each hour', () => {
  const readings = historyOf(52);
  const hours = readings.map(([at]) => at.slice(0, 13));
  assert.equal(new Set(hours).size, readings.length);
  assert.ok(readings.length >= 60 && readings.length <= 72, `${readings.length} Readings`);
  assert.deepEqual(readings.at(-1), ['2026-12-21T21:29:00.000Z', 1.056]);
});

test('Readings older than 7 days are left out', () => {
  const later = buildStations({
    estaciones,
    series,
    observaciones,
    now: Date.parse('2026-12-27T12:00:00.000Z'),
  });
  assert.deepEqual(later.find((s) => s.id === 8).readings, [['2026-12-21T03:00:00.000Z', 3.3]]);
});

test('a Station with no Readings has an empty history', () => {
  assert.deepEqual(historyOf(56), []);
});
