const test = require('node:test');
const assert = require('node:assert/strict');
const { faker } = require('@faker-js/faker');
const { hashPassword, verifyPassword } = require('../lib/password');

test('verifyPassword accepts the original password', () => {
  const password = faker.internet.password({ length: 12 });
  const stored = hashPassword(password);

  assert.equal(verifyPassword(password, stored), true);
});

test('verifyPassword rejects a different password', () => {
  const stored = hashPassword(faker.internet.password({ length: 12 }));

  assert.equal(verifyPassword('outra-senha-errada', stored), false);
});
