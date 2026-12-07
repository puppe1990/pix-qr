const crypto = require('node:crypto');
const { createClient } = require('@libsql/client');
const { validatePixForm } = require('./pix-key');
const { hashPassword, verifyPassword } = require('./password');

const SESSION_MS = 30 * 24 * 60 * 60 * 1000;

function StoreError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function mapUser(row) {
  if (!row) {
    return null;
  }

  return {
    id: Number(row.id),
    email: row.email,
  };
}

function mapKey(row) {
  return {
    id: Number(row.id),
    label: row.label,
    keyType: row.key_type,
    pixKey: row.pix_key,
  };
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

function isEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

async function openStore(options = {}) {
  const client = createClient({
    url: options.url || ':memory:',
  });

  const existing = await client.execute(
    "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'pix_keys'"
  );

  if (existing.rows.length) {
    const cols = await client.execute('PRAGMA table_info(pix_keys)');
    const names = cols.rows.map((row) => row.name);

    if (names.includes('tenant_id') && !names.includes('user_id')) {
      await client.execute('DROP TABLE pix_keys');
      await client.execute('DROP TABLE IF EXISTS tenants');
    }
  }

  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL,
      expires_at INTEGER NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    );

    CREATE TABLE IF NOT EXISTS pix_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      key_type TEXT NOT NULL,
      pix_key TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (user_id, pix_key),
      FOREIGN KEY (user_id) REFERENCES users(id)
    );
  `);

  async function createSession(userId) {
    const token = crypto.randomBytes(32).toString('hex');
    await client.execute({
      sql: 'INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)',
      args: [token, userId, Date.now() + SESSION_MS],
    });
    return token;
  }

  async function signup({ email, password }) {
    const normalized = normalizeEmail(email);

    if (!normalized) {
      throw StoreError('Email obrigatorio.');
    }

    if (!isEmail(normalized)) {
      throw StoreError('Email invalido.');
    }

    if (String(password || '').length < 8) {
      throw StoreError('Senha precisa ter pelo menos 8 caracteres.');
    }

    try {
      const inserted = await client.execute({
        sql: 'INSERT INTO users (email, password_hash) VALUES (?, ?) RETURNING id, email',
        args: [normalized, hashPassword(password)],
      });
      const user = mapUser(inserted.rows[0]);
      const token = await createSession(user.id);
      return { user, token };
    } catch (error) {
      if (String(error.message || '').includes('UNIQUE')) {
        throw StoreError('Esse email ja tem conta.');
      }

      throw error;
    }
  }

  async function signin({ email, password }) {
    const normalized = normalizeEmail(email);
    const result = await client.execute({
      sql: 'SELECT id, email, password_hash FROM users WHERE email = ?',
      args: [normalized],
    });
    const row = result.rows[0];

    if (!row || !verifyPassword(password, row.password_hash)) {
      throw StoreError('Email ou senha invalidos.');
    }

    const user = mapUser(row);
    const token = await createSession(user.id);
    return { user, token };
  }

  async function userFromSession(token) {
    if (!token) {
      return null;
    }

    const result = await client.execute({
      sql: `
        SELECT users.id, users.email
        FROM sessions
        JOIN users ON users.id = sessions.user_id
        WHERE sessions.token = ? AND sessions.expires_at > ?
      `,
      args: [token, Date.now()],
    });

    return mapUser(result.rows[0]);
  }

  async function signout(token) {
    if (!token) {
      return;
    }

    await client.execute({
      sql: 'DELETE FROM sessions WHERE token = ?',
      args: [token],
    });
  }

  async function listKeys(userId) {
    const result = await client.execute({
      sql: `
        SELECT id, label, key_type, pix_key
        FROM pix_keys
        WHERE user_id = ?
        ORDER BY id ASC
      `,
      args: [userId],
    });

    return result.rows.map(mapKey);
  }

  async function saveKey({ userId, label, keyType, pixKey }) {
    const trimmedLabel = String(label || '').trim();

    if (!trimmedLabel) {
      throw StoreError('Apelido obrigatorio.');
    }

    const validation = validatePixForm({
      pixKeyType: keyType,
      pixKey,
      amount: 0,
    });

    if (!validation.ok) {
      throw StoreError(validation.error);
    }

    try {
      const inserted = await client.execute({
        sql: `
          INSERT INTO pix_keys (user_id, label, key_type, pix_key)
          VALUES (?, ?, ?, ?)
          RETURNING id, label, key_type, pix_key
        `,
        args: [userId, trimmedLabel, keyType, validation.normalizedKey],
      });

      return mapKey(inserted.rows[0]);
    } catch (error) {
      if (String(error.message || '').includes('UNIQUE')) {
        throw StoreError('Essa chave ja esta salva nesta conta.');
      }

      throw error;
    }
  }

  async function deleteKey({ userId, keyId }) {
    await client.execute({
      sql: 'DELETE FROM pix_keys WHERE id = ? AND user_id = ?',
      args: [Number(keyId), userId],
    });
  }

  async function close() {
    client.close();
  }

  return {
    signup,
    signin,
    userFromSession,
    signout,
    listKeys,
    saveKey,
    deleteKey,
    close,
  };
}

module.exports = { openStore, StoreError };
