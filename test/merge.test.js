import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mergeSnapshot } from '../job/merge.js';

const T0 = '2026-12-21T14:17:00.000Z';
const T1 = '2026-12-21T15:17:00.000Z';
const T2 = '2026-12-21T16:17:00.000Z';

const stations = (height) => [
  { id: 8, name: 'Andresito', reading: { height, observedAt: '2026-12-21T03:00:00.000Z' } },
];

const good = (height) => ({ ok: true, data: { stations: stations(height) } });
const failed = { ok: false, error: 'HTTP 502' };

test('a source read well brings its new data and is marked good', () => {
  const snapshot = mergeSnapshot({ previous: null, results: { ina: good(3.3) }, collectedAt: T0 });
  assert.deepEqual(snapshot.stations, stations(3.3));
  assert.deepEqual(snapshot.sources.ina, { name: 'INA', ok: true, lastGoodAt: T0 });
  assert.equal(snapshot.collectedAt, T0);
});

test('a failed source keeps its last good data from the previous Snapshot', () => {
  const previous = mergeSnapshot({ previous: null, results: { ina: good(3.3) }, collectedAt: T0 });
  const snapshot = mergeSnapshot({ previous, results: { ina: failed }, collectedAt: T1 });
  assert.deepEqual(snapshot.stations, stations(3.3));
  assert.deepEqual(snapshot.sources.ina, {
    name: 'INA',
    ok: false,
    lastGoodAt: T0,
    failingSince: T1,
    error: 'HTTP 502',
  });
  assert.equal(snapshot.collectedAt, T1);
});

test('a source that keeps failing keeps the time it first failed', () => {
  const first = mergeSnapshot({ previous: null, results: { ina: good(3.3) }, collectedAt: T0 });
  const second = mergeSnapshot({ previous: first, results: { ina: failed }, collectedAt: T1 });
  const third = mergeSnapshot({ previous: second, results: { ina: failed }, collectedAt: T2 });
  assert.equal(third.sources.ina.failingSince, T1);
  assert.equal(third.sources.ina.lastGoodAt, T0);
  assert.deepEqual(third.stations, stations(3.3));
});

test('a source that recovers is good again and drops its failure', () => {
  const first = mergeSnapshot({ previous: null, results: { ina: good(3.3) }, collectedAt: T0 });
  const second = mergeSnapshot({ previous: first, results: { ina: failed }, collectedAt: T1 });
  const third = mergeSnapshot({ previous: second, results: { ina: good(3.5) }, collectedAt: T2 });
  assert.deepEqual(third.sources.ina, { name: 'INA', ok: true, lastGoodAt: T2 });
  assert.deepEqual(third.stations, stations(3.5));
});

test('a failed source with no previous Snapshot has nothing to show', () => {
  const snapshot = mergeSnapshot({ previous: null, results: { ina: failed }, collectedAt: T0 });
  assert.equal(snapshot, null);
});

test('a failed source whose previous Snapshot also lacked it has nothing to show', () => {
  const snapshot = mergeSnapshot({
    previous: { collectedAt: T0, sources: {}, stations: [] },
    results: { ina: failed },
    collectedAt: T1,
  });
  assert.equal(snapshot, null);
});

test('a previous Snapshot from before this rule still counts as last good data', () => {
  const previous = {
    collectedAt: T0,
    sources: { ina: { name: 'INA', readAt: T0 } },
    stations: stations(3.3),
  };
  const snapshot = mergeSnapshot({ previous, results: { ina: failed }, collectedAt: T1 });
  assert.equal(snapshot.sources.ina.lastGoodAt, T0);
  assert.deepEqual(snapshot.stations, stations(3.3));
});

test('each source keeps its own data: forecasts survive when only stations are read', () => {
  const forecasts = { 19: { issuedAt: T0, points: [] } };
  const first = mergeSnapshot({
    previous: null,
    results: { ina: good(3.3), inaForecast: { ok: true, data: { forecasts } } },
    collectedAt: T0,
  });
  const second = mergeSnapshot({
    previous: first,
    results: { ina: good(3.5), inaForecast: failed },
    collectedAt: T1,
  });
  assert.deepEqual(second.forecasts, forecasts);
  assert.equal(second.sources.inaForecast.ok, false);
  assert.deepEqual(second.stations, stations(3.5));
});

test('a source with nothing to fall back on is empty, in its own shape', () => {
  const snapshot = mergeSnapshot({
    previous: null,
    results: { ina: good(3.3), inaForecast: failed },
    collectedAt: T0,
  });
  assert.deepEqual(snapshot.forecasts, {});
  assert.equal(snapshot.sources.inaForecast.lastGoodAt, null);
});
