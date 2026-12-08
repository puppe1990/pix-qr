const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { registerServiceWorker, SERVICE_WORKER_URL } = require('../lib/pwa');
const { SITE_URL, CHARGE_PAGE_SCRIPTS, renderHome, renderDashboard } = require('../lib/html');

const ROOT = path.join(__dirname, '..');

function read(name) {
  return fs.readFileSync(path.join(ROOT, name), 'utf8');
}

function pngSize(filePath) {
  const header = fs.readFileSync(filePath).subarray(0, 24);
  return {
    width: header.readUInt32BE(16),
    height: header.readUInt32BE(20),
  };
}

test('home wires the Open Graph card for Cleat', () => {
  const html = renderHome();

  assert.match(html, new RegExp(`property="og:image" content="${SITE_URL}/og.png"`));
  assert.match(html, /property="og:image:width" content="1200"/);
  assert.match(html, /property="og:image:height" content="630"/);
  assert.match(html, /property="og:image:type" content="image\/png"/);
  assert.match(html, /name="twitter:card" content="summary_large_image"/);
  assert.match(html, new RegExp(`name="twitter:image" content="${SITE_URL}/og.png"`));
  assert.match(html, new RegExp(`property="og:url" content="${SITE_URL}/"`));
  assert.equal(SITE_URL, 'https://pix-qr.apps.gestaobem.com');
});

test('home wires the PWA chrome', () => {
  const html = renderHome();

  assert.match(html, /rel="manifest" href="\/manifest\.webmanifest"/);
  assert.match(html, /rel="apple-touch-icon" href="\/apple-touch-icon\.png"/);
  assert.match(html, /rel="icon" href="\/favicon\.svg"/);
  assert.match(html, /name="theme-color" content="#161513"/);
  assert.match(html, /name="apple-mobile-web-app-capable" content="yes"/);
  assert.match(html, /rel="stylesheet" href="\/assets\/app\.css"/);
  assert.doesNotMatch(html, /fonts\.googleapis\.com/);
  assert.doesNotMatch(html, /cdn\.tailwindcss\.com/);
});

