// Pix payload generator following EMV QR Code specification for Brazil
class PixPayload {
  constructor(pixKey, merchantName, merchantCity, amount, identifier) {
    this.pixKey = pixKey;
    this.merchantName = merchantName;
    this.merchantCity = merchantCity;
    this.amount = amount;
    this.identifier = identifier;
  }

  formatField(id, value) {
    const len = value.length.toString().padStart(2, '0');
    return `${id}${len}${value}`;
  }

  generate() {
    const payload = [
      this.formatField('00', '01'),
      this.formatField(
        '26',
        this.formatField('00', 'BR.GOV.BCB.PIX') +
          this.formatField('01', this.pixKey)
      ),
      this.formatField('52', '0000'),
      this.formatField('53', '986'),
      this.amount && this.amount > 0
        ? this.formatField('54', this.amount.toFixed(2))
        : null,
      this.formatField('58', 'BR'),
      this.formatField('59', sanitizeMerchantName(this.merchantName)),
      this.formatField('60', sanitizeMerchantCity(this.merchantCity)),
      this.formatField('62', this.formatField('05', this.identifier)),
    ].filter(Boolean);

    const payloadPartial = payload.join('');
    const payloadFull = payloadPartial + '6304';

    return payloadFull + this.crc16(payloadFull);
  }

  crc16(str) {
    let crc = 0xffff;

    for (let i = 0; i < str.length; i += 1) {
      crc ^= str.charCodeAt(i) << 8;

      for (let j = 0; j < 8; j += 1) {
        crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
      }
    }

    return (crc & 0xffff).toString(16).toUpperCase().padStart(4, '0');
  }
}

const PIX_KEY_CONFIG = {
  cpf: {
    label: 'CPF',
    placeholder: 'Informe o CPF',
    helper: '',
  },
  cnpj: {
    label: 'CNPJ',
    placeholder: 'Informe o CNPJ',
    helper: '',
  },
  email: {
    label: 'E-mail',
    placeholder: 'Informe o email',
    helper: '',
  },
  phone: {
    label: 'Telefone',
    placeholder: 'Informe o telefone com +55',
    helper: '',
  },
  random: {
    label: 'Aleatoria',
    placeholder: 'Informe a chave aleatoria',
    helper: '',
  },
};

const PIX_DEFAULTS = {
  merchantName: 'N',
  merchantCity: 'C',
  identifier: '***',
};

function stripAccents(value) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function sanitizeMerchantName(value) {
  return stripAccents(value.trim())
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .substring(0, 25);
}

function sanitizeMerchantCity(value) {
  return stripAccents(value.trim())
    .toUpperCase()
    .replace(/[^A-Z0-9 ]/g, '')
    .substring(0, 15);
}

function normalizePixKey(type, value) {
  const trimmed = String(value || '').trim();

  if (type === 'cpf' || type === 'cnpj') {
    return trimmed.replace(/\D/g, '');
  }

  if (type === 'phone') {
    const keepPlus = trimmed.startsWith('+') ? '+' : '';
    return keepPlus + trimmed.replace(/[^\d]/g, '');
  }

  return trimmed;
}

function validatePixKey(type, normalizedKey) {
  if (type === 'cpf') {
    return /^\d{11}$/.test(normalizedKey) ? null : 'CPF invalido. Informe 11 digitos.';
  }

  if (type === 'cnpj') {
    return /^\d{14}$/.test(normalizedKey) ? null : 'CNPJ invalido. Informe 14 digitos.';
  }

  if (type === 'email') {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedKey) ? null : 'E-mail invalido.';
  }

  if (type === 'phone') {
    return /^\+55\d{10,11}$/.test(normalizedKey)
      ? null
      : 'Telefone invalido. Use o formato com +55.';
  }

  if (type === 'random') {
    return normalizedKey ? null : 'Chave aleatoria invalida.';
  }

  return 'Tipo de chave invalido.';
}

