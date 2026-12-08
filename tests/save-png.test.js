const test = require('node:test');
const assert = require('node:assert/strict');
const { faker } = require('@faker-js/faker');
const {
  blobFromPngDataUrl,
  pngDownloadNeedsShare,
  savePngFile,
} = require('../lib/save-png');

faker.seed(20261208);

const ONE_PIXEL_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';

function fakeSaveEnv(overrides = {}) {
  const clicks = [];
  const shares = [];
  const objectUrls = [];
  const timeouts = [];
  const bodyChildren = [];
  const env = {
    File,
    URL: {
      createObjectURL(blob) {
        const url = `blob:https://pix-qr.apps.gestaobem.com/${objectUrls.length}`;
        objectUrls.push({ blob, url });
        return url;
      },
      revokeObjectURL(url) {
        objectUrls.revoked = url;
      },
    },
    document: {
      createElement(tag) {
        const node = {
          tagName: tag,
          href: '',
          download: '',
          rel: '',
          click() {
            clicks.push({ href: node.href, download: node.download });
          },
          remove() {
            const index = bodyChildren.indexOf(node);
            if (index >= 0) {
              bodyChildren.splice(index, 1);
            }
          },
        };
        return node;
      },
      body: {
        appendChild(node) {
          bodyChildren.push(node);
          return node;
        },
      },
    },
    navigator: {
      standalone: false,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/120.0.0.0',
      platform: 'MacIntel',
      maxTouchPoints: 0,
      canShare(payload) {
        return Boolean(payload && payload.files && payload.files.length);
      },
      share(payload) {
        shares.push(payload);
        return Promise.resolve();
      },
    },
    matchMedia(query) {
      return { matches: false, media: query };
    },
    setTimeout(fn, ms) {
      timeouts.push({ fn, ms });
      return timeouts.length;
    },
  };

  if (overrides.navigator) {
    env.navigator = { ...env.navigator, ...overrides.navigator };
    delete overrides.navigator;
  }
  if (overrides.matchMedia) {
    env.matchMedia = overrides.matchMedia;
    delete overrides.matchMedia;
  }

  return { env: { ...env, ...overrides }, clicks, shares, objectUrls, timeouts, bodyChildren };
}

test('blobFromPngDataUrl builds a PNG blob from a data URL', async () => {
  const blob = blobFromPngDataUrl(ONE_PIXEL_PNG);
  const bytes = new Uint8Array(await blob.arrayBuffer());

  assert.equal(blob.type, 'image/png');
  assert.deepEqual([...bytes.slice(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
});

test('blobFromPngDataUrl rejects a non-PNG data URL with the received value', () => {
  const received = 'data:text/plain;base64,YQ==';

  assert.throws(
    () => blobFromPngDataUrl(received),
    (error) => {
      assert.match(error.message, /data:image\/png;base64/);
      assert.match(error.message, /data:text\/plain;base64,YQ==/);
      return true;
    }
  );
});

test('pngDownloadNeedsShare is true on iPhone and installed PWA', () => {
  const iphone = fakeSaveEnv({
    navigator: {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    },
  });
  const pwa = fakeSaveEnv({
    navigator: { standalone: true },
  });
  const android = fakeSaveEnv({
    navigator: {
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120.0.0.0 Mobile Safari/537.36',
    },
  });
  const desktopTab = fakeSaveEnv();

  assert.equal(pngDownloadNeedsShare(iphone.env), true);
  assert.equal(pngDownloadNeedsShare(pwa.env), true);
  assert.equal(pngDownloadNeedsShare(android.env), true);
  assert.equal(pngDownloadNeedsShare(desktopTab.env), false);
});

test('pngDownloadNeedsShare is true for display-mode standalone', () => {
  const { env } = fakeSaveEnv({
    matchMedia(query) {
      return { matches: query === '(display-mode: standalone)', media: query };
    },
  });

  assert.equal(pngDownloadNeedsShare(env), true);
});

test('savePngFile shares a PNG file on the iPhone PWA', async () => {
  const filename = `pix-qrcode-${faker.string.alphanumeric(8).toLowerCase()}.png`;
  const blob = blobFromPngDataUrl(ONE_PIXEL_PNG);
  const { env, clicks, shares } = fakeSaveEnv({
    navigator: {
      standalone: true,
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15',
    },
  });

  assert.equal(savePngFile(env, blob, filename), 'share');
  assert.equal(clicks.length, 0);
  assert.equal(shares.length, 1);
  assert.equal(shares[0].title, filename);
  assert.equal(shares[0].files.length, 1);
  assert.equal(shares[0].files[0].name, filename);
  assert.equal(shares[0].files[0].type, 'image/png');
});

test('savePngFile downloads a blob URL on desktop instead of a data URL', () => {
  const filename = `pix-qrcode-${faker.string.alphanumeric(8).toLowerCase()}.png`;
  const blob = blobFromPngDataUrl(ONE_PIXEL_PNG);
  const { env, clicks, shares, objectUrls, timeouts, bodyChildren } = fakeSaveEnv();

  assert.equal(savePngFile(env, blob, filename), 'download');
  assert.equal(shares.length, 0);
  assert.equal(clicks.length, 1);
  assert.match(clicks[0].href, /^blob:https:\/\/pix-qr\.apps\.gestaobem\.com\//);
  assert.equal(clicks[0].download, filename);
  assert.equal(objectUrls[0].blob, blob);
  assert.equal(bodyChildren.length, 0);
  assert.equal(timeouts[0].ms, 2000);
  timeouts[0].fn();
  assert.equal(objectUrls.revoked, clicks[0].href);
});

test('savePngFile ignores AbortError and downloads when share fails', async () => {
  const filename = `pix-qrcode-${faker.string.alphanumeric(8).toLowerCase()}.png`;
  const blob = blobFromPngDataUrl(ONE_PIXEL_PNG);
  const abortEnv = fakeSaveEnv({
    navigator: {
      standalone: true,
      share() {
        return Promise.reject(Object.assign(new Error('Share canceled'), { name: 'AbortError' }));
      },
    },
  });
  const failEnv = fakeSaveEnv({
    navigator: {
      standalone: true,
      share() {
        return Promise.reject(new Error('share unavailable'));
      },
    },
  });

  assert.equal(savePngFile(abortEnv.env, blob, filename), 'share');
  await Promise.resolve();
  assert.equal(abortEnv.clicks.length, 0);

  assert.equal(savePngFile(failEnv.env, blob, filename), 'share');
  await Promise.resolve();
  assert.equal(failEnv.clicks.length, 1);
  assert.match(failEnv.clicks[0].href, /^blob:/);
});
