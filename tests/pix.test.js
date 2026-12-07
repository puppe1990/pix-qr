const test = require('node:test');
const assert = require('node:assert/strict');
const { faker } = require('@faker-js/faker');
const {
  normalizePixKey,
  validatePixForm,
  buildPixPayload,
  buildQrCodeFilename,
  wrapPixKeyForExport,
  getPixKeyDisplayValue,
  getExportCardHeight,
  getExportCommentBlockHeight,
  normalizePngComment,
  wrapPngCommentForExport,
  getPixKeyTypeLabel,
  formatAmountForExport,
  GRADIENT_PRESETS,
  GRADIENT_DEFAULT_PRESET_ID,
  normalizeHexColor,
  getGradientPreset,
  resolveExportGradient,
  getExportGradientStops,
  buildPixReceiptExportPlan,
  drawPixReceiptExport,
} = require('../script.js');

faker.seed(20261207);

test('normalizePixKey normalizes CPF to digits only', () => {
  const result = normalizePixKey('cpf', '529.982.247-25');
  assert.equal(result, '52998224725');
});

test('normalizePixKey normalizes CNPJ to digits only', () => {
  assert.equal(normalizePixKey('cnpj', '12.345.678/0001-90'), '12345678000190');
});

test('normalizePixKey trims email', () => {
  assert.equal(normalizePixKey('email', '  pix@empresa.com.br  '), 'pix@empresa.com.br');
});

test('normalizePixKey normalizes phone keeping leading plus', () => {
  assert.equal(normalizePixKey('phone', '+55 (11) 99876-5432'), '+5511998765432');
});

test('validatePixForm rejects invalid CPF length', () => {
  const result = validatePixForm({
    pixKeyType: 'cpf',
    pixKey: '123',
    amount: 0,
  });

  assert.equal(result.ok, false);
  assert.match(result.error, /CPF/);
});

test('validatePixForm rejects invalid email format', () => {
  const result = validatePixForm({
    pixKeyType: 'email',
    pixKey: 'email-invalido',
    amount: 0,
  });

  assert.equal(result.ok, false);
  assert.match(result.error, /E-mail/);
});

test('validatePixForm accepts valid Brazilian phone with country code', () => {
  const result = validatePixForm({
    pixKeyType: 'phone',
    pixKey: '+55 (11) 99876-5432',
    amount: 0,
  });

  assert.equal(result.ok, true);
  assert.equal(result.normalizedKey, '+5511998765432');
});

test('validatePixForm rejects empty random key', () => {
  const result = validatePixForm({
    pixKeyType: 'random',
    pixKey: '   ',
    amount: 0,
  });

  assert.equal(result.ok, false);
  assert.match(result.error, /aleatoria/i);
});

test('buildPixPayload generates payload for CPF key', () => {
  const payload = buildPixPayload({
    pixKeyType: 'cpf',
    pixKey: '529.982.247-25',
    amount: 10.5,
  });

  assert.match(payload, /BR\.GOV\.BCB\.PIX/);
  assert.match(payload, /52998224725/);
  assert.match(payload, /540510\.50/);
  assert.match(payload, /5901N/);
  assert.match(payload, /6001C/);
});

test('buildPixPayload generates payload for CNPJ key', () => {
  const payload = buildPixPayload({
    pixKeyType: 'cnpj',
    pixKey: '12.345.678/0001-90',
    amount: 0,
  });

  assert.match(payload, /12345678000190/);
});

test('buildPixPayload generates payload for email key', () => {
  const payload = buildPixPayload({
    pixKeyType: 'email',
    pixKey: ' pix@empresa.com.br ',
    amount: 0,
  });

  assert.match(payload, /pix@empresa\.com\.br/);
});

test('buildPixPayload generates payload for phone key', () => {
  const payload = buildPixPayload({
    pixKeyType: 'phone',
    pixKey: '+55 (11) 99876-5432',
    amount: 0,
  });

  assert.match(payload, /\+5511998765432/);
});

test('buildPixPayload generates payload for random key without amount', () => {
  const payload = buildPixPayload({
    pixKeyType: 'random',
    pixKey: '123e4567-e89b-12d3-a456-426614174000',
    amount: 0,
  });

  assert.match(payload, /123e4567-e89b-12d3-a456-426614174000/);
  assert.doesNotMatch(payload, /54\d{2}/);
});

