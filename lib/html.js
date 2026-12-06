const { getPixKeyTypeLabel } = require('../script');

const SITE_URL = 'https://pix-qr.apps.gestaobem.com';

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

function documentShell({ title, description, body }) {
  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <meta name="theme-color" content="#020617">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="Pix QR">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <link rel="icon" href="/favicon.svg" type="image/svg+xml">
  <link rel="alternate icon" href="/favicon.svg">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="manifest" href="/manifest.webmanifest">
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
  <meta property="og:image:alt" content="Card escuro: Gerador de QR Code Pix que não atrapalha.">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(title)}">
  <meta name="twitter:description" content="${escapeHtml(description)}">
  <meta name="twitter:image" content="${SITE_URL}/og.png">
  <script src="https://cdn.tailwindcss.com"></script>
  <script src="https://cdn.jsdelivr.net/npm/qrcode/build/qrcode.min.js"></script>
</head>
<body class="min-h-screen bg-slate-950 bg-[radial-gradient(circle_at_top,_rgba(56,189,248,0.22),_transparent_38%),linear-gradient(180deg,_#0f172a_0%,_#020617_100%)] p-4 text-slate-100 md:p-8">
  ${body}
</body>
</html>`;
}

function errorBanner(error) {
  if (!error) {
    return '';
  }

  return `<p class="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">${escapeHtml(error)}</p>`;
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
  <div class="mx-auto flex min-h-[calc(100vh-2rem)] max-w-5xl items-center justify-center">
    <div class="grid w-full gap-6 rounded-[32px] border border-white/10 bg-white/95 p-4 shadow-2xl shadow-cyan-950/30 backdrop-blur md:grid-cols-[1.1fr_0.9fr] md:p-6">
      <section class="rounded-[28px] bg-slate-950 p-8 text-white">
        <span class="mb-4 inline-flex rounded-full border border-cyan-400/30 bg-cyan-400/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200">Multi-tenant</span>
        <h1 class="text-4xl font-black tracking-tight">Guarde as chaves Pix da casa.</h1>
        <p class="mt-4 max-w-md text-sm leading-6 text-slate-300">Cada casa tem um link. As chaves ficam pre-salvas. Na hora de cobrar, escolhe a chave, põe o valor e gera o QR.</p>
      </section>
      <section class="rounded-[28px] bg-white p-8 text-slate-900">
        <h2 class="text-3xl font-black tracking-tight text-slate-900">Nova casa Pix</h2>
        <p class="mt-2 text-sm leading-6 text-slate-500">Um nome. Um link. Chaves salvas para não digitar de novo.</p>
        <form action="/tenants" method="post" class="mt-8 space-y-5">
          <div>
            <label for="name" class="mb-2 block text-sm font-semibold text-slate-700">Nome da casa</label>
            <input type="text" id="name" name="name" required placeholder="Loja da Edna" class="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200">
          </div>
          ${errorBanner(error)}
          <button type="submit" class="w-full rounded-2xl bg-cyan-500 px-4 py-4 text-sm font-bold uppercase tracking-[0.18em] text-slate-950 transition hover:bg-cyan-400">Criar casa Pix</button>
        </form>
      </section>
    </div>
  </div>`;

  return documentShell({
    title: 'Pix QR',
    description: 'Guarde chaves Pix por casa e gere QR com copia e cola.',
    body,
  });
}

function renderSavedKeys(tenant, keys) {
  if (keys.length === 0) {
    return `<p class="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-slate-300">Nenhuma chave salva ainda. Guarde a primeira abaixo.</p>`;
  }

  return keys.map((key) => `
    <div class="flex items-start justify-between gap-3 rounded-2xl border border-white/10 bg-white/5 p-4">
      <div>
        <strong class="block text-white">${escapeHtml(key.label)}</strong>
        <span class="mt-1 block text-xs uppercase tracking-[0.18em] text-cyan-200">${escapeHtml(getPixKeyTypeLabel(key.keyType))}</span>
        <span class="mt-2 block break-all text-sm text-slate-300">${escapeHtml(key.pixKey)}</span>
      </div>
      <form action="/t/${escapeHtml(tenant.slug)}/keys/${key.id}/delete" method="post">
        <button type="submit" class="rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold uppercase tracking-[0.14em] text-slate-300 transition hover:bg-white/10">Apagar</button>
      </form>
    </div>
  `).join('');
}

