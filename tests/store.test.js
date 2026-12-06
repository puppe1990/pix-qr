const test = require('node:test');
const assert = require('node:assert/strict');
const { faker } = require('@faker-js/faker');
const { openStore } = require('../lib/store');

async function memoryStore() {
  return openStore({ url: ':memory:' });
}

function validCpf() {
  return faker.string.numeric(11);
}

test('createTenant slugs the name and keeps the display name', async () => {
  const store = await memoryStore();
  const name = 'Loja da Edna';
  const tenant = await store.createTenant({ name });

  assert.equal(tenant.name, name);
  assert.equal(tenant.slug, 'loja-da-edna');
  assert.ok(tenant.id);
});

test('createTenant rejects a blank name', async () => {
  const store = await memoryStore();

  await assert.rejects(
    () => store.createTenant({ name: '   ' }),
    /Nome obrigatorio/
  );
});

test('createTenant makes colliding names unique with a suffix', async () => {
  const store = await memoryStore();
  const name = faker.company.name();
  const first = await store.createTenant({ name });
  const second = await store.createTenant({ name });

  assert.notEqual(first.slug, second.slug);
  assert.equal((await store.getTenant(second.slug)).name, name);
});

test('saveKey stores a labeled Pix key on the tenant', async () => {
  const store = await memoryStore();
  const tenant = await store.createTenant({ name: faker.company.name() });
  const pixKey = validCpf();
  const label = faker.person.firstName();
  const masked = `${pixKey.slice(0, 3)}.${pixKey.slice(3, 6)}.${pixKey.slice(6, 9)}-${pixKey.slice(9)}`;

  const saved = await store.saveKey({
    tenantSlug: tenant.slug,
    label,
    keyType: 'cpf',
    pixKey: masked,
  });

  assert.equal(saved.label, label);
  assert.equal(saved.keyType, 'cpf');
  assert.equal(saved.pixKey, pixKey);

  const keys = await store.listKeys(tenant.slug);
  assert.equal(keys.length, 1);
  assert.equal(keys[0].pixKey, pixKey);
  assert.equal(keys[0].label, label);
});

test('listKeys does not leak keys from another tenant', async () => {
  const store = await memoryStore();
  const a = await store.createTenant({ name: faker.company.name() });
  const b = await store.createTenant({ name: faker.company.name() });

  await store.saveKey({
    tenantSlug: a.slug,
    label: faker.word.noun(),
    keyType: 'cpf',
    pixKey: validCpf(),
  });

  assert.deepEqual(await store.listKeys(b.slug), []);
});

test('saveKey rejects an invalid Pix key', async () => {
  const store = await memoryStore();
  const tenant = await store.createTenant({ name: faker.company.name() });

  await assert.rejects(
    () => store.saveKey({
      tenantSlug: tenant.slug,
      label: faker.word.noun(),
      keyType: 'cpf',
      pixKey: '123',
    }),
    /CPF/
  );
});

test('saveKey rejects a blank label', async () => {
  const store = await memoryStore();
  const tenant = await store.createTenant({ name: faker.company.name() });

  await assert.rejects(
    () => store.saveKey({
      tenantSlug: tenant.slug,
      label: '  ',
      keyType: 'cpf',
      pixKey: validCpf(),
    }),
    /Apelido obrigatorio/
  );
});

test('saveKey rejects a duplicate key on the same tenant', async () => {
  const store = await memoryStore();
  const tenant = await store.createTenant({ name: faker.company.name() });
  const pixKey = validCpf();

  await store.saveKey({
    tenantSlug: tenant.slug,
    label: faker.word.noun(),
    keyType: 'cpf',
    pixKey,
  });

  await assert.rejects(
    () => store.saveKey({
      tenantSlug: tenant.slug,
      label: faker.word.noun(),
      keyType: 'cpf',
      pixKey,
    }),
    /ja esta salva/
  );
});

test('deleteKey removes only that key from the tenant', async () => {
  const store = await memoryStore();
  const tenant = await store.createTenant({ name: faker.company.name() });
  const first = await store.saveKey({
    tenantSlug: tenant.slug,
    label: faker.word.noun(),
    keyType: 'cpf',
    pixKey: validCpf(),
  });
  const second = await store.saveKey({
    tenantSlug: tenant.slug,
    label: faker.word.noun(),
    keyType: 'email',
    pixKey: faker.internet.email(),
  });

  await store.deleteKey({ tenantSlug: tenant.slug, keyId: first.id });

  const keys = await store.listKeys(tenant.slug);
  assert.equal(keys.length, 1);
  assert.equal(keys[0].id, second.id);
});
