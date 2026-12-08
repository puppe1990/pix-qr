const { getPixKeyTypeLabel } = require('./pix-key');

const SITE_URL = 'https://pix-qr.apps.gestaobem.com';
const THEME_COLOR = '#161513';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJson(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

function qrStamp() {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32" aria-hidden="true">
    <rect width="32" height="32" fill="#fff"/>
    <rect x="2" y="2" width="8" height="8" fill="#0b5f54"/>
    <rect x="4" y="4" width="4" height="4" fill="#fff"/>
    <rect x="22" y="2" width="8" height="8" fill="#0b5f54"/>
    <rect x="24" y="4" width="4" height="4" fill="#fff"/>
    <rect x="2" y="22" width="8" height="8" fill="#0b5f54"/>
    <rect x="4" y="24" width="4" height="4" fill="#fff"/>
    <rect x="13" y="2" width="3" height="3" fill="#1f1b16"/>
    <rect x="13" y="8" width="3" height="3" fill="#1f1b16"/>
    <rect x="8" y="13" width="3" height="3" fill="#1f1b16"/>
    <rect x="13" y="13" width="3" height="3" fill="#0b5f54"/>
    <rect x="18" y="13" width="3" height="3" fill="#1f1b16"/>
    <rect x="24" y="13" width="3" height="3" fill="#1f1b16"/>
    <rect x="13" y="18" width="3" height="3" fill="#1f1b16"/>
    <rect x="18" y="18" width="3" height="3" fill="#1f1b16"/>
    <rect x="24" y="18" width="3" height="3" fill="#0b5f54"/>
    <rect x="13" y="24" width="3" height="3" fill="#1f1b16"/>
    <rect x="18" y="24" width="3" height="3" fill="#1f1b16"/>
    <rect x="24" y="24" width="3" height="3" fill="#1f1b16"/>
  </svg>`;
}

const CHARGE_PAGE_SCRIPTS = [
  '/lib/pix-key.js',
  '/lib/pix-payload.js',
  '/lib/export-gradient.js',
  '/lib/receipt-export.js',
  '/lib/save-png.js',
  '/lib/pwa.js',
  '/script.js',
];

function chargePageScriptTags() {
  return CHARGE_PAGE_SCRIPTS.map((src) => `<script src="${src}"></script>`).join('\n  ');
}

function documentShell({ title, description, body, extraHead = '' }) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="theme-color" content="${THEME_COLOR}">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="Pix QR">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="alternate icon" href="/favicon.svg">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/manifest.webmanifest">
  <link rel="preload" href="/fonts/ibm-plex-sans-400.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="preload" href="/fonts/instrument-serif-400.woff2" as="font" type="font/woff2" crossorigin>
  <link rel="stylesheet" href="/assets/app.css">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="pt_BR">
  <meta property="og:site_name" content="Pix QR">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <meta property="og:url" content="${SITE_URL}/">
  <meta property="og:image" content="${SITE_URL}/og.png">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="Recibo: Gerador de QR Code Pix que não atrapalha.">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${SITE_URL}/og.png">
  ${extraHead}
</head>
<body>
  ${body}
</body>
</html>`;
}

function errorBanner(error) {
  if (!error) {
    return '';
  }

  return `<p class="banner banner-error" role="alert">${escapeHtml(error)}</p>`;
}

function keyTypeOptions(selected) {
  return [
    ['cpf', 'CPF'],
    ['cnpj', 'CNPJ'],
    ['email', 'Email'],
    ['phone', 'Telefone'],
    ['random', 'Aleatoria'],
  ].map(([value, label]) => (
    `<option value="${value}"${value === selected ? ' selected' : ''}>${label}</option>`
  )).join('');
}

function renderHome({ error } = {}) {
  const body = `
  <div class="stage">
    <article class="sheet">
      <span class="stripe" aria-hidden="true"></span>
      <div class="sheet-body">
        <div class="sheet-grid">
          <section class="intro">
            <p class="kicker"><span class="mark" aria-hidden="true"></span>Pix QR</p>
            <h1>Guarde as chaves<br>e cobre com QR</h1>
            <p class="lede">Cria a conta, salva as chaves Pix e na hora de cobrar escolhe a chave, põe o valor e gera o QR.</p>
            <div class="stamp">${qrStamp()}</div>
          </section>
          <div class="auth">
            <form class="form" action="/cadastro" method="post">
              <div>
                <h2>Criar conta</h2>
                <p class="hint">Email e senha de pelo menos 8 caracteres</p>
              </div>
              <div class="field">
                <label for="signupEmail">Email</label>
                <input type="email" id="signupEmail" name="email" required autocomplete="email">
              </div>
              <div class="field">
                <label for="signupPassword">Senha</label>
                <input type="password" id="signupPassword" name="password" required minlength="8" autocomplete="new-password">
              </div>
              ${errorBanner(error)}
              <button class="btn btn-primary" type="submit">Criar conta</button>
            </form>
            <div class="tear" aria-hidden="true"></div>
            <form class="form" action="/entrar" method="post">
              <div>
                <h2>Entrar</h2>
                <p class="hint">Já tem conta? Entra e segue cobrando</p>
              </div>
              <div class="field">
                <label for="signinEmail">Email</label>
                <input type="email" id="signinEmail" name="email" required autocomplete="email">
              </div>
              <div class="field">
                <label for="signinPassword">Senha</label>
                <input type="password" id="signinPassword" name="password" required minlength="8" autocomplete="current-password">
              </div>
              ${errorBanner(error)}
              <button class="btn btn-primary" type="submit">Entrar</button>
            </form>
          </div>
        </div>
      </div>
    </article>
  </div>`;

  return documentShell({
    title: 'Pix QR',
    description: 'Entre, guarde suas chaves Pix e gere QR com copia e cola.',
    body,
  });
}

function renderSavedKeys(keys) {
  if (keys.length === 0) {
    return `<p class="empty">Nenhuma chave salva ainda. Guarde a primeira abaixo.</p>`;
  }

  return `<div class="keys-list">${keys.map((key) => `
    <div class="key-row">
      <div>
        <strong>${escapeHtml(key.label)}</strong>
        <span class="key-type">${escapeHtml(getPixKeyTypeLabel(key.keyType))}</span>
        <span class="key-value">${escapeHtml(key.pixKey)}</span>
      </div>
      <form action="/keys/${key.id}/delete" method="post">
        <button class="btn btn-ghost" type="submit">Apagar</button>
      </form>
    </div>
  `).join('')}</div>`;
}

function renderDashboard({ user, keys, error } = {}) {
  const selectedId = keys[0] ? String(keys[0].id) : '';
  const usingSavedKey = Boolean(selectedId);
  const options = [
    ...keys.map((key) => (
      `<option value="${key.id}"${String(key.id) === selectedId ? ' selected' : ''}>${escapeHtml(key.label)} (${escapeHtml(getPixKeyTypeLabel(key.keyType))})</option>`
    )),
    '<option value="">Outra chave nesta cobranca</option>',
  ].join('');

  const body = `
  <div class="stage">
    <article class="sheet">
      <span class="stripe" aria-hidden="true"></span>
      <div class="sheet-body">
        <header class="topbar">
          <p class="kicker"><span class="mark" aria-hidden="true"></span>Pix QR</p>
          <div class="who-row">
            <span class="who">${escapeHtml(user.email)}</span>
            <form action="/sair" method="post">
              <button class="btn btn-ghost" type="submit">Sair</button>
            </form>
          </div>
        </header>
        <div class="sheet-grid">
          <section class="keys">
            <h2>Chaves</h2>
            ${renderSavedKeys(keys)}
            <form class="form panel" action="/keys" method="post">
              <h2>Guardar chave</h2>
              <div class="field">
                <label for="label">Apelido</label>
                <input type="text" id="label" name="label" required placeholder="Conta da loja">
              </div>
              <div class="field">
                <label for="keyType">Tipo da chave</label>
                <select id="keyType" name="keyType">${keyTypeOptions('cpf')}</select>
              </div>
              <div class="field">
                <label for="savePixKey">Chave para guardar</label>
                <input type="text" id="savePixKey" name="pixKey" required>
              </div>
              ${errorBanner(error)}
              <button class="btn btn-primary" type="submit">Guardar chave</button>
            </form>
          </section>
          <section class="charge">
            <h2>Cobrar com Pix</h2>
            <p class="lede">Escolhe uma chave salva, informa o valor e gera o QR.</p>
            <script type="application/json" id="savedKeysJson">${escapeJson(keys)}</script>
            <form id="pixForm" class="form" novalidate>
              <div class="field">
                <label for="savedKey">Chave salva</label>
                <select id="savedKey">${options}</select>
              </div>
              <div class="field${usingSavedKey ? ' hidden' : ''}" id="pixKeyTypeField">
                <label for="pixKeyType">Tipo da chave</label>
                <select id="pixKeyType">${keyTypeOptions('cpf')}</select>
              </div>
              <div class="field${usingSavedKey ? ' hidden' : ''}" id="pixKeyField">
                <div class="field-head">
                  <label for="pixKey">Chave Pix</label>
                  <span id="pixKeyHelper" class="helper"></span>
                </div>
                <input type="text" id="pixKey">
              </div>
              <div class="field">
                <div class="field-head">
                  <label for="identifier">Identificador</label>
                  <span class="optional">Opcional</span>
                </div>
                <input type="text" id="identifier" placeholder="PGTOLOJA123">
              </div>
              <div class="field">
                <div class="field-head">
                  <label for="amount">Valor (R$)</label>
                  <span class="optional">Opcional</span>
                </div>
                <input type="number" id="amount" placeholder="0,00" step="0.01" min="0">
              </div>
              <p id="formError" class="banner banner-error hidden"></p>
              <button class="btn btn-primary" type="submit">Gerar QR Code</button>
            </form>
          </section>
        </div>
      </div>
    </article>
  </div>
  ${renderResultModal()}
  ${chargePageScriptTags()}`;

  return documentShell({
    title: `${user.email} · Pix QR`,
    description: 'Gere QR Code Pix com as chaves pre-salvas da sua conta.',
    extraHead: '<script src="https://cdn.jsdelivr.net/npm/qrcode/build/qrcode.min.js"></script>',
    body,
  });
}

function renderResultModal() {
  return `
  <div id="resultModal" class="modal hidden">
    <div id="modalOverlay" class="modal-overlay"></div>
    <div class="modal-frame">
      <div class="ticket">
        <span class="stripe" aria-hidden="true"></span>
        <div class="ticket-head">
          <div>
            <p>QR Code Pix</p>
            <h3>Pagamento pronto para copiar</h3>
          </div>
          <button id="closeModalBtn" class="btn btn-ghost" type="button" aria-label="Fechar modal">×</button>
        </div>
        <div class="qr-well">
          <canvas id="qrCode"></canvas>
        </div>
        <div class="tear" aria-hidden="true"></div>
        <div class="ticket-body">
          <div class="field">
            <label for="pixCopyPaste">Pix Copia e Cola</label>
            <div class="copy-row">
              <input type="text" id="pixCopyPaste" readonly>
              <button id="copyBtn" class="btn btn-copy" type="button">Copiar</button>
            </div>
          </div>
          <div class="panel">
            <div class="field-head">
              <label for="pngComment">Comentário no PNG</label>
              <span class="optional">Opcional</span>
            </div>
            <textarea id="pngComment" rows="2" maxlength="120" placeholder="Ex: Pagamento referente ao pedido #123"></textarea>
          </div>
          <div class="panel">
            <div class="field-head">
              <div>
                <label for="gradientPreset">Fundo do PNG</label>
                <p class="hint">O recibo fica no papel. O fundo é o balcão</p>
              </div>
              <div id="gradientPreview" class="preview-swatch" aria-hidden="true"></div>
            </div>
            <select id="gradientPreset">
              <option value="balcao" selected>Balcão</option>
              <option value="ocean">Oceano</option>
              <option value="emerald">Esmeralda</option>
              <option value="purple">Roxo</option>
              <option value="sunset">Por do sol</option>
              <option value="burgundy">Borgonha</option>
              <option value="custom">Personalizado</option>
            </select>
            <div id="customGradientFields" class="fields-3 hidden">
              <div class="field">
                <label for="gradientColor1">Cor inicial</label>
                <input type="text" id="gradientColor1" value="#161513">
              </div>
              <div class="field">
                <label for="gradientColor2">Cor central</label>
                <input type="text" id="gradientColor2" value="#1c1a18">
              </div>
              <div class="field">
                <label for="gradientColor3">Cor final</label>
                <input type="text" id="gradientColor3" value="#12110f">
              </div>
            </div>
            <p id="gradientError" class="banner banner-error hidden"></p>
          </div>
          <button id="savePngBtn" class="btn btn-primary" type="button">Salvar em PNG</button>
          <p id="amountDisplay" class="amount-tag hidden"></p>
        </div>
      </div>
    </div>
  </div>`;
}

module.exports = {
  SITE_URL,
  THEME_COLOR,
  CHARGE_PAGE_SCRIPTS,
  escapeHtml,
  renderHome,
  renderDashboard,
};