function renderTenant({ tenant, keys, error } = {}) {
  const selectedId = keys[0] ? String(keys[0].id) : '';
  const options = [
    ...keys.map((key) => (
      `<option value="${key.id}"${String(key.id) === selectedId ? ' selected' : ''}>${escapeHtml(key.label)} (${escapeHtml(getPixKeyTypeLabel(key.keyType))})</option>`
    )),
    '<option value="">Outra chave nesta cobranca</option>',
  ].join('');

  const body = `
  <div class="mx-auto flex min-h-[calc(100vh-2rem)] max-w-5xl items-center justify-center">
    <div class="grid w-full gap-6 rounded-[32px] border border-white/10 bg-white/95 p-4 shadow-2xl shadow-cyan-950/30 backdrop-blur md:grid-cols-[1.05fr_0.95fr] md:p-6">
      <section class="rounded-[28px] bg-slate-950 p-8 text-white">
        <a href="/" class="mb-4 inline-flex text-xs font-semibold uppercase tracking-[0.22em] text-cyan-200">Pix QR</a>
        <h1 class="text-4xl font-black tracking-tight">${escapeHtml(tenant.name)}</h1>
        <p class="mt-2 text-sm text-slate-400">/${escapeHtml(tenant.slug)}</p>
        <div class="mt-8 space-y-3">${renderSavedKeys(tenant, keys)}</div>
        <form action="/t/${escapeHtml(tenant.slug)}/keys" method="post" class="mt-8 space-y-4 rounded-[24px] border border-white/10 bg-white/5 p-5">
          <h2 class="text-lg font-black">Guardar chave</h2>
          <div>
            <label for="label" class="mb-2 block text-sm font-semibold text-slate-200">Apelido</label>
            <input type="text" id="label" name="label" required placeholder="Conta da loja" class="w-full rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-400">
          </div>
          <div>
            <label for="keyType" class="mb-2 block text-sm font-semibold text-slate-200">Tipo da chave</label>
            <select id="keyType" name="keyType" class="w-full rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-400">${keyTypeOptions('cpf')}</select>
          </div>
          <div>
            <label for="savePixKey" class="mb-2 block text-sm font-semibold text-slate-200">Chave para guardar</label>
            <input type="text" id="savePixKey" name="pixKey" required class="w-full rounded-2xl border border-white/10 bg-slate-950 px-4 py-3 text-white outline-none focus:border-cyan-400">
          </div>
          ${errorBanner(error)}
          <button type="submit" class="w-full rounded-2xl bg-cyan-500 px-4 py-3 text-sm font-bold uppercase tracking-[0.18em] text-slate-950 transition hover:bg-cyan-400">Guardar chave</button>
        </form>
      </section>
      <section class="rounded-[28px] bg-white p-8 text-slate-900">
        <h2 class="text-3xl font-black tracking-tight text-slate-900">Cobrar com Pix</h2>
        <p class="mt-2 text-sm leading-6 text-slate-500">Escolhe uma chave salva, informa o valor e gera o QR.</p>
        <script type="application/json" id="savedKeysJson">${escapeJson(keys)}</script>
        <form id="pixForm" class="mt-8 space-y-5">
          <div>
            <label for="savedKey" class="mb-2 block text-sm font-semibold text-slate-700">Chave salva</label>
            <select id="savedKey" class="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200">${options}</select>
          </div>
          <div>
            <label for="pixKeyType" class="mb-2 block text-sm font-semibold text-slate-700">Tipo da Chave</label>
            <select id="pixKeyType" class="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" required>${keyTypeOptions('cpf')}</select>
          </div>
          <div>
            <div class="mb-2 flex items-center justify-between gap-3">
              <label for="pixKey" class="block text-sm font-semibold text-slate-700">Chave Pix</label>
              <span id="pixKeyHelper" class="text-xs text-slate-400"></span>
            </div>
            <input type="text" id="pixKey" class="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200" required>
          </div>
          <div>
            <div class="mb-2 flex items-center justify-between gap-3">
              <label for="identifier" class="block text-sm font-semibold text-slate-700">Identificador</label>
              <span class="text-sm italic text-slate-400">Opcional</span>
            </div>
            <input type="text" id="identifier" placeholder="PGTOLOJA123" class="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200">
          </div>
          <div>
            <div class="mb-2 flex items-center justify-between gap-3">
              <label for="amount" class="block text-sm font-semibold text-slate-700">Valor (R$)</label>
              <span class="text-sm italic text-slate-400">Opcional</span>
            </div>
            <input type="number" id="amount" placeholder="0,00" step="0.01" min="0" class="w-full rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200">
          </div>
          <p id="formError" class="hidden rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700"></p>
          <button type="submit" class="w-full rounded-2xl bg-cyan-500 px-4 py-4 text-sm font-bold uppercase tracking-[0.18em] text-slate-950 transition hover:bg-cyan-400">Gerar QR Code</button>
        </form>
      </section>
    </div>
  </div>
  ${renderResultModal()}
  <script src="/script.js"></script>`;

  return documentShell({
    title: `${tenant.name} · Pix QR`,
    description: 'Gere QR Code Pix com as chaves pre-salvas desta casa.',
    body,
  });
}

