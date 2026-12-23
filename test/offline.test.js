import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdir, readFile } from 'node:fs/promises';
import { relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { snapshotNotice } from '../site/lib/notice.js';
import { fetchSnapshot, savedSnapshot, isNewer } from '../site/lib/load.js';

const now = Date.parse('2026-12-23T15:00:00Z');
const collected = (hoursAgo) => ({ collectedAt: new Date(now - hoursAgo * 60 * 60 * 1000).toISOString() });

test('a recent Snapshot just read needs no warning', () => {
  assert.equal(snapshotNotice(collected(2.9), now, true), null);
});

test('a Snapshot over 3 hours old is said to be old, with its age', () => {
  const notice = snapshotNotice(collected(5 * 24), now, true);
  assert.equal(notice.old, true);
  assert.equal(notice.title, 'Datos viejos, de hace 5 días.');
  assert.match(notice.text, /No muestran la situación actual/);
});

test('a saved Snapshot is said to be saved, with its age', () => {
  const notice = snapshotNotice(collected(1), now, false);
  assert.equal(notice.old, false);
  assert.equal(notice.title, 'Datos guardados, de hace 1 h.');
  assert.match(notice.text, /No se pudo leer una actualización/);
});

// The part of a browser's Cache the page uses.
function fakeStore() {
  const kept = new Map();
  return { put: async (key, response) => void kept.set(key, response), match: async (key) => kept.get(key)?.clone() };
}

test('the last Snapshot read is there when the network fails', async () => {
  const store = fakeStore();
  assert.equal(await savedSnapshot(store), null);
  await fetchSnapshot(async () => Response.json(collected(1)), store);
  await assert.rejects(fetchSnapshot(async () => { throw new TypeError('sin red'); }, store));
  await assert.rejects(fetchSnapshot(async () => new Response('', { status: 500 }), store));
  assert.deepEqual(await savedSnapshot(store), collected(1));
});

test('a browser that keeps nothing, or a full phone, still shows the data', async () => {
  const read = async () => Response.json(collected(1));
  const full = { put: async () => { throw new Error('QuotaExceededError'); } };
  assert.deepEqual(await fetchSnapshot(read, null), collected(1));
  assert.deepEqual(await fetchSnapshot(read, full), collected(1));
  assert.equal(await savedSnapshot(null), null);
});

test('the page never goes back to an older Snapshot', () => {
  assert.equal(isNewer(collected(1), null), true);
  assert.equal(isNewer(collected(1), collected(2)), true);
  assert.equal(isNewer(collected(2), collected(1)), false);
  assert.equal(isNewer(collected(1), collected(1)), false);
});

test('the service worker keeps every file of the page', async () => {
  const site = new URL('../site/', import.meta.url);
  const worker = await readFile(new URL('sw.js', site), 'utf8');
  const listed = [...worker.match(/const FILES = \[([^\]]*)\]/)[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  const files = (await readdir(site, { recursive: true, withFileTypes: true }))
    .filter((entry) => entry.isFile())
    .map((entry) => relative(fileURLToPath(site), `${entry.parentPath}/${entry.name}`).replaceAll(sep, '/'))
    .filter((file) => !/^(sw\.js|data\/.*|vendor\/LICENSE.*)$|(^|\/)\./.test(file))
    .map((file) => (file === 'index.html' ? './' : file));
  assert.deepEqual(listed.toSorted(), files.toSorted());
});
