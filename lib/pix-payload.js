(function attachPixPayload(root, nodeModule) {
const { validatePixForm } = typeof require === 'function'
  ? require('./pix-key')
  : root;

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

function buildPixPayload(input) {
  const validation = validatePixForm(input);

  if (!validation.ok) {
    throw new Error(
      `Pix payload recusado: ${validation.error} (campo ${validation.field})`
    );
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

const pixPayloadApi = {
  PixPayload,
  stripAccents,
  sanitizeMerchantName,
  sanitizeMerchantCity,
  buildPixPayload,
};

if (nodeModule && nodeModule.exports) {
  nodeModule.exports = pixPayloadApi;
}
Object.assign(root, pixPayloadApi);
})(typeof globalThis === 'object' ? globalThis : this, typeof module === 'object' ? module : null);
