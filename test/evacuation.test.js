import { test } from 'node:test';
import assert from 'node:assert/strict';
import { evacuationBar, toEvacuation, peakChange } from '../site/lib/evacuation.js';

const now = Date.parse('2026-12-23T15:00:00Z');
const HOUR = 60 * 60 * 1000;
const zarate = (height, hoursAgo = 1, peak24h = { height: 1.1, change: -0.12 }) => ({
  reading: { height, observedAt: new Date(now - hoursAgo * HOUR).toISOString() },
  alertLevel: 2,
  evacuationLevel: 2.2,
  peak24h,
});

test('the bar runs from 0 to the Evacuation level, with the two daily peaks', () => {
  const bar = evacuationBar(zarate(0.55), now);
  assert.equal(bar.water, 25);
  assert.equal(Math.round(bar.alert), 91);
  assert.equal(Math.round(bar.today), 50);
  assert.equal(Math.round(bar.before), 55);
});

test('the bar never leaves its ends', () => {
  assert.equal(evacuationBar(zarate(2.5), now).water, 100);
  assert.equal(evacuationBar(zarate(-0.3), now).water, 0);
});

test('without a Reading or an Evacuation level there is no bar', () => {
  assert.equal(evacuationBar({ ...zarate(1), reading: null }, now), null);
  assert.equal(evacuationBar({ ...zarate(1), evacuationLevel: null }, now), null);
});

test('without daily peaks the bar has no marks', () => {
  for (const peak of [null, { height: 1, change: null }]) assert.equal(evacuationBar(zarate(1, 1, peak), now).today, null);
});

test('a Reading over 36 hours old has no marks and is told in the past', () => {
  const old = evacuationBar(zarate(0.73, 37), now);
  assert.equal(old.old, true);
  assert.equal(old.today, null);
  assert.equal(evacuationBar(zarate(0.73, 36), now).old, false);
  assert.equal(toEvacuation(zarate(0.73, 37), now), 'Faltaban 1,47 m para el nivel de evacuación');
});

test('what is left to the Evacuation level is written in words', () => {
  assert.equal(toEvacuation(zarate(0.73), now), 'Faltan 1,47 m para el nivel de evacuación');
  assert.equal(toEvacuation(zarate(2.2), now), 'En el nivel de evacuación');
  assert.equal(toEvacuation(zarate(2.5), now), '0,30 m sobre el nivel de evacuación');
  assert.equal(toEvacuation({ reading: null, evacuationLevel: 2.2 }, now), null);
});

test('the change is told of the 24-hour peak, not of the latest height', () => {
  assert.equal(peakChange({ height: 1.1, change: -0.12 }), '▼ La máxima de 24 h bajó 0,12 m');
  assert.equal(peakChange({ height: 1.38, change: 0.5 }), '▲ La máxima de 24 h subió 0,50 m');
  assert.equal(peakChange({ height: 1.1, change: 0 }), 'La máxima de 24 h no cambió');
  assert.equal(peakChange(null), null);
});
