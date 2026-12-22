import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import vm from 'node:vm';

// The service worker is a classic script; run it with a stand-in `self` to
// read its rules.
const site = new URL('../site/', import.meta.url).pathname;
const context = {
  self: { addEventListener() {}, registration: { scope: 'https://susekr.github.io/monitor-sar-argentina/' } },
  URL,
};
vm.runInNewContext(readFileSync(join(site, 'sw.js'), 'utf8'), context);
// Copied out of the script's own realm so assertions compare plain arrays.
const APP_FILES = [...context.self.offline.APP_FILES];
const { kindOf } = context.self.offline;

function filesUnder(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? filesUnder(path) : [relative(site, path)];
  });
}

test('every file of the page is saved for use without signal', () => {
  const page = filesUnder(site).filter(
    (path) =>
      !path.startsWith('data/') && // the Snapshot is saved when it is read
      !path.startsWith('layers/') && // large layers are saved the first time they are switched on
      !/(^|\/)(LICENSE|README\.txt)$/.test(path) &&
      !path.endsWith('.DS_Store') &&
      path !== 'sw.js',
  );
  const missing = page.filter((path) => !APP_FILES.includes(path));
  assert.deepEqual(missing, [], 'add these to APP_FILES in site/sw.js');
  const gone = APP_FILES.filter((path) => path !== './' && !page.includes(path));
  assert.deepEqual(gone, [], 'these are listed in APP_FILES but do not exist');
});

test('the Snapshot, the page and its layers are kept; other sites are left alone', () => {
  const base = 'https://susekr.github.io/monitor-sar-argentina/';
  assert.equal(kindOf(`${base}data/snapshot.json`), 'snapshot');
  assert.equal(kindOf(`${base}data/snapshot.json?t=1`), 'snapshot');
  assert.equal(kindOf(`${base}`), 'page');
  assert.equal(kindOf(`${base}app.js`), 'page');
  assert.equal(kindOf(`${base}layers/renabap-2023.json`), 'page');
  assert.equal(kindOf('https://tile.openstreetmap.org/7/43/76.png'), null);
  assert.equal(kindOf('https://wms.ign.gob.ar/geoserver/ows?service=WFS'), null);
  assert.equal(kindOf('https://susekr.github.io/other-project/app.js'), null);
});
