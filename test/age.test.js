import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isReadingOld, isSnapshotOld, dataAgeMs } from '../site/lib/age.js';

const HOUR = 60 * 60 * 1000;
const now = Date.parse('2026-12-21T22:00:00.000Z');
const ago = (ms) => new Date(now - ms).toISOString();

test('Data age is the time since the source observed the Reading', () => {
  assert.equal(dataAgeMs({ observedAt: ago(19 * HOUR) }, now), 19 * HOUR);
});

test('a Reading exactly 36 hours old is not yet Old', () => {
  assert.equal(isReadingOld({ height: 1, observedAt: ago(36 * HOUR) }, now), false);
});

test('a Reading just over 36 hours old is Old', () => {
  assert.equal(isReadingOld({ height: 1, observedAt: ago(36 * HOUR + 1000) }, now), true);
});

test('a fresh Reading is not Old', () => {
  assert.equal(isReadingOld({ height: 1, observedAt: ago(2 * HOUR) }, now), false);
});

test('a missing Reading is not marked Old (it is shown as no data)', () => {
  assert.equal(isReadingOld(null, now), false);
});

test('a Snapshot exactly 3 hours old is not yet Old', () => {
  assert.equal(isSnapshotOld({ collectedAt: ago(3 * HOUR) }, now), false);
});

test('a Snapshot just over 3 hours old is Old', () => {
  assert.equal(isSnapshotOld({ collectedAt: ago(3 * HOUR + 1000) }, now), true);
});

test('a Snapshot collected minutes ago is not Old', () => {
  assert.equal(isSnapshotOld({ collectedAt: ago(10 * 60 * 1000) }, now), false);
});