test('og.html is a 1200 by 630 receipt Pix card', () => {
  const html = read('og.html');

  assert.match(html, /id="og"/);
  assert.match(html, /1200px/);
  assert.match(html, /630px/);
  assert.match(html, /#161513/);
  assert.match(html, /#0b5f54/);
  assert.match(html, /#fdfbf7/);
  assert.match(html, /Gerador de QR Code Pix/);
  assert.match(html, /class="tear"/);
  assert.match(html, /class="stripe"/);
  assert.doesNotMatch(html, /fonts\.googleapis\.com/);
  assert.doesNotMatch(html, /#22d3ee|#67e8f9|#38bdf8/);
});

test('og.png is 1200 by 630', () => {
  const filePath = path.join(ROOT, 'og.png');
  assert.equal(fs.existsSync(filePath), true, 'og.png missing — render og.html');
  assert.deepEqual(pngSize(filePath), { width: 1200, height: 630 });
});

test('manifest is an installable PWA', () => {
  const man = JSON.parse(read('manifest.webmanifest'));
  const srcs = man.icons.map((icon) => icon.src);

  assert.equal(man.name, 'Gerador QR Code Pix');
  assert.equal(man.short_name, 'Pix QR');
  assert.equal(man.display, 'standalone');
  assert.equal(man.start_url, '/');
  assert.equal(man.scope, '/');
  assert.equal(man.lang, 'pt-BR');
  assert.equal(man.theme_color, '#161513');
  assert.equal(man.background_color, '#161513');
  assert.ok(srcs.includes('/icon-192.png'));
  assert.ok(srcs.includes('/icon-512.png'));
  assert.ok(srcs.includes('/favicon.svg'));
});

test('PWA PNGs are square', () => {
  const files = {
    'icon-192.png': 192,
    'icon-512.png': 512,
    'apple-touch-icon.png': 180,
  };

  for (const [name, size] of Object.entries(files)) {
    const filePath = path.join(ROOT, name);
    assert.equal(fs.existsSync(filePath), true, `${name} missing — rasterize favicon.svg`);
    assert.deepEqual(pngSize(filePath), { width: size, height: size }, name);
  }
});

test('service worker precaches the Pix shell', () => {
  const sw = read('sw.js');

  assert.match(sw, /pix-qr-auth-v11/);
  assert.match(sw, /\/assets\/tokens\.css/);
  assert.match(sw, /\/assets\/app\.css/);
  assert.match(sw, /\/assets\/charge-ticket\.css/);
  assert.match(sw, /\/lib\/pix-key\.js/);
  assert.match(sw, /\/lib\/save-png\.js/);
  assert.match(sw, /\/script\.js/);
  assert.match(sw, /\/manifest\.webmanifest/);
  assert.match(sw, /ibm-plex-sans-400\.woff2/);
  assert.match(sw, /qrcode\.min\.js/);
  assert.match(sw, /skipWaiting/);
  assert.match(sw, /clients\.claim/);
  assert.match(sw, /request\.mode === 'navigate'/);
  assert.match(sw, /!request\.url\.startsWith\('http'\)/);
});

test('registerServiceWorker registers /sw.js when the browser supports it', () => {
  const calls = [];
  const env = {
    navigator: {
      serviceWorker: {
        register(url) {
          calls.push(url);
          return Promise.resolve();
        },
      },
    },
  };

  assert.equal(SERVICE_WORKER_URL, '/sw.js');
  assert.equal(registerServiceWorker(env), true);
  assert.deepEqual(calls, ['/sw.js']);
});

test('registerServiceWorker skips when serviceWorker is missing', () => {
  assert.equal(registerServiceWorker({ navigator: {} }), false);
  assert.equal(registerServiceWorker(undefined), false);
});

test('dashboard PNG export defaults to the shop counter', () => {
  const html = renderDashboard({
    user: { email: 'loja@exemplo.com' },
    keys: [],
  });

  assert.match(html, /<option value="balcao" selected>Balcão<\/option>/);
  assert.match(html, /id="savePngBtn"/);
  assert.match(html, /value="#161513"/);
});

test('export modules dropped the cyan glass poster', () => {
  const receipt = read('lib/receipt-export.js');
  const gradient = read('lib/export-gradient.js');
  const page = read('script.js');

  assert.doesNotMatch(receipt, /#67e8f9|#22d3ee|#a5f3fc/);
  assert.doesNotMatch(gradient, /#67e8f9|#22d3ee|#a5f3fc/);
  assert.doesNotMatch(page, /Arial/);
  assert.match(receipt, /buildPixReceiptExportPlan/);
  assert.match(receipt, /drawPixReceiptExport/);
});

test('dashboard cobranca uses the saved key without a required empty pix field', () => {
  const html = renderDashboard({
    user: { email: 'loja@exemplo.com' },
    keys: [{
      id: 9,
      label: 'Mercado Pago',
      keyType: 'email',
      pixKey: 'loja@exemplo.com',
    }],
  });
  const json = html.match(/id="savedKeysJson">([^<]*)<\/script>/)[1];

  assert.equal(JSON.parse(json)[0].id, 9);
  assert.match(html, /<option value="9" selected>/);
  assert.match(html, /id="pixForm"[^>]*novalidate/);
  assert.doesNotMatch(html, /id="pixKey" required/);
  assert.match(html, /id="pixKeyTypeField"/);
  assert.match(html, /id="pixKeyField"/);
});

test('dashboard loads charge page scripts in order', () => {
  const html = renderDashboard({
    user: { email: 'loja@exemplo.com' },
    keys: [],
  });

  CHARGE_PAGE_SCRIPTS.forEach((src) => {
    assert.match(html, new RegExp(`src="${src.replace('/', '\\/')}"`));
  });
  assert.deepEqual(CHARGE_PAGE_SCRIPTS, [
    '/lib/pix-key.js',
    '/lib/pix-payload.js',
    '/lib/export-gradient.js',
    '/lib/receipt-export.js',
    '/lib/save-png.js',
    '/lib/pwa.js',
    '/script.js',
  ]);
});

test('charge page scripts share one realm without redeclaring names', () => {
  const vm = require('node:vm');
  const source = CHARGE_PAGE_SCRIPTS
    .map((src) => read(src.replace(/^\//, '')))
    .join('\n;\n');
  const sandbox = { document: undefined };
  sandbox.globalThis = sandbox;

  vm.runInNewContext(source, sandbox);

  assert.equal(typeof sandbox.buildPixPayload, 'function');
  assert.equal(typeof sandbox.chargeFormFromSavedKey, 'function');
  assert.equal(typeof sandbox.PIX_DEFAULTS, 'object');
  assert.equal(typeof sandbox.applyExportGradient, 'function');
  assert.equal(typeof sandbox.drawPixReceiptExport, 'function');
  assert.equal(typeof sandbox.savePngFile, 'function');
  assert.equal(typeof sandbox.blobFromPngDataUrl, 'function');
  assert.equal(typeof sandbox.registerServiceWorker, 'function');
});

test('charge page saves PNG through share or blob URL, not a data URL click', () => {
  const page = read('script.js');

  assert.match(page, /blobFromPngDataUrl/);
  assert.match(page, /savePngFile/);
  assert.doesNotMatch(page, /link\.href = exportCanvas\.toDataURL/);
});