test('buildPixPayload uses custom identifier when provided', () => {
  const payload = buildPixPayload({
    pixKeyType: 'cnpj',
    pixKey: '01.487.734/0001-01',
    identifier: 'PGTOLOJA123',
    amount: 1680,
  });

  assert.match(payload, /62150511PGTOLOJA123/);
  assert.match(payload, /54071680\.00/);
});

test('buildPixPayload formats CRC field as 6304 followed by 4 hex characters', () => {
  const payload = buildPixPayload({
    pixKeyType: 'cnpj',
    pixKey: '01.487.734/0001-01',
    amount: 1680,
  });

  assert.match(payload, /6304[0-9A-F]{4}$/);
  assert.doesNotMatch(payload, /630204/);
});

test('buildQrCodeFilename creates a png filename from identifier', () => {
  const filename = buildQrCodeFilename('Pedido Loja 123');

  assert.equal(filename, 'pix-qrcode-pedido-loja-123.png');
});

test('wrapPixKeyForExport splits long pix key into readable lines', () => {
  const lines = wrapPixKeyForExport('1234567890123456789012345678901234567890', 12);

  assert.deepEqual(lines, [
    '123456789012',
    '345678901234',
    '567890123456',
    '7890',
  ]);
});

test('getPixKeyDisplayValue returns normalized pix key instead of payload', () => {
  const value = getPixKeyDisplayValue({
    pixKeyType: 'phone',
    pixKey: '+55 (11) 99876-5432',
  });

  assert.equal(value, '+5511998765432');
});

test('getExportCardHeight follows the receipt plan canvas height', () => {
  const height = getExportCardHeight(4);
  const plan = buildPixReceiptExportPlan({
    keyLines: ['linha-1', 'linha-2', 'linha-3', 'linha-4'],
  });

  assert.equal(height, plan.height);
  assert.ok(height > 600);
});

test('getExportCardHeight grows when comment lines are added', () => {
  assert.ok(getExportCardHeight(2, 2) > getExportCardHeight(2));
});

test('normalizePngComment trims and collapses whitespace', () => {
  assert.equal(normalizePngComment('  Pagamento   do   pedido  '), 'Pagamento do pedido');
  assert.equal(normalizePngComment('   '), '');
});

test('wrapPngCommentForExport splits long comments into readable lines', () => {
  const lines = wrapPngCommentForExport('Pagamento referente ao pedido numero 123 da loja virtual', 20);

  assert.deepEqual(lines, [
    'Pagamento referente ',
    'ao pedido numero 123',
    ' da loja virtual',
  ]);
});

test('getExportCommentBlockHeight returns zero when there are no comment lines', () => {
  assert.equal(getExportCommentBlockHeight(0), 0);
  assert.equal(getExportCommentBlockHeight(), 0);
});

test('getPixKeyTypeLabel returns display label for selected key type', () => {
  assert.equal(getPixKeyTypeLabel('phone'), 'Telefone');
});

test('formatAmountForExport returns Brazilian currency only when positive', () => {
  assert.equal(formatAmountForExport(19.9), 'R$ 19,90');
  assert.equal(formatAmountForExport(48), 'R$ 48,00');
  assert.equal(formatAmountForExport(0), '');
});

