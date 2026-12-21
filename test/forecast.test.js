import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseForecasts } from '../job/ina-forecast.js';
import { forecastMark } from '../site/lib/forecast.js';

// Saved copy of INA's real forecast layer from 21 December 2026.
const layer = JSON.parse(
  readFileSync(new URL('./fixtures/ina/pronosticos.json', import.meta.url)),
);
const forecasts = parseForecasts(layer);

test('every forecast in the layer is kept by Station, with its issue date', () => {
  assert.equal(Object.keys(forecasts).length, 15);
  assert.equal(forecasts[19].issuedAt, '2026-12-18T03:00:00.000Z');
  assert.equal(forecasts[72].issuedAt, '2026-12-21T03:00:00.000Z');
});

test('inferior, medio and superior become low, middle and high', () => {
  assert.deepEqual(forecasts[19].points, [
    ['2026-12-18T03:00:00.000Z', 7.51, 7.51, 7.51],
    ['2026-12-22T03:00:00.000Z', 7.8, 8.18, 8.6],
    ['2026-12-29T03:00:00.000Z', 7.9, 8.38, 8.7],
  ]);
});

test('"main" is the middle estimate when there is no "medio"', () => {
  // Puerto Formosa: inferior, main and superior.
  assert.deepEqual(forecasts[57].points[0], ['2026-12-22T03:00:00.000Z', 9.22, 9.29, 9.37]);
});

test('with percentiles, the outermost ones are the low and high estimates', () => {
  // San Fernando: main with p05, p25, p75 and p95.
  const at = forecasts[52].points.find(([time]) => time === '2026-12-21T06:00:00.000Z');
  assert.deepEqual(at, ['2026-12-21T06:00:00.000Z', 0.79, 1.08, 1.35]);
});

test('points from before the forecast was issued are left out', () => {
  for (const forecast of Object.values(forecasts)) {
    for (const [time] of forecast.points) assert.ok(time >= forecast.issuedAt, `${time}`);
  }
});

const NOW = Date.parse('2026-12-21T22:00:00.000Z');
const levels = { alertLevel: 6.5, evacuationLevel: 7 };
const reading = (height) => ({ height, observedAt: '2026-12-21T03:00:00.000Z' });
const forecastOf = (...middles) => ({
  issuedAt: '2026-12-21T03:00:00.000Z',
  points: middles.map((m, i) => [
    new Date(NOW + (i + 1) * 24 * 3600 * 1000).toISOString(),
    m - 0.3,
    m,
    m + 0.3,
  ]),
});

test('a Station forecast to cross its Alert level is marked with that level and date', () => {
  const mark = forecastMark({ ...levels, reading: reading(6), forecast: forecastOf(6.2, 6.6, 6.8) }, NOW);
  assert.deepEqual(mark, { level: 'alert', date: '2026-12-23T22:00:00.000Z', height: 6.6 });
});

test('a Station forecast to cross both levels is marked with the higher one', () => {
  const mark = forecastMark({ ...levels, reading: reading(6), forecast: forecastOf(6.6, 7.1) }, NOW);
  assert.deepEqual(mark, { level: 'evacuation', date: '2026-12-23T22:00:00.000Z', height: 7.1 });
});

test('a Station in alert forecast to reach its Evacuation level is marked', () => {
  const mark = forecastMark({ ...levels, reading: reading(6.7), forecast: forecastOf(6.9, 7) }, NOW);
  assert.equal(mark.level, 'evacuation');
});

test('a Station already above the forecast level gets no mark', () => {
  const mark = forecastMark({ ...levels, reading: reading(7.4), forecast: forecastOf(7.5, 7.8) }, NOW);
  assert.equal(mark, null);
});

test('a Station in alert whose forecast stays under evacuation gets no mark', () => {
  const mark = forecastMark({ ...levels, reading: reading(6.7), forecast: forecastOf(6.8, 6.9) }, NOW);
  assert.equal(mark, null);
});

test('a Station whose forecast stays below its levels gets no mark', () => {
  const mark = forecastMark({ ...levels, reading: reading(5), forecast: forecastOf(5.5, 6.4) }, NOW);
  assert.equal(mark, null);
});

test('only the middle estimate counts, not the high one', () => {
  // High estimate 6.7 passes the Alert level; middle 6.4 does not.
  const mark = forecastMark({ ...levels, reading: reading(5), forecast: forecastOf(6.4) }, NOW);
  assert.equal(mark, null);
});

test('forecast points already in the past do not count', () => {
  const past = {
    issuedAt: '2026-12-18T03:00:00.000Z',
    points: [['2026-12-19T03:00:00.000Z', 6.8, 7.2, 7.5]],
  };
  assert.equal(forecastMark({ ...levels, reading: reading(6), forecast: past }, NOW), null);
});

test('a Station without levels or without a forecast gets no mark', () => {
  assert.equal(forecastMark({ alertLevel: null, evacuationLevel: null, reading: reading(6), forecast: forecastOf(9) }, NOW), null);
  assert.equal(forecastMark({ ...levels, reading: reading(6), forecast: null }, NOW), null);
});
