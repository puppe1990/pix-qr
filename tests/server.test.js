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
  return {
    store,
    url: hosted.url,
    async close() {
      await hosted.close();
      await store.close();
    },
  };
}

function account() {
  return {
    email: faker.internet.email().toLowerCase(),
    password: faker.internet.password({ length: 12 }),
  };
}

function cookieFrom(response) {
  const header = response.headers.get('set-cookie') || '';
  return header.split(';')[0];
}

async function signup(url, { email, password }) {
  const response = await fetch(`${url}/cadastro`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email, password }).toString(),
    redirect: 'manual',
  });

  return { response, cookie: cookieFrom(response) };
}

test('GET / offers signup and signin forms', async () => {
  const { url, close } = await startApp();

  try {
    const response = await fetch(`${url}/`);
    const body = await response.text();

    assert.equal(response.status, 200);
    assert.match(body, /action="\/cadastro"/);
    assert.match(body, /action="\/entrar"/);
    assert.match(body, /Criar conta/);
    assert.match(body, /Entrar/);
    assert.doesNotMatch(body, /action="\/tenants"/);
  } finally {
    await close();
  }
});

test('POST /cadastro creates a session and redirects home', async () => {
  const { url, close } = await startApp();
  const { email, password } = account();

  try {
    const { response, cookie } = await signup(url, { email, password });

    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/');
    assert.match(cookie, /^pix_qr=/);
    assert.match(response.headers.get('set-cookie'), /HttpOnly/i);

    const home = await fetch(`${url}/`, { headers: { cookie } });
    const body = await home.text();

    assert.equal(home.status, 200);
    assert.match(body, new RegExp(email.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    assert.match(body, /id="pixForm"/);
    assert.match(body, /Cobrar com Pix/);
    assert.match(body, /action="\/sair"/);
  } finally {
    await close();
  }
});

test('POST /cadastro with a short password stays on home with an error', async () => {
  const { url, close } = await startApp();

  try {
    const response = await fetch(`${url}/cadastro`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        email: faker.internet.email(),
        password: 'curta',
      }).toString(),
    });
    const body = await response.text();

    assert.equal(response.status, 400);
    assert.match(body, /8 caracteres/);
    assert.match(body, /action="\/cadastro"/);
  } finally {
    await close();
  }
});

test('POST /entrar signs in with the same cookie flow', async () => {
  const { store, url, close } = await startApp();
  const { email, password } = account();
  await store.signup({ email, password });

  try {
    const response = await fetch(`${url}/entrar`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ email, password }).toString(),
      redirect: 'manual',
    });
    const cookie = cookieFrom(response);

    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/');

    const home = await fetch(`${url}/`, { headers: { cookie } });
    assert.match(await home.text(), /Cobrar com Pix/);
  } finally {
    await close();
  }
});

test('POST /sair clears the session', async () => {
  const { url, close } = await startApp();
  const { cookie } = await signup(url, account());

  try {
    const response = await fetch(`${url}/sair`, {
      method: 'POST',
      headers: { cookie },
      redirect: 'manual',
    });

    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/');

    const home = await fetch(`${url}/`, { headers: { cookie } });
    assert.match(await home.text(), /action="\/entrar"/);
  } finally {
    await close();
  }
});

test('POST /keys saves a Pix key for the signed-in user', async () => {
  const { store, url, close } = await startApp();
  const { email, password } = account();
  const { cookie } = await signup(url, { email, password });
  const user = await store.userFromSession(cookie.replace(/^pix_qr=/, ''));
  const label = faker.word.noun();
  const pixKey = faker.string.numeric(11);

  try {
    const response = await fetch(`${url}/keys`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        cookie,
      },
      body: new URLSearchParams({
        label,
        keyType: 'cpf',
        pixKey,
      }).toString(),
      redirect: 'manual',
    });

    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/');

    const keys = await store.listKeys(user.id);
    assert.equal(keys.length, 1);
    assert.equal(keys[0].label, label);
    assert.equal(keys[0].pixKey, pixKey);
  } finally {
    await close();
  }
});

test('POST /keys without a session redirects home', async () => {
  const { url, close } = await startApp();

  try {
    const response = await fetch(`${url}/keys`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        label: faker.word.noun(),
        keyType: 'cpf',
        pixKey: faker.string.numeric(11),
      }).toString(),
      redirect: 'manual',
    });

    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/');
  } finally {
    await close();
  }
});

test('POST /keys/:id/delete removes the key', async () => {
  const { store, url, close } = await startApp();
  const { cookie } = await signup(url, account());
  const user = await store.userFromSession(cookie.replace(/^pix_qr=/, ''));
  const saved = await store.saveKey({
    userId: user.id,
    label: faker.word.noun(),
    keyType: 'cpf',
    pixKey: faker.string.numeric(11),
  });

  try {
    const response = await fetch(`${url}/keys/${saved.id}/delete`, {
      method: 'POST',
      headers: { cookie },
      redirect: 'manual',
    });

    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/');
    assert.deepEqual(await store.listKeys(user.id), []);
  } finally {
    await close();
  }
});
