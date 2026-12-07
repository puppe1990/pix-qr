const test = require('node:test');
const assert = require('node:assert/strict');
const { faker } = require('@faker-js/faker');
const {
  applySavedKey,
  chargeFormFromSavedKey,
  findSavedKey,
  parseSavedKeysJson,
} = require('../lib/pix-key');

test('applySavedKey copies type and key onto the cobranca form', () => {
  const form = {
    pixKeyType: 'email',
    pixKey: faker.internet.email(),
  };
  const saved = {
    keyType: 'cpf',
    pixKey: faker.string.numeric(11),
  };

  const filled = applySavedKey(form, saved);

  assert.equal(filled.pixKeyType, saved.keyType);
  assert.equal(filled.pixKey, saved.pixKey);
  assert.equal(form.pixKeyType, saved.keyType);
  assert.equal(form.pixKey, saved.pixKey);
});

test('applySavedKey ignores a missing saved key', () => {
  const form = {
    pixKeyType: 'cnpj',
    pixKey: faker.string.numeric(14),
  };
  const snapshot = { ...form };

  const filled = applySavedKey(form, null);

  assert.deepEqual(filled, snapshot);
});

test('chargeFormFromSavedKey fills an empty cobranca from the selected saved key', () => {
  const pixKey = faker.internet.email().toLowerCase();
  const savedKeys = [{
    id: 4,
    label: 'Mercado Pago',
    keyType: 'email',
    pixKey,
  }];

  const filled = chargeFormFromSavedKey(
    { pixKeyType: 'cpf', pixKey: '', identifier: 'PGTOLOJA123', amount: '13' },
    savedKeys,
    '4'
  );

  assert.equal(filled.pixKeyType, 'email');
  assert.equal(filled.pixKey, pixKey);
  assert.equal(filled.identifier, 'PGTOLOJA123');
  assert.equal(findSavedKey(savedKeys, 4).pixKey, pixKey);
});

test('parseSavedKeysJson reads the dashboard JSON blob', () => {
  const pixKey = faker.internet.email().toLowerCase();
  const keys = parseSavedKeysJson(JSON.stringify([{ id: 1, keyType: 'email', pixKey }]));

  assert.equal(keys[0].id, 1);
  assert.equal(keys[0].pixKey, pixKey);
});
