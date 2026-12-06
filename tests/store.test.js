const test = require('node:test');
const assert = require('node:assert/strict');
const { faker } = require('@faker-js/faker');
const { openStore } = require('../lib/store');

async function memoryStore(t) {
  const store = await openStore({ url: ':memory:' });
  t.after(() => store.close());
  return store;
}

function validCpf() {
  return faker.string.numeric(11);
}

function account() {
  return {
    email: faker.internet.email().toLowerCase(),
    password: faker.internet.password({ length: 12 }),
  };
}

test('signup creates a user and a session token', async (t) => {
  const store = await memoryStore(t);
  const { email, password } = account();
  const result = await store.signup({ email, password });

  assert.ok(result.user.id);
  assert.equal(result.user.email, email);
  assert.equal(result.user.passwordHash, undefined);
  assert.match(result.token, /^[a-f0-9]{64}$/);
});

test('signup normalizes email and rejects a duplicate', async (t) => {
  const store = await memoryStore(t);
  const { password } = account();
  const email = 'Edna@Loja.COM';

  await store.signup({ email, password });

  await assert.rejects(
    () => store.signup({ email: 'edna@loja.com', password }),
    /ja tem conta/
  );
});

test('signup rejects a blank email', async (t) => {
  const store = await memoryStore(t);

  await assert.rejects(
    () => store.signup({ email: '  ', password: 'senha-boa-12' }),
    /Email obrigatorio/
  );
});

test('signup rejects a short password', async (t) => {
  const store = await memoryStore(t);

  await assert.rejects(
    () => store.signup({ email: faker.internet.email(), password: 'curta' }),
    /8 caracteres/
  );
});

test('signin returns a session for the right password', async (t) => {
  const store = await memoryStore(t);
  const { email, password } = account();
  await store.signup({ email, password });

  const result = await store.signin({ email, password });

  assert.equal(result.user.email, email);
  assert.match(result.token, /^[a-f0-9]{64}$/);
});

test('signin rejects a wrong password', async (t) => {
  const store = await memoryStore(t);
  const { email, password } = account();
  await store.signup({ email, password });

  await assert.rejects(
    () => store.signin({ email, password: 'senha-errada-99' }),
    /Email ou senha invalidos/
  );
});

test('userFromSession returns the user until signout', async (t) => {
  const store = await memoryStore(t);
  const { email, password } = account();
  const { user, token } = await store.signup({ email, password });

  assert.equal((await store.userFromSession(token)).id, user.id);

  await store.signout(token);

  assert.equal(await store.userFromSession(token), null);
});

test('saveKey stores a labeled Pix key on the user', async (t) => {
  const store = await memoryStore(t);
  const { user } = await store.signup(account());
  const pixKey = validCpf();
  const label = faker.person.firstName();
  const masked = `${pixKey.slice(0, 3)}.${pixKey.slice(3, 6)}.${pixKey.slice(6, 9)}-${pixKey.slice(9)}`;

  const saved = await store.saveKey({
    userId: user.id,
    label,
    keyType: 'cpf',
    pixKey: masked,
  });

  assert.equal(saved.label, label);
  assert.equal(saved.keyType, 'cpf');
  assert.equal(saved.pixKey, pixKey);

  const keys = await store.listKeys(user.id);
  assert.equal(keys.length, 1);
  assert.equal(keys[0].pixKey, pixKey);
});

test('listKeys does not leak keys from another user', async (t) => {
  const store = await memoryStore(t);
  const a = await store.signup(account());
  const b = await store.signup(account());

  await store.saveKey({
    userId: a.user.id,
    label: faker.word.noun(),
    keyType: 'cpf',
    pixKey: validCpf(),
  });

  assert.deepEqual(await store.listKeys(b.user.id), []);
});

test('saveKey rejects an invalid Pix key', async (t) => {
  const store = await memoryStore(t);
  const { user } = await store.signup(account());

  await assert.rejects(
    () => store.saveKey({
      userId: user.id,
      label: faker.word.noun(),
      keyType: 'cpf',
      pixKey: '123',
    }),
    /CPF/
  );
});

test('saveKey rejects a blank label', async (t) => {
  const store = await memoryStore(t);
  const { user } = await store.signup(account());

  await assert.rejects(
    () => store.saveKey({
      userId: user.id,
      label: '  ',
      keyType: 'cpf',
      pixKey: validCpf(),
    }),
    /Apelido obrigatorio/
  );
});

test('saveKey rejects a duplicate key on the same user', async (t) => {
  const store = await memoryStore(t);
  const { user } = await store.signup(account());
  const pixKey = validCpf();

  await store.saveKey({
    userId: user.id,
    label: faker.word.noun(),
    keyType: 'cpf',
    pixKey,
  });

  await assert.rejects(
    () => store.saveKey({
      userId: user.id,
      label: faker.word.noun(),
      keyType: 'cpf',
      pixKey,
    }),
    /ja esta salva/
  );
});

test('deleteKey removes only that key from the user', async (t) => {
  const store = await memoryStore(t);
  const { user } = await store.signup(account());
  const first = await store.saveKey({
    userId: user.id,
    label: faker.word.noun(),
    keyType: 'cpf',
    pixKey: validCpf(),
  });
  const second = await store.saveKey({
    userId: user.id,
    label: faker.word.noun(),
    keyType: 'email',
    pixKey: faker.internet.email(),
  });

  await store.deleteKey({ userId: user.id, keyId: first.id });

  const keys = await store.listKeys(user.id);
  assert.equal(keys.length, 1);
  assert.equal(keys[0].id, second.id);
});
