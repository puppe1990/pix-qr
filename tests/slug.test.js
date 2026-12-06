const test = require('node:test');
const assert = require('node:assert/strict');
const { slugify } = require('../lib/slug');

test('slugify lowercases, strips accents and punctuation', () => {
  assert.equal(slugify('Café São José!'), 'cafe-sao-jose');
});

test('slugify turns a blank name into casa', () => {
  assert.equal(slugify('   '), 'casa');
});

test('slugify collapses spaces into a single hyphen', () => {
  assert.equal(slugify('Loja da Edna'), 'loja-da-edna');
});
