import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatMetres,
  formatDataAge,
  formatArgentineTime,
  formatTrend,
  formatForecastMark,
} from '../site/lib/format.js';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;

test('heights are written in metres with a decimal comma and two decimals', () => {
  assert.equal(formatMetres(3.3), '3,30 m');
  assert.equal(formatMetres(13.5), '13,50 m');
  assert.equal(formatMetres(-0.4), '-0,40 m');
  assert.equal(formatMetres(1.05638), '1,06 m');
});

test('a missing height is written as a dash', () => {
  assert.equal(formatMetres(null), '—');
});

test('Data age under an hour is in minutes', () => {
  assert.equal(formatDataAge(0), 'hace menos de 1 min');
  assert.equal(formatDataAge(42 * MIN), 'hace 42 min');
});

test('Data age under two days is in hours', () => {
  assert.equal(formatDataAge(HOUR), 'hace 1 h');
  assert.equal(formatDataAge(19 * HOUR + 12 * MIN), 'hace 19 h');
  assert.equal(formatDataAge(47 * HOUR + 59 * MIN), 'hace 47 h');
});

test('Data age of two days or more is in days', () => {
  assert.equal(formatDataAge(48 * HOUR), 'hace 2 días');
  assert.equal(formatDataAge(30 * 24 * HOUR), 'hace 30 días');
});

test('times are shown in Argentine time', () => {
  // 03:00 UTC is midnight in Buenos Aires (UTC−3, no daylight saving).
  assert.equal(formatArgentineTime('2026-12-21T03:00:00.000Z'), '21/12 00:00');
  assert.equal(formatArgentineTime('2026-12-21T22:17:00.000Z'), '21/12 19:17');
});

test('a rising Trend is an up arrow and a signed change over 24 hours', () => {
  assert.deepEqual(formatTrend({ direction: 'rising', change: 0.35 }), {
    arrow: '↑',
    text: '+0,35 m en 24 h',
    spoken: 'subió 0,35 m en 24 horas',
  });
});

test('a falling Trend is a down arrow with a minus sign', () => {
  assert.deepEqual(formatTrend({ direction: 'falling', change: -0.12 }), {
    arrow: '↓',
    text: '−0,12 m en 24 h',
    spoken: 'bajó 0,12 m en 24 horas',
  });
});

test('a steady Trend is a level arrow', () => {
  assert.deepEqual(formatTrend({ direction: 'steady', change: 0 }), {
    arrow: '→',
    text: 'sin cambio en 24 h',
    spoken: 'sin cambio en 24 horas',
  });
});

test('no Trend shows nothing', () => {
  assert.equal(formatTrend(null), null);
});

test('the "forecast to exceed" mark names the level and the day', () => {
  assert.equal(
    formatForecastMark({ level: 'evacuation', date: '2026-12-22T03:00:00.000Z', height: 8.18 }),
    'Pronóstico: superará evacuación el 22/12',
  );
  assert.equal(
    formatForecastMark({ level: 'alert', date: '2026-12-29T03:00:00.000Z', height: 6.6 }),
    'Pronóstico: superará alerta el 29/12',
  );
});