test('GRADIENT_PRESETS exposes named presets with three color stops', () => {
  assert.ok(GRADIENT_PRESETS.length >= 3);
  assert.ok(GRADIENT_PRESETS.some((preset) => preset.id === 'balcao'));
  assert.ok(GRADIENT_PRESETS.some((preset) => preset.id === 'ocean'));
  GRADIENT_PRESETS
    .filter((preset) => preset.stops)
    .forEach((preset) => {
      assert.equal(preset.stops.length, 3);
      preset.stops.forEach((stop) => {
        assert.match(stop.color, /^#[0-9a-fA-F]{6}$/);
      });
    });
});

test('default PNG room is the shop counter balcao', () => {
  assert.equal(GRADIENT_DEFAULT_PRESET_ID, 'balcao');
  const balcao = getGradientPreset('balcao');
  assert.deepEqual(balcao.stops, [
    { position: 0, color: '#161513' },
    { position: 0.55, color: '#1c1a18' },
    { position: 1, color: '#12110f' },
  ]);
});

test('normalizeHexColor accepts shorthand and full hex with or without hash', () => {
  assert.equal(normalizeHexColor('#fff'), '#ffffff');
  assert.equal(normalizeHexColor('0F172A'), '#0f172a');
  assert.equal(normalizeHexColor('#082f49'), '#082f49');
});

test('normalizeHexColor rejects invalid hex values', () => {
  assert.equal(normalizeHexColor(''), null);
  assert.equal(normalizeHexColor('not-a-color'), null);
  assert.equal(normalizeHexColor('#12345'), null);
});

test('getGradientPreset returns preset by id and falls back to default', () => {
  const ocean = getGradientPreset('ocean');
  assert.equal(ocean.id, 'ocean');
  assert.deepEqual(ocean.stops[0], { position: 0, color: '#0f172a' });

  const fallback = getGradientPreset('unknown-id');
  assert.equal(fallback.id, 'balcao');
});

test('resolveExportGradient uses preset stops when preset id is provided', () => {
  const result = resolveExportGradient({ presetId: 'emerald' });

  assert.equal(result.ok, true);
  assert.equal(result.presetId, 'emerald');
  assert.equal(result.stops.length, 3);
});

test('resolveExportGradient builds custom stops from three hex colors', () => {
  const result = resolveExportGradient({
    presetId: 'custom',
    color1: '#111111',
    color2: '#222222',
    color3: '#333333',
  });

  assert.equal(result.ok, true);
  assert.equal(result.presetId, 'custom');
  assert.deepEqual(result.stops, [
    { position: 0, color: '#111111' },
    { position: 0.55, color: '#222222' },
    { position: 1, color: '#333333' },
  ]);
});

test('resolveExportGradient rejects custom mode with invalid hex', () => {
  const result = resolveExportGradient({
    presetId: 'custom',
    color1: '#111111',
    color2: 'not-a-color',
    color3: '#333333',
  });

  assert.equal(result.ok, false);
  assert.match(result.error, /hex/i);
  assert.equal(result.field, 'gradientColor2');
});

test('getExportGradientStops returns stops for valid gradient config', () => {
  const stops = getExportGradientStops({
    presetId: 'sunset',
  });

  assert.equal(stops.length, 3);
  assert.equal(stops[0].position, 0);
  assert.match(stops[2].color, /^#[0-9A-F]{6}$/i);
});

test('buildPixReceiptExportPlan lays a cream ticket with mint stripe and tear', () => {
  const comment = faker.lorem.words(6);
  const plan = buildPixReceiptExportPlan({
    keyTypeLabel: 'E-mail',
    keyDisplay: 'loja@exemplo.com',
    amountText: 'R$ 48,00',
    comment,
  });

  assert.equal(plan.width, 720);
  assert.equal(plan.colors.sheet, '#fdfbf7');
  assert.equal(plan.colors.accent, '#0b5f54');
  assert.equal(plan.colors.ink, '#1f1b16');
  assert.equal(plan.ticket.fill, '#fdfbf7');
  assert.equal(plan.stripe.fill, '#0b5f54');
  assert.equal(plan.stripe.height, 4);
  assert.ok(plan.tearY > plan.qr.y + plan.qr.size);
  assert.equal(plan.copy.title, 'Pagamento pronto');
  assert.equal(plan.copy.kicker, 'QR Code Pix');
  assert.equal(plan.copy.lead, 'Aponte a câmera ou copie a chave');
  assert.equal(plan.copy.commentLabel, 'Comentário');
  assert.equal(plan.copy.footer, 'Gera. Copia. Cobra.');
  assert.match(plan.fonts.title, /Instrument Serif/);
  assert.match(plan.fonts.kicker, /IBM Plex Sans/);
  assert.match(plan.fonts.mono, /IBM Plex Mono/);
  assert.equal(plan.amountText, 'R$ 48,00');
  assert.ok(plan.keyLines.join(' ').includes('E-mail · loja@exemplo.com'));
  assert.ok(plan.commentLines.length > 0);
  assert.ok(plan.height > plan.ticket.y + plan.ticket.height - 1);

  const dumped = JSON.stringify(plan);
  assert.doesNotMatch(dumped, /Arial|#67e8f9|#22d3ee|#38bdf8/i);
});

test('buildPixReceiptExportPlan grows when amount or comment is present', () => {
  const base = buildPixReceiptExportPlan({
    keyLines: ['chave-1'],
  });
  const withAmount = buildPixReceiptExportPlan({
    keyLines: ['chave-1'],
    amountText: 'R$ 10,00',
  });
  const withComment = buildPixReceiptExportPlan({
    keyLines: ['chave-1'],
    comment: faker.lorem.sentence(),
  });

  assert.ok(withAmount.height > base.height);
  assert.ok(withComment.height > base.height);
});

function recordingCanvas() {
  const ops = [];
  const ctx = {
    fillStyle: '',
    strokeStyle: '',
    font: '',
    textAlign: 'left',
    lineWidth: 1,
    createLinearGradient() {
      return { addColorStop() {} };
    },
    fillRect(x, y, w, h) {
      ops.push({ type: 'fillRect', fillStyle: ctx.fillStyle, x, y, w, h });
    },
    beginPath() {
      ops.push({ type: 'beginPath' });
    },
    roundRect(x, y, w, h, r) {
      ops.push({ type: 'roundRect', fillStyle: ctx.fillStyle, x, y, w, h, r });
    },
    fill() {
      ops.push({ type: 'fill', fillStyle: ctx.fillStyle, font: ctx.font });
    },
    stroke() {
      ops.push({ type: 'stroke', strokeStyle: ctx.strokeStyle });
    },
    fillText(text, x, y) {
      ops.push({
        type: 'fillText',
        text,
        fillStyle: ctx.fillStyle,
        font: ctx.font,
        x,
        y,
      });
    },
    drawImage() {
      ops.push({ type: 'drawImage' });
    },
    setLineDash(dash) {
      ops.push({ type: 'setLineDash', dash });
    },
    moveTo(x, y) {
      ops.push({ type: 'moveTo', x, y });
    },
    lineTo(x, y) {
      ops.push({ type: 'lineTo', x, y });
    },
    save() {},
    restore() {},
  };

  return { ctx, ops };
}

test('drawPixReceiptExport paints the ticket without cyan glass or Arial', () => {
  const plan = buildPixReceiptExportPlan({
    keyTypeLabel: 'Telefone',
    keyDisplay: '+5511998765432',
    amountText: 'R$ 19,90',
    comment: 'Pedido 88',
  });
  const { ctx, ops } = recordingCanvas();
  const qrCanvas = { width: 280, height: 280 };

  drawPixReceiptExport(ctx, plan, qrCanvas, [
    { position: 0, color: '#161513' },
    { position: 0.55, color: '#1c1a18' },
    { position: 1, color: '#12110f' },
  ]);

  const fills = ops.map((op) => op.fillStyle).filter(Boolean);
  const fonts = ops.map((op) => op.font).filter(Boolean);
  const texts = ops.filter((op) => op.type === 'fillText').map((op) => op.text);

  assert.ok(fills.includes('#fdfbf7'));
  assert.ok(fills.includes('#0b5f54'));
  assert.ok(fills.includes('#1f1b16'));
  assert.ok(ops.some((op) => op.type === 'drawImage'));
  assert.ok(ops.some((op) => op.type === 'setLineDash'));
  assert.ok(texts.includes('Pagamento pronto'));
  assert.ok(texts.includes('QR Code Pix'));
  assert.ok(texts.includes('R$ 19,90'));
  assert.ok(texts.includes('Comentário'));
  assert.equal(texts.includes('Chave Pix'), false);
  assert.ok(texts.some((text) => text.includes('Telefone · +5511998765432')));
  assert.ok(fonts.some((font) => /Instrument Serif/.test(font)));
  assert.ok(fonts.some((font) => /IBM Plex Mono/.test(font)));
  assert.equal(fills.some((fill) => /#67e8f9|#22d3ee|#38bdf8/i.test(String(fill))), false);
  assert.equal(fonts.some((font) => /Arial/i.test(font)), false);
});
