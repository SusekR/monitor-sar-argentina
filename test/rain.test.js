import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rainGrid, rainUrl, parseRain, requestsPerDay, RAIN_STEP } from '../job/rain.js';
import { rainClass, RAIN_CLASSES } from '../site/lib/rain.js';
import { CORRIDOR_BOUNDS } from '../site/lib/corridor.js';

// Saved copies of Open-Meteo's real answers on 21 December 2026: hourly rain
// from ECMWF IFS for two points (near Corrientes and Buenos Aires), and the
// model's run metadata.
const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/open-meteo/${name}`, import.meta.url), 'utf8'));
const forecast = read('forecast-two-points.json');
const meta = read('meta-ecmwf_ifs025.json');
const points = [
  [-27.45, -58.95],
  [-34.6, -58.4],
];
const now = Date.parse('2026-12-21T23:37:00Z');

test('the grid covers the Corridor with points at the middle of each cell', () => {
  const grid = rainGrid(CORRIDOR_BOUNDS, RAIN_STEP);
  assert.equal(grid.length, 130);
  const [[south, west], [north, east]] = CORRIDOR_BOUNDS;
  for (const [lat, lon] of grid) {
    assert.ok(lat > south && lat < north && lon > west && lon < east);
  }
  assert.deepEqual(grid[0], [-34.9, -60.8]);
});

test('rain is added up from the current hour for the next 24, 48 and 72 hours', () => {
  const rain = parseRain(forecast, { points, meta, now });
  assert.equal(rain.from, '2026-12-21T23:00:00.000Z');
  assert.deepEqual(rain.points[0], [-27.45, -58.95, 3.6, 3.6, 3.6]);
  assert.deepEqual(rain.points[1], [-34.6, -58.4, 28.1, 36.3, 41.6]);
});

test('the model and the time of its run are kept so the page can name them', () => {
  const rain = parseRain(forecast, { points, meta, now });
  assert.equal(rain.model, 'ECMWF IFS');
  assert.equal(rain.runAt, '2026-12-21T12:00:00.000Z');
  assert.equal(rain.step, RAIN_STEP);
});

test('a single point comes back as an object, not a list, and is read the same way', () => {
  const rain = parseRain(forecast[1], { points: [points[1]], meta, now });
  assert.deepEqual(rain.points, [[-34.6, -58.4, 28.1, 36.3, 41.6]]);
});

test('an answer with a different number of points than asked is refused', () => {
  assert.throws(() => parseRain(forecast, { points: [points[0]], meta, now }), /puntos/);
});

test('hours the model has not reached yet stop the total rather than count as dry', () => {
  const short = structuredClone(forecast[0]);
  const i = short.hourly.time.indexOf('2026-12-22T23:00');
  short.hourly.precipitation.fill(null, i);
  const rain = parseRain([short], { points: [points[0]], meta, now });
  assert.equal(rain.points[0][3], null, 'no 48-hour total without 48 hours of forecast');
  assert.equal(rain.points[0][2], 3.6);
});

test('one ask per point per run, 24 runs a day, stays under half the 10,000 daily limit', () => {
  const grid = rainGrid(CORRIDOR_BOUNDS, RAIN_STEP);
  assert.equal(requestsPerDay(grid.length), 3120);
  assert.ok(requestsPerDay(grid.length) < 5000);
  const url = new URL(rainUrl(grid));
  assert.equal(url.searchParams.get('latitude').split(',').length, 130);
  assert.equal(url.searchParams.get('hourly'), 'precipitation');
  assert.equal(url.searchParams.get('models'), 'ecmwf_ifs025');
});

test('rain classes run from none to more than 100 mm', () => {
  assert.equal(rainClass(0), null);
  assert.equal(rainClass(0.9), null);
  assert.equal(rainClass(1), RAIN_CLASSES[0]);
  assert.equal(rainClass(28.1).label, '25 a 50');
  assert.equal(rainClass(150), RAIN_CLASSES.at(-1));
  assert.equal(rainClass(null), null);
});
