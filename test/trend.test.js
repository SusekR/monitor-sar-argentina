import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trend } from '../site/lib/trend.js';
import { rankStations } from '../site/lib/ranking.js';

const H = 60 * 60 * 1000;
const t = (hoursAfter) => new Date(Date.parse('2026-12-14T03:00:00.000Z') + hoursAfter * H).toISOString();
const daily = (...heights) => heights.map((h, i) => [t(i * 24), h]);

test('a Reading higher than 24 hours earlier is rising, by how much', () => {
  assert.deepEqual(trend(daily(3.0, 3.35)), { direction: 'rising', change: 0.35 });
});

test('a Reading lower than 24 hours earlier is falling', () => {
  assert.deepEqual(trend(daily(5.2, 5.08)), { direction: 'falling', change: -0.12 });
});

test('a Reading equal to 24 hours earlier is steady', () => {
  assert.deepEqual(trend(daily(4.1, 4.1)), { direction: 'steady', change: 0 });
});

test('a change under half a centimetre is steady', () => {
  assert.deepEqual(trend(daily(1.0, 1.004)), { direction: 'steady', change: 0 });
});

test('only the last 24 hours count, not the whole week', () => {
  assert.deepEqual(trend(daily(1, 2, 3, 4, 5, 6, 6.5)), { direction: 'rising', change: 0.5 });
});

test('with a single Reading there is nothing to compare', () => {
  assert.equal(trend(daily(3.0)), null);
});

test('with no Readings there is nothing to compare', () => {
  assert.equal(trend([]), null);
  assert.equal(trend(undefined), null);
});

test('when the day before is missing there is nothing to compare', () => {
  // Readings 48 hours apart: no Reading near 24 hours before the latest.
  assert.equal(trend([[t(0), 3], [t(48), 3.5]]), null);
});

test('a Station read every hour compares with the Reading nearest 24 hours before', () => {
  const hourly = Array.from({ length: 30 }, (_, i) => [t(i), 1 + i * 0.01]);
  // Latest at hour 29 (1.29), 24 hours before is hour 5 (1.05).
  assert.deepEqual(trend(hourly), { direction: 'rising', change: 0.24 });
});

test('Readings out of order are put in order first', () => {
  assert.deepEqual(trend([[t(24), 3.35], [t(0), 3.0]]), { direction: 'rising', change: 0.35 });
});

const station = (name, readings, alertLevel = 5, evacuationLevel = 6) => ({
  name,
  alertLevel,
  evacuationLevel,
  readings,
  reading: readings.length
    ? { height: readings.at(-1)[1], observedAt: readings.at(-1)[0] }
    : null,
});

test('within one status, rising Stations rank first, fastest first, then steady, then falling', () => {
  const ranked = rankStations([
    station('Baja', daily(2.0, 1.5)),
    station('Quieta', daily(2.0, 2.0)),
    station('Sube poco', daily(2.0, 2.1)),
    station('Baja poco', daily(2.0, 1.9)),
    station('Sube mucho', daily(2.0, 2.8)),
    station('Sin comparación', daily(2.0)),
  ]);
  assert.deepEqual(ranked.map((s) => s.name), [
    'Sube mucho',
    'Sube poco',
    'Quieta',
    'Sin comparación',
    'Baja poco',
    'Baja',
  ]);
});

test('Trend never lifts a Station above a worse status', () => {
  const ranked = rankStations([
    station('Normal subiendo', daily(1.0, 4.0)),
    station('Alerta bajando', daily(5.8, 5.1)),
  ]);
  assert.deepEqual(ranked.map((s) => s.name), ['Alerta bajando', 'Normal subiendo']);
});
