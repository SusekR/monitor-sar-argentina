import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ignFeaturesUrl, parseFacilities, parseTowns, IGN_MAX_FEATURES } from '../site/lib/ign.js';

// Saved copies of IGN's real answers (21 December 2026): health facilities in
// the centre of Corrientes, and towns around Corrientes and Resistencia.
const read = (name) => JSON.parse(readFileSync(new URL(`./fixtures/ign/${name}`, import.meta.url), 'utf8'));

test('health facilities come with their name, kind and place', () => {
  const facilities = parseFacilities(read('salud-corrientes.json'));
  assert.equal(facilities.length, 43);
  assert.deepEqual(facilities[0], {
    id: 'salud_020801.10223',
    name: 'Centro de Atención Primaria de la Salud Juan XXIII Barrio Quilmes',
    kind: 'Centro de Atención Primaria de la Salud',
    lat: -27.4949241,
    lon: -58.8378595,
  });
});

test('towns come with their name, department and province, from a multipoint', () => {
  const towns = parseTowns(read('localidades-corrientes.json'));
  assert.equal(towns.length, 13);
  const resistencia = towns.find((t) => t.name === 'Resistencia');
  assert.deepEqual(
    { ...resistencia, id: undefined },
    { id: undefined, name: 'Resistencia', department: 'San Fernando', province: 'Chaco', lat: resistencia.lat, lon: resistencia.lon },
  );
  assert.ok(resistencia.lat < -27.4 && resistencia.lat > -27.5);
});

test('features without a place or a name are left out', () => {
  const json = {
    features: [
      { id: 'a', geometry: null, properties: { fna: 'Sin lugar' } },
      { id: 'b', geometry: { type: 'Point', coordinates: [-58, -27] }, properties: { fna: null, gna: 'Hospital' } },
    ],
  };
  assert.deepEqual(parseFacilities(json), [
    { id: 'b', name: 'Hospital', kind: 'Hospital', lat: -27, lon: -58 },
  ]);
  assert.deepEqual(parseFacilities({}), []);
});

test('the request asks for one layer inside the bounds shown, latitude first', () => {
  const url = new URL(ignFeaturesUrl('salud_020801', [[-27.52, -58.86], [-27.44, -58.78]]));
  assert.equal(url.searchParams.get('typeNames'), 'ign:salud_020801');
  assert.equal(url.searchParams.get('bbox'), '-27.52,-58.86,-27.44,-58.78,urn:ogc:def:crs:EPSG::4326');
  assert.equal(url.searchParams.get('count'), String(IGN_MAX_FEATURES));
  assert.equal(url.searchParams.get('outputFormat'), 'application/json');
});
