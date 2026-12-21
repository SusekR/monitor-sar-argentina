import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseFloodDays } from '../job/conae.js';

// Saved copy of CONAE's real WMS capabilities from 21 December 2026.
const xml = readFileSync(new URL('./fixtures/conae/capabilities.xml', import.meta.url), 'utf8');

test('the 7 daily Flood extent layers are found, most recent first, with their dates', () => {
  const days = parseFloodDays(xml);
  assert.equal(days.length, 7);
  assert.deepEqual(days[0], { layer: 'NOAA20-SNPP-GOES19_VIIRS-VIIRS-ABI_FLD_1', date: '2026-12-20' });
  assert.deepEqual(days[6], { layer: 'NOAA20-SNPP-GOES19_VIIRS-VIIRS-ABI_FLD_7', date: '2026-12-14' });
});

test('capabilities without the Flood extent layers give no days', () => {
  assert.deepEqual(parseFloodDays('<WMS_Capabilities></WMS_Capabilities>'), []);
});
