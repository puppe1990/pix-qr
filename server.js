const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const { openStore } = require('./lib/store');
const { renderHome, renderDashboard } = require('./lib/html');

const ROOT = __dirname;
const COOKIE = 'pix_qr';
const COOKIE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

function asyncRoute(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function readCookie(req, name) {
  const header = String(req.headers.cookie || '');

  for (const part of header.split(';')) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf('=');

    if (eq === -1) {
      continue;
    }

    if (trimmed.slice(0, eq) === name) {
      return decodeURIComponent(trimmed.slice(eq + 1));
    }
  }

  return '';
}

function setSessionCookie(res, token) {
  res.cookie(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: COOKIE_MAX_AGE_MS,
  });
}

function clearSessionCookie(res) {
  res.clearCookie(COOKIE, { path: '/' });
}

function createApp({ store }) {
  const app = express();
  app.use(express.urlencoded({ extended: false }));

  async function currentUser(req) {
    return store.userFromSession(readCookie(req, COOKIE));
  }

  async function requireUser(req, res) {
    const user = await currentUser(req);

    if (!user) {
      res.redirect(302, '/');
      return null;
    }

    return user;
  }

  function sendAuthError(res, error) {
    res.status(400).type('html').send(renderHome({ error: error.message }));
  }

  app.get('/', asyncRoute(async (req, res) => {
    const user = await currentUser(req);

    if (!user) {
      res.type('html').send(renderHome());
      return;
    }

    const keys = await store.listKeys(user.id);
    res.type('html').send(renderDashboard({ user, keys }));
  }));

  app.post('/cadastro', asyncRoute(async (req, res) => {
    try {
      const { token } = await store.signup({
        email: req.body.email,
        password: req.body.password,
      });
      setSessionCookie(res, token);
      res.redirect(302, '/');
    } catch (error) {
      if (error.status === 400) {
        sendAuthError(res, error);
        return;
      }

      throw error;
    }
  }));

  app.post('/entrar', asyncRoute(async (req, res) => {
    try {
      const { token } = await store.signin({
        email: req.body.email,
        password: req.body.password,
      });
      setSessionCookie(res, token);
      res.redirect(302, '/');
    } catch (error) {
      if (error.status === 400) {
        sendAuthError(res, error);
        return;
      }

      throw error;
    }
  }));

  app.post('/sair', asyncRoute(async (req, res) => {
    await store.signout(readCookie(req, COOKIE));
    clearSessionCookie(res);
    res.redirect(302, '/');
  }));

  app.post('/keys', asyncRoute(async (req, res) => {
    const user = await requireUser(req, res);

    if (!user) {
      return;
    }

    try {
      await store.saveKey({
        userId: user.id,
        label: req.body.label,
        keyType: req.body.keyType,
        pixKey: req.body.pixKey,
      });
      res.redirect(302, '/');
    } catch (error) {
      if (error.status === 400) {
        const keys = await store.listKeys(user.id);
        res.status(400).type('html').send(renderDashboard({ user, keys, error: error.message }));
        return;
      }

      throw error;
    }
  }));

  app.post('/keys/:id/delete', asyncRoute(async (req, res) => {
    const user = await requireUser(req, res);

    if (!user) {
      return;
    }

    await store.deleteKey({ userId: user.id, keyId: req.params.id });
    res.redirect(302, '/');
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