function renderResultModal() {
  return `
  <div id="resultModal" class="fixed inset-0 z-50 hidden">
    <div id="modalOverlay" class="absolute inset-0 bg-slate-950/70 backdrop-blur-sm"></div>
    <div class="relative z-10 flex min-h-full items-center justify-center p-4">
      <div class="w-full max-w-lg rounded-[28px] bg-white p-6 shadow-2xl shadow-slate-950/40">
        <div class="flex items-start justify-between gap-4">
          <div>
            <p class="text-xs font-bold uppercase tracking-[0.2em] text-cyan-600">QR Code Pix</p>
            <h3 class="mt-2 text-2xl font-black text-slate-900">Pagamento pronto para copiar</h3>
          </div>
          <button id="closeModalBtn" type="button" class="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-200 text-xl text-slate-600 transition hover:bg-slate-100" aria-label="Fechar modal">×</button>
        </div>
        <div class="mt-6 rounded-[24px] bg-slate-100 p-6">
          <canvas id="qrCode" class="mx-auto"></canvas>
        </div>
        <div class="mt-6 space-y-3">
          <div>
            <label for="pixCopyPaste" class="mb-2 block text-sm font-semibold text-slate-700">Pix Copia e Cola</label>
            <div class="flex flex-col gap-2 sm:flex-row">
              <input type="text" id="pixCopyPaste" readonly class="flex-1 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700">
              <button id="copyBtn" type="button" class="inline-flex items-center justify-center rounded-2xl bg-emerald-500 px-5 py-3 text-sm font-bold text-white transition hover:bg-emerald-400">Copiar</button>
            </div>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div class="mb-2 flex items-center justify-between gap-3">
              <label for="pngComment" class="block text-sm font-semibold text-slate-700">Comentario no PNG</label>
              <span class="text-xs italic text-slate-400">Opcional</span>
            </div>
            <textarea id="pngComment" rows="2" maxlength="120" placeholder="Ex: Pagamento referente ao pedido #123" class="w-full resize-none rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200"></textarea>
          </div>
          <div class="rounded-2xl border border-slate-200 bg-slate-50 p-4">
            <div class="flex items-start justify-between gap-3">
              <div>
                <label for="gradientPreset" class="block text-sm font-semibold text-slate-700">Gradiente do PNG</label>
                <p class="mt-1 text-xs text-slate-500">Escolha um tema pronto ou defina as cores em hexadecimal.</p>
              </div>
              <div id="gradientPreview" class="h-12 w-20 shrink-0 rounded-xl border border-slate-200 shadow-inner" aria-hidden="true"></div>
            </div>
            <select id="gradientPreset" class="mt-3 w-full rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none transition focus:border-cyan-500 focus:ring-2 focus:ring-cyan-200">
              <option value="ocean">Oceano</option>
              <option value="emerald">Esmeralda</option>
              <option value="purple">Roxo</option>
              <option value="sunset">Por do sol</option>
              <option value="burgundy">Borgonha</option>
              <option value="custom">Personalizado</option>
            </select>
            <div id="customGradientFields" class="mt-3 hidden grid gap-3 sm:grid-cols-3">
              <div>
                <label for="gradientColor1" class="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Cor inicial</label>
                <input type="text" id="gradientColor1" value="#0f172a" class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none">
              </div>
              <div>
                <label for="gradientColor2" class="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Cor central</label>
                <input type="text" id="gradientColor2" value="#082f49" class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none">
              </div>
              <div>
                <label for="gradientColor3" class="mb-1 block text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">Cor final</label>
                <input type="text" id="gradientColor3" value="#020617" class="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-mono text-sm text-slate-900 outline-none">
              </div>
            </div>
            <p id="gradientError" class="mt-3 hidden rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"></p>
          </div>
          <button id="savePngBtn" type="button" class="inline-flex w-full items-center justify-center rounded-2xl bg-slate-900 px-5 py-3 text-sm font-bold text-white transition hover:bg-slate-800">Salvar em PNG</button>
          <p id="amountDisplay" class="hidden rounded-2xl bg-cyan-50 px-4 py-3 text-center text-base font-bold text-cyan-900"></p>
        </div>
      </div>
    </div>
  </div>`;
}

function renderNotFound(message = 'Casa nao encontrada.') {
  const body = `
  <div class="mx-auto flex min-h-[calc(100vh-2rem)] max-w-xl items-center justify-center">
    <section class="w-full rounded-[28px] bg-white p-8 text-slate-900">
      <h1 class="text-3xl font-black">${escapeHtml(message)}</h1>
      <p class="mt-3 text-sm text-slate-500">Esse link nao aponta para nenhuma casa Pix.</p>
      <a href="/" class="mt-8 inline-flex rounded-2xl bg-cyan-500 px-4 py-3 text-sm font-bold uppercase tracking-[0.18em] text-slate-950">Criar casa Pix</a>
    </section>
  </div>`;

  return documentShell({
    title: 'Casa nao encontrada · Pix QR',
    description: 'Esse link nao aponta para nenhuma casa Pix.',
    body,
  });
}

module.exports = {
  SITE_URL,
  escapeHtml,
  renderHome,
  renderTenant,
  renderNotFound,
};
