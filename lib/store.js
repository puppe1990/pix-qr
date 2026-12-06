const { createClient } = require('@libsql/client');
const { validatePixForm } = require('../script');
const { slugify } = require('./slug');

function StoreError(message, status = 400) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function mapTenant(row) {
  if (!row) {
    return null;
  }

  return {
    id: Number(row.id),
    slug: row.slug,
    name: row.name,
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

async function openStore(options = {}) {
  const client = createClient({
    url: options.url || ':memory:',
  });

  await client.executeMultiple(`
    CREATE TABLE IF NOT EXISTS tenants (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      slug TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pix_keys (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      tenant_id INTEGER NOT NULL,
      label TEXT NOT NULL,
      key_type TEXT NOT NULL,
      pix_key TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      UNIQUE (tenant_id, pix_key),
      FOREIGN KEY (tenant_id) REFERENCES tenants(id)
    );
  `);

  async function getTenant(slug) {
    const result = await client.execute({
      sql: 'SELECT id, slug, name FROM tenants WHERE slug = ?',
      args: [slug],
    });

    return mapTenant(result.rows[0]);
  }

  async function uniqueSlug(name) {
    const base = slugify(name);
    let candidate = base;
    let suffix = 2;

    while (await getTenant(candidate)) {
      candidate = `${base}-${suffix}`;
      suffix += 1;
    }

    return candidate;
  }

  async function createTenant({ name }) {
    const trimmed = String(name || '').trim();

    if (!trimmed) {
      throw StoreError('Nome obrigatorio.');
    }

    const slug = await uniqueSlug(trimmed);
    const inserted = await client.execute({
      sql: 'INSERT INTO tenants (slug, name) VALUES (?, ?) RETURNING id, slug, name',
      args: [slug, trimmed],
    });

    return mapTenant(inserted.rows[0]);
  }

  async function listKeys(tenantSlug) {
    const tenant = await getTenant(tenantSlug);

    if (!tenant) {
      throw StoreError('Casa nao encontrada.', 404);
    }

    const result = await client.execute({
      sql: `
        SELECT id, label, key_type, pix_key
        FROM pix_keys
        WHERE tenant_id = ?
        ORDER BY id ASC
      `,
      args: [tenant.id],
    });

    return result.rows.map(mapKey);
  }

  async function saveKey({ tenantSlug, label, keyType, pixKey }) {
    const tenant = await getTenant(tenantSlug);

    if (!tenant) {
      throw StoreError('Casa nao encontrada.', 404);
    }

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
          INSERT INTO pix_keys (tenant_id, label, key_type, pix_key)
          VALUES (?, ?, ?, ?)
          RETURNING id, label, key_type, pix_key
        `,
        args: [tenant.id, trimmedLabel, keyType, validation.normalizedKey],
      });

      return mapKey(inserted.rows[0]);
    } catch (error) {
      if (String(error.message || '').includes('UNIQUE')) {
        throw StoreError('Essa chave ja esta salva nesta casa.');
      }

      throw error;
    }
  }

  async function deleteKey({ tenantSlug, keyId }) {
    const tenant = await getTenant(tenantSlug);

    if (!tenant) {
      throw StoreError('Casa nao encontrada.', 404);
    }

    await client.execute({
      sql: 'DELETE FROM pix_keys WHERE id = ? AND tenant_id = ?',
      args: [Number(keyId), tenant.id],
    });
  }

  return {
    createTenant,
    getTenant,
    listKeys,
    saveKey,
    deleteKey,
  };
}

module.exports = { openStore, StoreError };
