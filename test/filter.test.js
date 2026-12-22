import test from 'node:test';
import assert from 'node:assert/strict';
import { matchesSearch } from '../site/lib/filter.js';
import { groupStations } from '../site/lib/groups.js';
import { isOldReading, isOldSnapshot } from '../site/lib/age.js';

const goya = {
  name: 'Goya',
  river: 'PARANAINF',
  province: 'CORRIENTES',
  alertLevel: 5.2,
  evacuationLevel: 5.7,
  reading: { height: 5.68 },
};

test('search ignores accents and case, and looks at name, river and province', () => {
  assert.ok(matchesSearch(goya, 'parana'));
  assert.ok(matchesSearch(goya, ' GOYA corrientes '));
  assert.ok(!matchesSearch(goya, 'uruguay'));
});

test('every word must match; an empty search matches everything', () => {
  assert.ok(matchesSearch(goya, ''));
  assert.ok(!matchesSearch(goya, 'goya chaco'));
});

test('groups by status keep the order of the statuses', () => {
  const calm = { ...goya, name: 'Calma', reading: { height: 1 } };
  const groups = groupStations([calm, goya], 'status');
  assert.deepEqual(groups.map((g) => g.key), ['alert', 'normal']);
});

test('rivers and provinces go worst first, and a missing one still has a group', () => {
  const flooded = { ...goya, name: 'Otra', province: 'CHACO', reading: { height: 9 } };
  const lost = { ...goya, name: 'Sin', province: null, reading: null };
  const groups = groupStations([lost, goya, flooded], 'province');
  assert.deepEqual(groups.map((g) => g.key), ['Chaco', 'Corrientes', 'Sin provincia indicada']);
  assert.equal(groups[0].counts.evacuation, 1);
});

test('a Reading is Old after 36 hours and a Snapshot after 3', () => {
  const now = Date.parse('2026-12-21T12:00:00Z');
  assert.ok(!isOldReading({ observedAt: '2026-12-20T00:00:00Z' }, now));
  assert.ok(isOldReading({ observedAt: '2026-12-19T23:59:00Z' }, now));
  assert.ok(!isOldSnapshot({ collectedAt: '2026-12-21T09:00:00Z' }, now));
  assert.ok(isOldSnapshot({ collectedAt: '2026-12-21T08:59:00Z' }, now));
});
