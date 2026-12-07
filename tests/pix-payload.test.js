const test = require('node:test');
const assert = require('node:assert/strict');
const { buildPixPayload } = require('../lib/pix-payload');

test('buildPixPayload generates payload for CPF key', () => {
  const payload = buildPixPayload({
    pixKeyType: 'cpf',
    pixKey: '529.982.247-25',
    amount: 10.5,
  });

  assert.match(payload, /BR\.GOV\.BCB\.PIX/);
  assert.match(payload, /52998224725/);
  assert.match(payload, /540510\.50/);
  assert.match(payload, /5901N/);
  assert.match(payload, /6001C/);
});

test('buildPixPayload generates payload for CNPJ key', () => {
  const payload = buildPixPayload({
    pixKeyType: 'cnpj',
    pixKey: '12.345.678/0001-90',
    amount: 0,
  });

  assert.match(payload, /12345678000190/);
});

test('buildPixPayload generates payload for email key', () => {
  const payload = buildPixPayload({
    pixKeyType: 'email',
    pixKey: ' pix@empresa.com.br ',
    amount: 0,
  });

  assert.match(payload, /pix@empresa\.com\.br/);
});

test('buildPixPayload generates payload for phone key', () => {
  const payload = buildPixPayload({
    pixKeyType: 'phone',
    pixKey: '+55 (11) 99876-5432',
    amount: 0,
  });

  assert.match(payload, /\+5511998765432/);
});

test('buildPixPayload generates payload for random key without amount', () => {
  const payload = buildPixPayload({
    pixKeyType: 'random',
    pixKey: '123e4567-e89b-12d3-a456-426614174000',
    amount: 0,
  });

  assert.match(payload, /123e4567-e89b-12d3-a456-426614174000/);
  assert.doesNotMatch(payload, /54\d{2}/);
});

test('buildPixPayload uses custom identifier when provided', () => {
  const payload = buildPixPayload({
    pixKeyType: 'cnpj',
    pixKey: '01.487.734/0001-01',
    identifier: 'PGTOLOJA123',
    amount: 1680,
  });

  assert.match(payload, /62150511PGTOLOJA123/);
  assert.match(payload, /54071680\.00/);
});

test('buildPixPayload formats CRC field as 6304 followed by 4 hex characters', () => {
  const payload = buildPixPayload({
    pixKeyType: 'cnpj',
    pixKey: '01.487.734/0001-01',
    amount: 1680,
  });

  assert.match(payload, /6304[0-9A-F]{4}$/);
  assert.doesNotMatch(payload, /630204/);
});

test('buildPixPayload throws with field context when the key is invalid', () => {
  assert.throws(
    () => buildPixPayload({ pixKeyType: 'cpf', pixKey: '123', amount: 0 }),
    (error) => {
      assert.match(error.message, /Pix payload recusado/);
      assert.match(error.message, /campo pixKey/);
      assert.match(error.message, /123/);
      return true;
    }
  );
});
