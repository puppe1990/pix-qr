const test = require('node:test');
const assert = require('node:assert/strict');
const { faker } = require('@faker-js/faker');
const { openStore } = require('../lib/store');
const { createApp } = require('../server');

async function listen(app) {
  const server = await new Promise((resolve) => {
    const httpServer = app.listen(0, '127.0.0.1', () => resolve(httpServer));
  });
  const { port } = server.address();

  return {
    url: `http://127.0.0.1:${port}`,
    async close() {
      await new Promise((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
    },
  };
}

async function startApp() {
  const store = await openStore({ url: ':memory:' });
  const hosted = await listen(createApp({ store }));
  return { store, ...hosted };
}

test('GET / offers a form to create a casa', async () => {
  const { url, close } = await startApp();

  try {
    const response = await fetch(`${url}/`);
    const body = await response.text();

    assert.equal(response.status, 200);
    assert.match(body, /name="name"/);
    assert.match(body, /action="\/tenants"/);
    assert.match(body, /Criar casa Pix/);
  } finally {
    await close();
  }
});

test('POST /tenants creates a casa and redirects to it', async () => {
  const { url, close } = await startApp();
  const name = 'Casa da Edna';

  try {
    const response = await fetch(`${url}/tenants`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ name }).toString(),
      redirect: 'manual',
    });

    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/t/casa-da-edna');
  } finally {
    await close();
  }
});

test('POST /tenants with a blank name stays on home with an error', async () => {
  const { url, close } = await startApp();

  try {
    const response = await fetch(`${url}/tenants`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ name: '   ' }).toString(),
    });
    const body = await response.text();

    assert.equal(response.status, 400);
    assert.match(body, /Nome obrigatorio/);
  } finally {
    await close();
  }
});

test('GET /t/:slug shows the casa, saved keys and cobranca form', async () => {
  const { store, url, close } = await startApp();
  const tenant = await store.createTenant({ name: faker.company.name() });
  const label = faker.word.noun();
  const pixKey = faker.string.numeric(11);
  await store.saveKey({
    tenantSlug: tenant.slug,
    label,
    keyType: 'cpf',
    pixKey,
  });

  try {
    const response = await fetch(`${url}/t/${tenant.slug}`);
    const body = await response.text();

    assert.equal(response.status, 200);
    assert.match(body, new RegExp(tenant.name));
    assert.match(body, new RegExp(label));
    assert.match(body, /id="savedKey"/);
    assert.match(body, /id="savedKeysJson"/);
    assert.match(body, /id="pixForm"/);
    assert.match(body, /action="\/t\/.*\/keys"/);
  } finally {
    await close();
  }
});

test('GET /t/missing is 404', async () => {
  const { url, close } = await startApp();

  try {
    const response = await fetch(`${url}/t/nao-existe`);
    assert.equal(response.status, 404);
    assert.match(await response.text(), /Casa nao encontrada/);
  } finally {
    await close();
  }
});

test('POST /t/:slug/keys saves a Pix key and redirects back to the casa', async () => {
  const { store, url, close } = await startApp();
  const tenant = await store.createTenant({ name: faker.company.name() });
  const label = faker.word.noun();
  const pixKey = faker.string.numeric(11);

  try {
    const response = await fetch(`${url}/t/${tenant.slug}/keys`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        label,
        keyType: 'cpf',
        pixKey,
      }).toString(),
      redirect: 'manual',
    });

    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), `/t/${tenant.slug}`);

    const keys = await store.listKeys(tenant.slug);
    assert.equal(keys.length, 1);
    assert.equal(keys[0].label, label);
    assert.equal(keys[0].pixKey, pixKey);
  } finally {
    await close();
  }
});

test('POST /t/:slug/keys/:id/delete removes the key', async () => {
  const { store, url, close } = await startApp();
  const tenant = await store.createTenant({ name: faker.company.name() });
  const saved = await store.saveKey({
    tenantSlug: tenant.slug,
    label: faker.word.noun(),
    keyType: 'cpf',
    pixKey: faker.string.numeric(11),
  });

  try {
    const response = await fetch(`${url}/t/${tenant.slug}/keys/${saved.id}/delete`, {
      method: 'POST',
      redirect: 'manual',
    });

    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), `/t/${tenant.slug}`);
    assert.deepEqual(await store.listKeys(tenant.slug), []);
  } finally {
    await close();
  }
});
