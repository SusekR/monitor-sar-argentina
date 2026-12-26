import test from 'node:test';
import assert from 'node:assert/strict';
import { EVACUATION_AT, byNearness, gauge, distanceToLevel } from '../site/lib/gauge.js';

const station = (height, alertLevel = 5, evacuationLevel = 6) => ({
  alertLevel,
  evacuationLevel,
  reading: height === null ? null : { height },
});

test('the Evacuation level is in the same place on every bar, which starts at 0', () => {
  assert.equal(gauge(station(6)).water, EVACUATION_AT);
  assert.equal(gauge(station(28, 25, 28)).water, EVACUATION_AT);
  assert.equal(gauge(station(3)).water, EVACUATION_AT / 2);
  assert.equal(gauge(station(3, 3, 6)).alert, EVACUATION_AT / 2);
});

test('water past either end is held at the end', () => {
  assert.equal(gauge(station(-0.3)).water, 0);
  assert.deepEqual([gauge(station(20)).water, gauge(station(20)).above], [100, true]);
});

test('no bar without a Reading or an Evacuation level; a missing Alert level leaves no mark', () => {
  assert.equal(gauge(station(null)), null);
  assert.equal(gauge(station(3, 5, null)), null);
  assert.equal(gauge(station(3, null, 6)).alert, null);
});

test('the Stations nearest to their Evacuation level go first, those without a bar last', () => {
  const list = [station(null), station(3), station(27, 25, 28), station(7)];
  assert.deepEqual(byNearness(list).map((s) => s.reading?.height ?? null), [7, 27, 3, null]);
});

test('the distance is told to the level that matters next', () => {
  assert.equal(distanceToLevel(station(6.5)), '0,50 m sobre el nivel de evacuación');
  assert.equal(distanceToLevel(station(6)), 'En el nivel de evacuación');
  assert.equal(distanceToLevel(station(5)), 'A 1,00 m del nivel de evacuación');
  assert.equal(distanceToLevel(station(3.8)), 'A 1,20 m del nivel de alerta');
  assert.equal(distanceToLevel(station(null)), null);
});
