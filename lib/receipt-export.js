(function attachReceiptExport(root, nodeModule) {
const { PIX_DEFAULTS } = typeof require === 'function'
  ? require('./pix-key')
  : root;
const { applyExportGradient } = typeof require === 'function'
  ? require('./export-gradient')
  : root;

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
  // 16px IBM Plex Mono fits ~58 glyphs in the ticket; 32 was chopping emails at .com
  keyLineLength: 48,
};

function formatAmountForExport(amount) {
  if (!(amount > 0)) {
    return '';
  }

  return `R$ ${amount.toFixed(2).replace('.', ',')}`;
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

const KEY_WRAP_MARKERS = [' · ', ' ', '@'];

function lastKeyWrapBreakIndex(chunk) {
  for (const marker of KEY_WRAP_MARKERS) {
    const index = chunk.lastIndexOf(marker);
    if (index > 0) {
      return index + marker.length;
    }
  }

  return -1;
}

function wrapReceiptKeyLine(value, lineLength = EXPORT_LAYOUT.keyLineLength) {
  const normalized = String(value || '').trim();
  if (!normalized) {
    return [];
  }

  const lines = [];
  let rest = normalized;
  while (rest.length > lineLength) {
    const chunk = rest.slice(0, lineLength);
    const breakAt = lastKeyWrapBreakIndex(chunk);
    const cut = breakAt > 0 ? breakAt : lineLength;
    lines.push(rest.slice(0, cut).trimEnd());
    rest = rest.slice(cut).trimStart();
  }
  if (rest) {
    lines.push(rest);
  }
  return lines;
}

function normalizePngComment(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

function wrapPngCommentForExport(value, lineLength = 32) {
  return wrapPixKeyForExport(normalizePngComment(value), lineLength);
}

function getExportCommentBlockHeight(commentLineCount) {
  if (!commentLineCount || commentLineCount < 1) {
    return 0;
  }

  return EXPORT_LAYOUT.commentSectionSpacing
    + EXPORT_LAYOUT.labelBlock
    + EXPORT_LAYOUT.titleToLinesSpacing
    + (commentLineCount * EXPORT_LAYOUT.textLineHeight);
}

function receiptKeyLines(input) {
  if (Array.isArray(input.keyLines) && input.keyLines.length) {
    return input.keyLines;
  }

  const wrapped = wrapReceiptKeyLine(formatReceiptKeyLine(input));
  return wrapped.length ? wrapped : ['—'];
}

function layoutReceiptHead(ticketX, ticketY, ticketW) {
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
  y += qrWellSize + EXPORT_LAYOUT.gapAfterQr;

  return {
    kickerY,
    titleY,
    leadY,
    qrWell: {
      x: qrWellX,
      y: qrWellY,
      size: qrWellSize,
      radius: EXPORT_LAYOUT.qrWellRadius,
      fill: RECEIPT_COLORS.well,
    },
    qr: {
      x: qrWellX + EXPORT_LAYOUT.qrPadding,
      y: qrWellY + EXPORT_LAYOUT.qrPadding,
      size: EXPORT_LAYOUT.qrSize,
    },
    tearY: y,
    y: y + EXPORT_LAYOUT.tearGap + EXPORT_LAYOUT.gapAfterTear,
  };
}

function layoutReceiptStub(startY, amountText, keyLines, commentLines) {
  let y = startY;
  let amountY = 0;

  if (amountText) {
    amountY = y + 28;
    y += EXPORT_LAYOUT.amountBlock + EXPORT_LAYOUT.gapAfterAmount;
  }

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

  return {
    amountY,
    keyLabelY: 0,
    keyStartY,
    commentLabelY,
    commentStartY,
    footerY,
    y,
  };
}

function buildPixReceiptExportPlan(input = {}) {
  const amountText = String(input.amountText || '');
  const commentLines = Array.isArray(input.commentLines)
    ? input.commentLines
    : wrapPngCommentForExport(input.comment);
  const keyLines = receiptKeyLines(input);
  const width = EXPORT_LAYOUT.canvasWidth;
  const roomPad = EXPORT_LAYOUT.roomPad;
  const ticketX = roomPad;
  const ticketY = roomPad;
  const ticketW = width - (roomPad * 2);
  const head = layoutReceiptHead(ticketX, ticketY, ticketW);
  const stub = layoutReceiptStub(head.y, amountText, keyLines, commentLines);
  const ticketH = stub.y - ticketY;

  return {
    width,
    height: ticketY + ticketH + roomPad,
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
    tearY: head.tearY,
    qrWell: head.qrWell,
    qr: head.qr,
    textX: ticketX + EXPORT_LAYOUT.padX,
    kickerY: head.kickerY,
    titleY: head.titleY,
    leadY: head.leadY,
    amountY: stub.amountY,
    amountText,
    keyLabelY: stub.keyLabelY,
    keyStartY: stub.keyStartY,
    keyLines,
    commentLabelY: stub.commentLabelY,
    commentStartY: stub.commentStartY,
    commentLines,
    footerY: stub.footerY,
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

function fillRounded(ctx, x, y, width, height, radius, fill) {
  ctx.fillStyle = fill;
  drawRoundedRect(ctx, x, y, width, height, radius);
  ctx.fill();
}

function drawReceiptSheet(ctx, plan, stops) {
  applyExportGradient(ctx, plan.width, plan.height, stops);
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.32)';
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  fillRounded(
    ctx,
    plan.ticket.x,
    plan.ticket.y,
    plan.ticket.width,
    plan.ticket.height,
    plan.ticket.radius,
    plan.ticket.fill
  );
  ctx.restore();
  ctx.fillStyle = plan.stripe.fill;
  ctx.fillRect(plan.stripe.x, plan.stripe.y, plan.stripe.width, plan.stripe.height);
}

function drawReceiptHead(ctx, plan) {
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
}

function drawReceiptQr(ctx, plan, qrCanvas) {
  fillRounded(
    ctx,
    plan.qrWell.x,
    plan.qrWell.y,
    plan.qrWell.size,
    plan.qrWell.size,
    plan.qrWell.radius,
    plan.qrWell.fill
  );
  ctx.strokeStyle = plan.colors.line;
  ctx.lineWidth = 1;
  ctx.stroke();

  if (qrCanvas) {
    ctx.drawImage(qrCanvas, plan.qr.x, plan.qr.y, plan.qr.size, plan.qr.size);
  }

  ctx.strokeStyle = plan.colors.tear;
  ctx.setLineDash([5, 5]);
  ctx.beginPath();
  ctx.moveTo(plan.ticket.x + 16, plan.tearY);
  ctx.lineTo(plan.ticket.x + plan.ticket.width - 16, plan.tearY);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawReceiptStub(ctx, plan) {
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

function drawPixReceiptExport(ctx, plan, qrCanvas, stops) {
  drawReceiptSheet(ctx, plan, stops);
  drawReceiptHead(ctx, plan);
  drawReceiptQr(ctx, plan, qrCanvas);
  drawReceiptStub(ctx, plan);
}

const receiptExportApi = {
  RECEIPT_COLORS,
  RECEIPT_FONTS,
  RECEIPT_COPY,
  EXPORT_LAYOUT,
  formatAmountForExport,
  buildQrCodeFilename,
  formatReceiptKeyLine,
  wrapPixKeyForExport,
  wrapReceiptKeyLine,
  normalizePngComment,
  wrapPngCommentForExport,
  getExportCommentBlockHeight,
  buildPixReceiptExportPlan,
  getExportCardHeight,
  drawPixReceiptExport,
};

if (nodeModule && nodeModule.exports) {
  nodeModule.exports = receiptExportApi;
}
Object.assign(root, receiptExportApi);
})(typeof globalThis === 'object' ? globalThis : this, typeof module === 'object' ? module : null);
