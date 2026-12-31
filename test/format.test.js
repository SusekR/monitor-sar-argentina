import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatMetres, formatDataAge, formatArgentineTime, formatDateTime, formatWhen, formatDay } from '../site/lib/format.js';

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

test('a moment is told against today in Argentina, not in UTC', () => {
  const now = Date.parse('2026-12-22T01:00:00Z'); // still the 21st in Argentina
  assert.equal(formatWhen('2026-12-22T02:00:00Z', now), 'hoy 23:00');
  assert.equal(formatWhen('2026-12-22T13:00:00Z', now), 'mañana 10:00');
  assert.equal(formatWhen('2026-12-23T13:00:00Z', now), 'mié 23/12 10:00');
  assert.equal(formatDay('2026-12-22T01:00:00Z'), 'lun 21');
});

test('the last update has the full date, in Argentina', () => {
  assert.equal(formatDateTime('2027-01-01T01:05:00Z'), '31/12/2026 22:05');
});

test('the first days of a month keep their day and their whole hour', () => {
  const now = Date.parse('2027-01-01T23:00:00Z'); // 1 January, 20:00 in Argentina
  assert.equal(formatArgentineTime('2027-01-01T10:00:00Z'), '01/01 07:00');
  assert.equal(formatDay('2027-01-01T10:00:00Z'), 'vie 01');
  assert.equal(formatWhen('2027-01-01T10:00:00Z', now), 'hoy 07:00');
  assert.equal(formatWhen('2027-01-02T20:00:00Z', now), 'mañana 17:00');
  assert.equal(formatWhen('2026-12-31T09:00:00Z', now), 'jue 31/12 06:00');
  assert.equal(formatDateTime('2027-01-01T10:00:00Z'), '01/01/2027 07:00');
});