function validatePixForm(input) {
  const normalizedKey = normalizePixKey(input.pixKeyType, input.pixKey);
  const keyError = validatePixKey(input.pixKeyType, normalizedKey);
  const amount = Number(input.amount) || 0;
  const identifier = String(input.identifier || '').trim();

  if (keyError) {
    return { ok: false, error: keyError, field: 'pixKey' };
  }

  if (amount < 0) {
    return { ok: false, error: 'Valor invalido.', field: 'amount' };
  }

  return {
    ok: true,
    normalizedKey,
    merchantName: PIX_DEFAULTS.merchantName,
    merchantCity: PIX_DEFAULTS.merchantCity,
    amount,
    identifier: identifier || PIX_DEFAULTS.identifier,
  };
}

function buildPixPayload(input) {
  const validation = validatePixForm(input);

  if (!validation.ok) {
    throw new Error(validation.error);
  }

  const pix = new PixPayload(
    validation.normalizedKey,
    validation.merchantName,
    validation.merchantCity,
    validation.amount,
    validation.identifier
  );

  return pix.generate();
}

function getPixKeyConfig(type) {
  return PIX_KEY_CONFIG[type] || PIX_KEY_CONFIG.cpf;
}

function applySavedKey(form, saved) {
  if (!saved) {
    return form;
  }

  form.pixKeyType = saved.keyType;
  form.pixKey = saved.pixKey;
  return form;
}

function buildQrCodeFilename(identifier) {
  const base = String(identifier || PIX_DEFAULTS.identifier)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return `pix-qrcode-${base || 'sem-identificador'}.png`;
}

function formatReceiptKeyLine(input = {}) {
  const typeLabel = String(input.keyTypeLabel || RECEIPT_COPY.keyLabel).trim();
  const display = String(input.keyDisplay || '').trim();

  if (typeLabel && display) {
    return `${typeLabel} · ${display}`;
  }

  return display || typeLabel;
}

function wrapPixKeyForExport(value, lineLength = 28) {
  const normalized = String(value || '').trim();

  if (!normalized) {
    return [];
  }

  const lines = [];

  for (let index = 0; index < normalized.length; index += lineLength) {
    lines.push(normalized.slice(index, index + lineLength));
  }

  return lines;
}

function getPixKeyDisplayValue(input) {
  return normalizePixKey(input.pixKeyType, input.pixKey);
}

function getPixKeyTypeLabel(type) {
  return getPixKeyConfig(type).label;
}

function formatAmountForExport(amount) {
  if (!(amount > 0)) {
    return '';
  }

  const formatted = amount.toFixed(2).replace('.', ',');
  return `R$ ${formatted}`;
}

const GRADIENT_DEFAULT_PRESET_ID = 'balcao';

const GRADIENT_PRESETS = [
  {
    id: 'balcao',
    label: 'Balcão',
    stops: [
      { position: 0, color: '#161513' },
      { position: 0.55, color: '#1c1a18' },
      { position: 1, color: '#12110f' },
    ],
  },
  {
    id: 'ocean',
    label: 'Oceano',
    stops: [
      { position: 0, color: '#0f172a' },
      { position: 0.55, color: '#082f49' },
      { position: 1, color: '#020617' },
    ],
  },
  {
    id: 'emerald',
    label: 'Esmeralda',
    stops: [
      { position: 0, color: '#064e3b' },
      { position: 0.55, color: '#047857' },
      { position: 1, color: '#022c22' },
    ],
  },
  {
    id: 'purple',
    label: 'Roxo',
    stops: [
      { position: 0, color: '#3b0764' },
      { position: 0.55, color: '#6b21a8' },
      { position: 1, color: '#1e1b4b' },
    ],
  },
  {
    id: 'sunset',
    label: 'Por do sol',
    stops: [
      { position: 0, color: '#7c2d12' },
      { position: 0.55, color: '#ea580c' },
      { position: 1, color: '#431407' },
    ],
  },
  {
    id: 'burgundy',
    label: 'Borgonha',
    stops: [
      { position: 0, color: '#b85c6e' },
      { position: 0.55, color: '#8b2e3b' },
      { position: 1, color: '#4a1520' },
    ],
  },
  {
    id: 'custom',
    label: 'Personalizado',
    stops: null,
  },
];

