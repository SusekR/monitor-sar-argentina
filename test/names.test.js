import { test } from 'node:test';
import assert from 'node:assert/strict';
import { riverName, provinceName } from '../site/lib/names.js';

test("INA's joined-up river codes are written as names", () => {
  assert.equal(riverName('PARANAMED'), 'Paraná medio');
  assert.equal(riverName('PARANADELASPALMAS'), 'Paraná de las Palmas');
  assert.equal(riverName('RIODELAPLATA'), 'Río de la Plata');
  assert.equal(riverName('Uruguay'), 'Uruguay');
});

test('a river code we do not know is shown as INA writes it', () => {
  assert.equal(riverName('CANALGAFOTRE'), 'CANALGAFOTRE');
});

test("INA's province codes are written as names", () => {
  assert.equal(provinceName('ENTRERIOS'), 'Entre Ríos');
  assert.equal(provinceName('BUENOSAIRES'), 'Buenos Aires');
  assert.equal(provinceName('BRASIL'), 'Brasil');
});

test('a missing name stays missing', () => {
  assert.equal(riverName(null), null);
  assert.equal(provinceName(null), null);
});
