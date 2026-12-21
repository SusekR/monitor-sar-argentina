import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stationStatus } from '../site/lib/status.js';

const levels = { alertLevel: 5, evacuationLevel: 6 };
const reading = (height) => ({ height, observedAt: '2026-12-21T03:00:00.000Z' });

test('a Reading below the Alert level is normal', () => {
  assert.equal(stationStatus({ ...levels, reading: reading(4.99) }), 'normal');
});

test('a Reading exactly on the Alert level is alert', () => {
  assert.equal(stationStatus({ ...levels, reading: reading(5) }), 'alert');
});

test('a Reading between the two levels is alert', () => {
  assert.equal(stationStatus({ ...levels, reading: reading(5.5) }), 'alert');
});

test('a Reading exactly on the Evacuation level is evacuation', () => {
  assert.equal(stationStatus({ ...levels, reading: reading(6) }), 'evacuation');
});

test('a Reading above the Evacuation level is evacuation', () => {
  assert.equal(stationStatus({ ...levels, reading: reading(7.2) }), 'evacuation');
});

test('a Station with no Reading has no data', () => {
  assert.equal(stationStatus({ ...levels, reading: null }), 'no-data');
});

test('a Station with neither level has no data', () => {
  assert.equal(
    stationStatus({ alertLevel: null, evacuationLevel: null, reading: reading(3) }),
    'no-data',
  );
});

test('a Station missing its Evacuation level has no data while below its Alert level', () => {
  assert.equal(
    stationStatus({ alertLevel: 5, evacuationLevel: null, reading: reading(3) }),
    'no-data',
  );
});

test('a Station missing its Evacuation level is still alert once on its Alert level', () => {
  assert.equal(
    stationStatus({ alertLevel: 5, evacuationLevel: null, reading: reading(5) }),
    'alert',
  );
});

test('a Station missing its Alert level has no data while below its Evacuation level', () => {
  assert.equal(
    stationStatus({ alertLevel: null, evacuationLevel: 6, reading: reading(5.5) }),
    'no-data',
  );
});

test('a Station missing its Alert level is still evacuation once on its Evacuation level', () => {
  assert.equal(
    stationStatus({ alertLevel: null, evacuationLevel: 6, reading: reading(6) }),
    'evacuation',
  );
});

test('a Reading of zero is a real Reading, not missing data', () => {
  assert.equal(stationStatus({ ...levels, reading: reading(0) }), 'normal');
});

test('a negative Reading is a real Reading', () => {
  assert.equal(stationStatus({ ...levels, reading: reading(-0.4) }), 'normal');
});
