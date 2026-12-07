const test = require('node:test');
const assert = require('node:assert/strict');
const { faker } = require('@faker-js/faker');
const { applySavedKey } = require('../lib/pix-key');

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
