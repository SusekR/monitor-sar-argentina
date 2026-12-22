import test from 'node:test';
import assert from 'node:assert/strict';
import { ALERT_AT, EVACUATION_AT, gauge, distanceToLevel } from '../site/lib/gauge.js';

const station = (height, alertLevel = 5, evacuationLevel = 6) => ({
  alertLevel,
  evacuationLevel,
  reading: height === null ? null : { height },
});

test('a Reading on a level sits exactly on that line, whatever the Station', () => {
  assert.equal(gauge(station(5)).at, ALERT_AT);
  assert.ok(Math.abs(gauge(station(6)).at - EVACUATION_AT) < 1e-9);
  assert.equal(gauge(station(25, 25, 28)).at, ALERT_AT);
});

test('water past either end is held at the end and marked', () => {
  assert.deepEqual(gauge(station(0.5)), { at: 0, below: true, above: false });
  assert.deepEqual(gauge(station(20)), { at: 100, below: false, above: true });
});

test('no gauge without a Reading, without a level, or with levels out of order', () => {
  assert.equal(gauge(station(null)), null);
  assert.equal(gauge(station(3, null, 6)), null);
  assert.equal(gauge(station(3, 6, 6)), null);
});

test('the distance is told to the level that matters next', () => {
  assert.equal(distanceToLevel(station(6.5)), '0,50 m sobre evacuación');
  assert.equal(distanceToLevel(station(6)), 'En el nivel de evacuación');
  assert.equal(distanceToLevel(station(5)), 'A 1,00 m de evacuación');
  assert.equal(distanceToLevel(station(3.8)), 'A 1,20 m de alerta');
  assert.equal(distanceToLevel(station(null)), null);
});
