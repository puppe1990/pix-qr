const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { openStore } = require('./lib/store');
const { renderHome, renderTenant, renderNotFound } = require('./lib/html');

const ROOT = __dirname;

function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function createApp({ store }) {
  const app = express();
  app.use(express.urlencoded({ extended: false }));

  app.get('/', (_req, res) => {
    res.type('html').send(renderHome());
  });

  app.post('/tenants', asyncRoute(async (req, res) => {
    try {
      const tenant = await store.createTenant({ name: req.body.name });
      res.redirect(302, `/t/${tenant.slug}`);
    } catch (error) {
      if (error.status === 400) {
        res.status(400).type('html').send(renderHome({ error: error.message }));
        return;
      }

      throw error;
    }
  }));

  app.get('/t/:slug', asyncRoute(async (req, res) => {
    const tenant = await store.getTenant(req.params.slug);

    if (!tenant) {
      res.status(404).type('html').send(renderNotFound());
      return;
    }

    const keys = await store.listKeys(tenant.slug);
    res.type('html').send(renderTenant({ tenant, keys }));
  }));

  app.post('/t/:slug/keys', asyncRoute(async (req, res) => {
    const tenant = await store.getTenant(req.params.slug);

    if (!tenant) {
      res.status(404).type('html').send(renderNotFound());
      return;
    }

    try {
      await store.saveKey({
        tenantSlug: tenant.slug,
        label: req.body.label,
        keyType: req.body.keyType,
        pixKey: req.body.pixKey,
      });
      res.redirect(302, `/t/${tenant.slug}`);
    } catch (error) {
      if (error.status === 400) {
        const keys = await store.listKeys(tenant.slug);
        res.status(400).type('html').send(renderTenant({ tenant, keys, error: error.message }));
        return;
      }

      throw error;
    }
  }));

  app.post('/t/:slug/keys/:id/delete', asyncRoute(async (req, res) => {
    const tenant = await store.getTenant(req.params.slug);

    if (!tenant) {
      res.status(404).type('html').send(renderNotFound());
      return;
    }

    await store.deleteKey({ tenantSlug: tenant.slug, keyId: req.params.id });
    res.redirect(302, `/t/${tenant.slug}`);
  }));

  app.use(express.static(ROOT, { index: false }));

  return app;
}

async function main() {
  const dbPath = process.env.DATABASE_PATH || path.join(ROOT, 'data', 'app.db');
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const store = await openStore({ url: `file:${dbPath}` });
  const app = createApp({ store });
  const port = Number(process.env.PORT) || 4174;

  if (port === 8765) {
    throw new Error(`PORT 8765 is reserved for the switcher. Use another port, got ${port}`);
  }

  app.listen(port, '0.0.0.0', () => {
    process.stdout.write(`pix-qr on http://127.0.0.1:${port}\n`);
  });
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

module.exports = { createApp };
