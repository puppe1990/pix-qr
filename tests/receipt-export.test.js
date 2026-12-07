const test = require('node:test');
const assert = require('node:assert/strict');
const { faker } = require('@faker-js/faker');
const {
  buildQrCodeFilename,
  wrapPixKeyForExport,
  getExportCardHeight,
  getExportCommentBlockHeight,
  normalizePngComment,
  wrapPngCommentForExport,
  formatAmountForExport,
  buildPixReceiptExportPlan,
  drawPixReceiptExport,
} = require('../lib/receipt-export');

faker.seed(20261207);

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

test('formatAmountForExport returns Brazilian currency only when positive', () => {
  assert.equal(formatAmountForExport(19.9), 'R$ 19,90');
  assert.equal(formatAmountForExport(48), 'R$ 48,00');
  assert.equal(formatAmountForExport(0), '');
});

test('receipt key line keeps a hotmail address in one piece', () => {
  const plan = buildPixReceiptExportPlan({
    keyTypeLabel: 'E-mail',
    keyDisplay: 'matheus.puppe90@hotmail.com',
    amountText: 'R$ 13,00',
  });

  assert.deepEqual(plan.keyLines, ['E-mail · matheus.puppe90@hotmail.com']);
});

test('receipt key line wraps after the type middot before splitting an email', () => {
  const plan = buildPixReceiptExportPlan({
    keyTypeLabel: 'E-mail',
    keyDisplay: 'atendimento.financeiro.operacoes@empresa.com.br',
  });

  assert.deepEqual(plan.keyLines, [
    'E-mail ·',
    'atendimento.financeiro.operacoes@empresa.com.br',
  ]);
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
