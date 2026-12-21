import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { footprintsUrl, parsePass, passDates } from '../job/gfm.js';

// Saved copies of Copernicus GFM's real answers (21 December 2026): the
// outlines of the Sentinel-1 scenes that touch the Corridor on one day.
const fixture = (date) =>
  JSON.parse(readFileSync(new URL(`./fixtures/gfm/footprints-${date}.json`, import.meta.url), 'utf8'));

test('a day with passes gives its date, the times of the pass and one outline per scene', () => {
  const pass = parsePass(fixture('2026-12-19'), '2026-12-19');
  assert.equal(pass.date, '2026-12-19');
  assert.equal(pass.sensedFrom, '2026-12-19T09:11:35Z');
  assert.equal(pass.sensedTo, '2026-12-19T09:14:30Z');
  // 25 features, but GFM repeats each scene once per map tile: 8 scenes.
  assert.equal(pass.footprints.length, 8);
});

test('outlines are rings of [lat, lon] for the map', () => {
  const pass = parsePass(fixture('2026-12-19'), '2026-12-19');
  const scene = pass.footprints.find((ring) => ring.some(([lat, lon]) => lat === -27.212 && lon === -55.965));
  assert.ok(scene, 'the scene over Corrientes is there, latitude first');
  assert.deepEqual(scene[0], scene.at(-1), 'the ring is closed');
});

test('the most recent pass of another day is read the same way', () => {
  const pass = parsePass(fixture('2026-12-21'), '2026-12-21');
  assert.equal(pass.sensedFrom, '2026-12-21T08:55:13Z');
  assert.equal(pass.footprints.length, 7);
});

test('a day with no pass over the Corridor gives nothing', () => {
  assert.equal(parsePass({ type: 'FeatureCollection', features: [] }, '2026-12-18'), null);
  assert.equal(parsePass({}, '2026-12-18'), null);
});

test('the days asked for run back from today, in UTC, most recent first', () => {
  const now = Date.parse('2026-12-21T02:30:00Z'); // still 20 December in Argentina
  assert.deepEqual(passDates(now, 3), ['2026-12-21', '2026-12-20', '2026-12-19']);
});

test('the request asks for the Corridor and the day', () => {
  const url = new URL(footprintsUrl('2026-12-19'));
  assert.equal(url.searchParams.get('time'), '2026-12-19');
  assert.equal(url.searchParams.get('layers'), 'observed_flood_extent_footprint');
  assert.match(url.searchParams.get('CQL_FILTER'), /^BBOX\(footprint_geom,-61\.2,-35\.3,-53\.4,-24\.9\)$/);
});