const GRADIENT_CUSTOM_DEFAULTS = {
  color1: '#161513',
  color2: '#1c1a18',
  color3: '#12110f',
};

function normalizeHexColor(value) {
  const trimmed = String(value || '').trim().replace(/^#/, '');

  if (/^[0-9a-fA-F]{3}$/.test(trimmed)) {
    return `#${trimmed.split('').map((char) => char + char).join('').toLowerCase()}`;
  }

  if (/^[0-9a-fA-F]{6}$/.test(trimmed)) {
    return `#${trimmed.toLowerCase()}`;
  }

  return null;
}

function getGradientPreset(presetId) {
  return GRADIENT_PRESETS.find((preset) => preset.id === presetId)
    || GRADIENT_PRESETS.find((preset) => preset.id === GRADIENT_DEFAULT_PRESET_ID);
}

function isCustomGradientPreset(presetId) {
  return presetId === 'custom';
}

function resolveExportGradient(input) {
  const presetId = String(input?.presetId || GRADIENT_DEFAULT_PRESET_ID).trim();
  const preset = getGradientPreset(presetId);

  if (!isCustomGradientPreset(preset.id)) {
    return {
      ok: true,
      presetId: preset.id,
      stops: preset.stops.map((stop) => ({ ...stop })),
    };
  }

  const color1 = normalizeHexColor(input?.color1 ?? GRADIENT_CUSTOM_DEFAULTS.color1);
  const color2 = normalizeHexColor(input?.color2 ?? GRADIENT_CUSTOM_DEFAULTS.color2);
  const color3 = normalizeHexColor(input?.color3 ?? GRADIENT_CUSTOM_DEFAULTS.color3);

  if (!color1) {
    return { ok: false, error: 'Cor inicial invalida. Use hexadecimal (#RRGGBB).', field: 'gradientColor1' };
  }

  if (!color2) {
    return { ok: false, error: 'Cor central invalida. Use hexadecimal (#RRGGBB).', field: 'gradientColor2' };
  }

  if (!color3) {
    return { ok: false, error: 'Cor final invalida. Use hexadecimal (#RRGGBB).', field: 'gradientColor3' };
  }

  return {
    ok: true,
    presetId: 'custom',
    stops: [
      { position: 0, color: color1 },
      { position: 0.55, color: color2 },
      { position: 1, color: color3 },
    ],
  };
}

function getExportGradientStops(input) {
  const resolved = resolveExportGradient(input);

  if (!resolved.ok) {
    throw new Error(resolved.error);
  }

  return resolved.stops;
}

function applyExportGradient(context, width, height, stops) {
  const gradient = context.createLinearGradient(0, 0, width, height);

  stops.forEach((stop) => {
    gradient.addColorStop(stop.position, stop.color);
  });

  context.fillStyle = gradient;
  context.fillRect(0, 0, width, height);
}

const RECEIPT_COLORS = {
  sheet: '#fdfbf7',
  ink: '#1f1b16',
  accent: '#0b5f54',
  muted: '#7b7266',
  secondary: '#5e554a',
  well: '#ffffff',
  line: 'rgba(31, 27, 22, 0.10)',
  tear: 'rgba(31, 27, 22, 0.22)',
};

const RECEIPT_FONTS = {
  kicker: '500 13px "IBM Plex Sans", sans-serif',
  title: '400 36px "Instrument Serif", Georgia, serif',
  lead: '400 16px "IBM Plex Sans", sans-serif',
  amount: '400 32px "Instrument Serif", Georgia, serif',
  label: '500 12px "IBM Plex Sans", sans-serif',
  mono: '400 16px "IBM Plex Mono", ui-monospace, monospace',
  footer: '400 13px "IBM Plex Mono", ui-monospace, monospace',
};

const RECEIPT_COPY = {
  kicker: 'QR Code Pix',
  title: 'Pagamento pronto',
  lead: 'Aponte a câmera ou copie a chave',
  keyLabel: 'Chave Pix',
  commentLabel: 'Comentário',
  footer: 'Gera. Copia. Cobra.',
};

const EXPORT_LAYOUT = {
  canvasWidth: 720,
  roomPad: 40,
  ticketRadius: 16,
  stripeHeight: 4,
  padX: 40,
  padTop: 32,
  kickerBlock: 20,
  gapAfterKicker: 8,
  titleBlock: 40,
  gapAfterTitle: 8,
  leadBlock: 22,
  gapBeforeQr: 24,
  qrSize: 280,
  qrPadding: 16,
  qrWellRadius: 12,
  gapAfterQr: 24,
  tearGap: 12,
  gapAfterTear: 20,
  amountBlock: 36,
  gapAfterAmount: 16,
  amountBlockHeight: 52,
  labelBlock: 16,
  titleToLinesSpacing: 24,
  textLineHeight: 28,
  commentSectionSpacing: 24,
  footerBlock: 16,
  padBottom: 32,
};

function getExportCommentBlockHeight(commentLineCount) {
  if (!commentLineCount || commentLineCount < 1) {
    return 0;
  }

  return EXPORT_LAYOUT.commentSectionSpacing
    + EXPORT_LAYOUT.labelBlock
    + EXPORT_LAYOUT.titleToLinesSpacing
    + (commentLineCount * EXPORT_LAYOUT.textLineHeight);
}

function normalizePngComment(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function wrapPngCommentForExport(value, lineLength = 32) {
  return wrapPixKeyForExport(normalizePngComment(value), lineLength);
}

function buildPixReceiptExportPlan(input = {}) {
  const amountText = String(input.amountText || '');
  const commentLines = Array.isArray(input.commentLines)
    ? input.commentLines
    : wrapPngCommentForExport(input.comment);
  const wrappedKey = wrapPixKeyForExport(formatReceiptKeyLine(input), 32);
  const keyLines = Array.isArray(input.keyLines) && input.keyLines.length
    ? input.keyLines
    : (wrappedKey.length ? wrappedKey : ['—']);

  const width = EXPORT_LAYOUT.canvasWidth;
  const roomPad = EXPORT_LAYOUT.roomPad;
  const ticketX = roomPad;
  const ticketY = roomPad;
  const ticketW = width - (roomPad * 2);
  const textX = ticketX + EXPORT_LAYOUT.padX;

  let y = ticketY + EXPORT_LAYOUT.stripeHeight + EXPORT_LAYOUT.padTop;
  const kickerY = y + 13;
  y += EXPORT_LAYOUT.kickerBlock + EXPORT_LAYOUT.gapAfterKicker;
  const titleY = y + 32;
  y += EXPORT_LAYOUT.titleBlock + EXPORT_LAYOUT.gapAfterTitle;
  const leadY = y + 16;
  y += EXPORT_LAYOUT.leadBlock + EXPORT_LAYOUT.gapBeforeQr;

  const qrWellSize = EXPORT_LAYOUT.qrSize + (EXPORT_LAYOUT.qrPadding * 2);
  const qrWellX = ticketX + Math.round((ticketW - qrWellSize) / 2);
  const qrWellY = y;
  const qrX = qrWellX + EXPORT_LAYOUT.qrPadding;
  const qrY = qrWellY + EXPORT_LAYOUT.qrPadding;
  y += qrWellSize + EXPORT_LAYOUT.gapAfterQr;

  const tearY = y;
  y += EXPORT_LAYOUT.tearGap + EXPORT_LAYOUT.gapAfterTear;

  let amountY = 0;
  if (amountText) {
    amountY = y + 28;
    y += EXPORT_LAYOUT.amountBlock + EXPORT_LAYOUT.gapAfterAmount;
  }

  const keyLabelY = 0;
  const keyStartY = y + 16;
  y += keyLines.length * EXPORT_LAYOUT.textLineHeight;

  let commentLabelY = 0;
  let commentStartY = 0;
  if (commentLines.length) {
    y += EXPORT_LAYOUT.commentSectionSpacing;
    commentLabelY = y + 12;
    y += EXPORT_LAYOUT.labelBlock + EXPORT_LAYOUT.titleToLinesSpacing;
    commentStartY = y;
    y += commentLines.length * EXPORT_LAYOUT.textLineHeight;
  }

  y += 16;
  const footerY = y + 13;
  y += EXPORT_LAYOUT.footerBlock + EXPORT_LAYOUT.padBottom;

  const ticketH = y - ticketY;
  const height = ticketY + ticketH + roomPad;

  return {
    width,
    height,
    colors: { ...RECEIPT_COLORS },
    fonts: { ...RECEIPT_FONTS },
    copy: { ...RECEIPT_COPY },
    ticket: {
      x: ticketX,
      y: ticketY,
      width: ticketW,
      height: ticketH,
      radius: EXPORT_LAYOUT.ticketRadius,
      fill: RECEIPT_COLORS.sheet,
    },
    stripe: {
      x: ticketX,
      y: ticketY,
      width: ticketW,
      height: EXPORT_LAYOUT.stripeHeight,
      fill: RECEIPT_COLORS.accent,
    },
    tearY,
    qrWell: {
      x: qrWellX,
      y: qrWellY,
      size: qrWellSize,
      radius: EXPORT_LAYOUT.qrWellRadius,
      fill: RECEIPT_COLORS.well,
    },
    qr: { x: qrX, y: qrY, size: EXPORT_LAYOUT.qrSize },
    textX,
    kickerY,
    titleY,
    leadY,
    amountY,
    amountText,
    keyLabelY,
    keyStartY,
    keyLines,
    commentLabelY,
    commentStartY,
    commentLines,
    footerY,
  };
}

function getExportCardHeight(lineCount, commentLineCount = 0) {
  const keyLines = Array.from({ length: Math.max(lineCount, 1) }, (_, index) => `line-${index}`);
  const commentLines = Array.from({ length: commentLineCount }, (_, index) => `comment-${index}`);

  return buildPixReceiptExportPlan({ keyLines, commentLines }).height;
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();

  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, width, height, radius);
    return;
  }

  const r = Math.min(radius, width / 2, height / 2);
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function drawPixReceiptExport(ctx, plan, qrCanvas, stops) {
  applyExportGradient(ctx, plan.width, plan.height, stops);

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  ctx.fillStyle = plan.ticket.fill;
  drawRoundedRect(
    ctx,
    plan.ticket.x,
    plan.ticket.y,
    plan.ticket.width,
    plan.ticket.height,
    plan.ticket.radius
  );
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = plan.stripe.fill;
  ctx.fillRect(plan.stripe.x, plan.stripe.y, plan.stripe.width, plan.stripe.height);

  ctx.textAlign = 'left';
  ctx.fillStyle = plan.colors.accent;
  ctx.font = plan.fonts.kicker;
  ctx.fillText(plan.copy.kicker, plan.textX, plan.kickerY);

  ctx.fillStyle = plan.colors.ink;
  ctx.font = plan.fonts.title;
  ctx.fillText(plan.copy.title, plan.textX, plan.titleY);

  ctx.fillStyle = plan.colors.secondary;
  ctx.font = plan.fonts.lead;
  ctx.fillText(plan.copy.lead, plan.textX, plan.leadY);

  ctx.fillStyle = plan.qrWell.fill;
  drawRoundedRect(
    ctx,
    plan.qrWell.x,
    plan.qrWell.y,
    plan.qrWell.size,
    plan.qrWell.size,
    plan.qrWell.radius
  );
  ctx.fill();
  ctx.strokeStyle = plan.colors.line;
  ctx.lineWidth = 1;
  ctx.stroke();

  if (qrCanvas) {
    ctx.drawImage(qrCanvas, plan.qr.x, plan.qr.y, plan.qr.size, plan.qr.size);
  }

  ctx.strokeStyle = plan.colors.tear;
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(plan.ticket.x + 16, plan.tearY);
  ctx.lineTo(plan.ticket.x + plan.ticket.width - 16, plan.tearY);
  ctx.stroke();
  ctx.setLineDash([]);

  if (plan.amountText) {
    ctx.fillStyle = plan.colors.accent;
    ctx.font = plan.fonts.amount;
    ctx.fillText(plan.amountText, plan.textX, plan.amountY);
  }

  ctx.fillStyle = plan.colors.ink;
  ctx.font = plan.fonts.mono;
  plan.keyLines.forEach((line, index) => {
    ctx.fillText(line, plan.textX, plan.keyStartY + (index * EXPORT_LAYOUT.textLineHeight));
  });

  if (plan.commentLines.length) {
    ctx.fillStyle = plan.colors.accent;
    ctx.font = plan.fonts.label;
    ctx.fillText(plan.copy.commentLabel, plan.textX, plan.commentLabelY);
    ctx.fillStyle = plan.colors.secondary;
    ctx.font = plan.fonts.lead;
    plan.commentLines.forEach((line, index) => {
      ctx.fillText(line, plan.textX, plan.commentStartY + (index * EXPORT_LAYOUT.textLineHeight));
    });
  }

  ctx.fillStyle = plan.colors.muted;
  ctx.font = plan.fonts.footer;
  ctx.fillText(plan.copy.footer, plan.textX, plan.footerY);
}

const SERVICE_WORKER_URL = '/sw.js';

function registerServiceWorker(env) {
  const register = env && env.navigator && env.navigator.serviceWorker
    && env.navigator.serviceWorker.register;

  if (typeof register !== 'function') {
    return false;
  }

  register.call(env.navigator.serviceWorker, SERVICE_WORKER_URL);
  return true;
}

if (typeof document !== 'undefined') {
  const form = document.getElementById('pixForm');

  if (!form) {
    registerServiceWorker(window);
  } else {
  const pixKeyInput = document.getElementById('pixKey');
  const pixKeyTypeInput = document.getElementById('pixKeyType');
  const pixKeyHelper = document.getElementById('pixKeyHelper');
  const identifierInput = document.getElementById('identifier');
  const formError = document.getElementById('formError');
  const qrCanvas = document.getElementById('qrCode');
  const pixCopyPaste = document.getElementById('pixCopyPaste');
  const copyBtn = document.getElementById('copyBtn');
  const amountDisplay = document.getElementById('amountDisplay');
  const resultModal = document.getElementById('resultModal');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const modalOverlay = document.getElementById('modalOverlay');
  const savePngBtn = document.getElementById('savePngBtn');
  const gradientPresetInput = document.getElementById('gradientPreset');
  const customGradientFields = document.getElementById('customGradientFields');
  const gradientColor1Input = document.getElementById('gradientColor1');
  const gradientColor2Input = document.getElementById('gradientColor2');
  const gradientColor3Input = document.getElementById('gradientColor3');
  const gradientError = document.getElementById('gradientError');
  const gradientPreview = document.getElementById('gradientPreview');
  const pngCommentInput = document.getElementById('pngComment');
  let lastQrIdentifier = PIX_DEFAULTS.identifier;
  let lastPixKeyDisplayValue = '';
  let lastPixKeyTypeLabel = '';
  let lastAmountDisplayValue = '';

  function updatePixKeyPlaceholder() {
    const { placeholder, helper } = getPixKeyConfig(pixKeyTypeInput.value);
    pixKeyInput.placeholder = placeholder;
    pixKeyHelper.textContent = helper;
  }

  function clearFormError() {
    formError.textContent = '';
    formError.classList.add('hidden');
  }

  function showFormError(message) {
    formError.textContent = message;
    formError.classList.remove('hidden');
  }

  function showModal() {
    resultModal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  function hideModal() {
    resultModal.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
  }

  function readFormValues() {
    return {
      pixKeyType: pixKeyTypeInput.value,
      pixKey: pixKeyInput.value,
      identifier: identifierInput.value,
      amount: document.getElementById('amount').value,
    };
  }

  function readGradientFormValues() {
    return {
      presetId: gradientPresetInput.value,
      color1: gradientColor1Input.value,
      color2: gradientColor2Input.value,
      color3: gradientColor3Input.value,
    };
  }

  function clearGradientError() {
    gradientError.textContent = '';
    gradientError.classList.add('hidden');
  }

  function showGradientError(message) {
    gradientError.textContent = message;
    gradientError.classList.remove('hidden');
  }

  function updateCustomGradientVisibility() {
    const isCustom = isCustomGradientPreset(gradientPresetInput.value);
    customGradientFields.classList.toggle('hidden', !isCustom);
  }

  function updateGradientPreview() {
    const resolved = resolveExportGradient(readGradientFormValues());

    if (!resolved.ok) {
      gradientPreview.style.background = '#e2e8f0';
      return;
    }

    const [firstStop, middleStop, lastStop] = resolved.stops;
    gradientPreview.style.background = `linear-gradient(135deg, ${firstStop.color} 0%, ${middleStop.color} 55%, ${lastStop.color} 100%)`;
  }

  function syncCustomGradientInputsFromPreset() {
    if (isCustomGradientPreset(gradientPresetInput.value)) {
      return;
    }

    const preset = getGradientPreset(gradientPresetInput.value);
    const [firstStop, middleStop, lastStop] = preset.stops;

    gradientColor1Input.value = firstStop.color;
    gradientColor2Input.value = middleStop.color;
    gradientColor3Input.value = lastStop.color;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    clearFormError();

    const formValues = readFormValues();
    const validation = validatePixForm(formValues);

    if (!validation.ok) {
      showFormError(validation.error);
      hideModal();
      return;
    }

    const payload = buildPixPayload(formValues);

    await QRCode.toCanvas(qrCanvas, payload, {
      width: 240,
      margin: 2,
      color: {
        dark: '#1f1b16',
        light: '#ffffff',
      },
    });

    pixCopyPaste.value = payload;
    lastPixKeyDisplayValue = getPixKeyDisplayValue(formValues);
    lastPixKeyTypeLabel = getPixKeyTypeLabel(formValues.pixKeyType);
    lastAmountDisplayValue = formatAmountForExport(validation.amount);

    if (validation.amount > 0) {
      amountDisplay.textContent = formatAmountForExport(validation.amount);
      amountDisplay.classList.remove('hidden');
    } else {
      amountDisplay.textContent = '';
      amountDisplay.classList.add('hidden');
    }

    lastQrIdentifier = validation.identifier;
    showModal();
  }

  function handleCopy() {
    navigator.clipboard.writeText(pixCopyPaste.value).then(() => {
      const originalText = copyBtn.innerHTML;

      copyBtn.textContent = 'Copiado';
      copyBtn.classList.add('is-copied');

      window.setTimeout(() => {
        copyBtn.innerHTML = originalText;
        copyBtn.classList.remove('is-copied');
      }, 1800);
    });
  }

  function handleSavePng() {
    if (!pixCopyPaste.value || !qrCanvas.width || !qrCanvas.height) {
      return;
    }

    clearGradientError();

    const gradientResolution = resolveExportGradient(readGradientFormValues());

    if (!gradientResolution.ok) {
      showGradientError(gradientResolution.error);
      return;
    }

    const plan = buildPixReceiptExportPlan({
      keyTypeLabel: lastPixKeyTypeLabel,
      keyDisplay: lastPixKeyDisplayValue,
      amountText: lastAmountDisplayValue,
      comment: pngCommentInput.value,
    });
    const exportCanvas = document.createElement('canvas');
    const exportContext = exportCanvas.getContext('2d');

    exportCanvas.width = plan.width;
    exportCanvas.height = plan.height;
    drawPixReceiptExport(exportContext, plan, qrCanvas, gradientResolution.stops);

    const link = document.createElement('a');
    link.href = exportCanvas.toDataURL('image/png');
    link.download = buildQrCodeFilename(lastQrIdentifier);
    link.click();
  }

  function handleGradientPresetChange() {
    clearGradientError();
    syncCustomGradientInputsFromPreset();
    updateCustomGradientVisibility();
    updateGradientPreview();
  }

  pixKeyTypeInput.addEventListener('change', updatePixKeyPlaceholder);
  gradientPresetInput.addEventListener('change', handleGradientPresetChange);
  gradientColor1Input.addEventListener('input', updateGradientPreview);
  gradientColor2Input.addEventListener('input', updateGradientPreview);
  gradientColor3Input.addEventListener('input', updateGradientPreview);
  form.addEventListener('submit', handleSubmit);
  copyBtn.addEventListener('click', handleCopy);
  savePngBtn.addEventListener('click', handleSavePng);
  closeModalBtn.addEventListener('click', hideModal);
  modalOverlay.addEventListener('click', hideModal);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !resultModal.classList.contains('hidden')) {
      hideModal();
    }
  });

  function bindSavedKeys() {
    const savedKeySelect = document.getElementById('savedKey');
    const savedKeysJson = document.getElementById('savedKeysJson');

    if (!savedKeySelect) {
      return;
    }

    function readSavedKeys() {
      if (!savedKeysJson) {
        return [];
      }

      try {
        return JSON.parse(savedKeysJson.textContent || '[]');
      } catch (error) {
        return [];
      }
    }

    function fillFromSavedKey() {
      const saved = readSavedKeys().find((key) => String(key.id) === savedKeySelect.value);

      if (!saved) {
        pixKeyTypeInput.disabled = false;
        pixKeyInput.readOnly = false;
        return;
      }

      pixKeyTypeInput.value = saved.keyType;
      pixKeyInput.value = saved.pixKey;
      pixKeyTypeInput.disabled = true;
      pixKeyInput.readOnly = true;
      updatePixKeyPlaceholder();
    }

    savedKeySelect.addEventListener('change', fillFromSavedKey);
    fillFromSavedKey();
  }

  updatePixKeyPlaceholder();
  handleGradientPresetChange();
  bindSavedKeys();
  registerServiceWorker(window);
  }
}

if (typeof module !== 'undefined') {
  module.exports = {
    PixPayload,
    normalizePixKey,
    validatePixForm,
    buildPixPayload,
    getPixKeyConfig,
    applySavedKey,
    buildQrCodeFilename,
    wrapPixKeyForExport,
    getPixKeyDisplayValue,
    getExportCardHeight,
    getExportCommentBlockHeight,
    normalizePngComment,
    wrapPngCommentForExport,
    buildPixReceiptExportPlan,
    drawPixReceiptExport,
    EXPORT_LAYOUT,
    getPixKeyTypeLabel,
    formatAmountForExport,
    sanitizeMerchantName,
    sanitizeMerchantCity,
    GRADIENT_PRESETS,
    GRADIENT_DEFAULT_PRESET_ID,
    normalizeHexColor,
    getGradientPreset,
    isCustomGradientPreset,
    resolveExportGradient,
    getExportGradientStops,
    applyExportGradient,
    SERVICE_WORKER_URL,
    registerServiceWorker,
  };
}
