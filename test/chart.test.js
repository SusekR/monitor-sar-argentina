import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chartScales, stationChart } from '../site/lib/chart.js';

const NOW = Date.parse('2026-12-21T22:00:00.000Z');
const H = 60 * 60 * 1000;
const day = (n) => new Date(Date.parse('2026-12-15T03:00:00.000Z') + n * 24 * H).toISOString();
const readings = [0, 1, 2, 3, 4, 5, 6].map((n) => [day(n), 5 + n * 0.2]);

test('the chart covers the last 7 days up to now', () => {
  const { timeDomain } = chartScales({ readings, alertLevel: 6, evacuationLevel: 6.5, now: NOW });
  assert.deepEqual(timeDomain, [NOW - 7 * 24 * H, NOW]);
});

test('the height range takes in every Reading and both levels', () => {
  const { heightDomain } = chartScales({
    readings,
    alertLevel: 7,
    evacuationLevel: 8,
    now: NOW,
  });
  assert.ok(heightDomain[0] <= 5, `bottom ${heightDomain[0]}`);
  assert.ok(heightDomain[1] >= 8, `top ${heightDomain[1]}`);
});

test('without levels the height range fits the Readings alone', () => {
  const { heightDomain } = chartScales({ readings, alertLevel: null, evacuationLevel: null, now: NOW });
  assert.ok(heightDomain[0] <= 5 && heightDomain[0] > 4);
  assert.ok(heightDomain[1] >= 6.2 && heightDomain[1] < 7);
});

test('a flat history still gets a usable height range', () => {
  const flat = [[day(0), 3], [day(1), 3]];
  const { heightDomain } = chartScales({ readings: flat, alertLevel: null, evacuationLevel: null, now: NOW });
  assert.ok(heightDomain[1] - heightDomain[0] > 0);
});

test('both levels are drawn as labelled lines that differ by more than colour', () => {
  const svg = stationChart({ readings, alertLevel: 6, evacuationLevel: 6.5, now: NOW });
  assert.match(svg, /class="level level-alert"[^>]*stroke-dasharray/);
  assert.match(svg, /class="level level-evacuation"/);
  assert.doesNotMatch(svg, /class="level level-evacuation"[^>]*stroke-dasharray/);
  assert.match(svg, />Alerta 6,00 m</);
  assert.match(svg, />Evacuación 6,50 m</);
});

test('a Station without levels gets no level lines', () => {
  const svg = stationChart({ readings, alertLevel: null, evacuationLevel: null, now: NOW });
  assert.doesNotMatch(svg, /class="level/);
});

test('every Reading is drawn as a point', () => {
  const svg = stationChart({ readings, alertLevel: 6, evacuationLevel: 6.5, now: NOW });
  assert.equal(svg.match(/class="reading-point"/g).length, 7);
});

test('the chart describes itself for screen readers', () => {
  const svg = stationChart({ readings, alertLevel: 6, evacuationLevel: 6.5, now: NOW });
  assert.match(svg, /role="img"/);
  assert.match(svg, /aria-label="Alturas de los últimos 7 días: de 5,00 m a 6,20 m/);
});

test('with no Readings the chart says so', () => {
  const svg = stationChart({ readings: [], alertLevel: 6, evacuationLevel: 6.5, now: NOW });
  assert.match(svg, /Sin lecturas en los últimos 7 días/);
});

test('a chart with nothing to measure has no height scale', () => {
  const svg = stationChart({ readings: [], alertLevel: null, evacuationLevel: null, now: NOW });
  assert.doesNotMatch(svg, /class="tick" x="35"/);
  assert.doesNotMatch(svg, />-0</);
});
