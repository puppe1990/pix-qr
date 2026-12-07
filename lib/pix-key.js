(function attachPixKey(root, nodeModule) {
const PIX_DEFAULTS = {
  merchantName: 'N',
  merchantCity: 'C',
  identifier: '***',
};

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

const PIX_KEY_RULES = {
  cpf: {
    ok: (key) => /^\d{11}$/.test(key),
    error: (key) => `CPF invalido. Recebido ${JSON.stringify(key)}, esperado 11 digitos.`,
  },
  cnpj: {
    ok: (key) => /^\d{14}$/.test(key),
    error: (key) => `CNPJ invalido. Recebido ${JSON.stringify(key)}, esperado 14 digitos.`,
  },
  email: {
    ok: (key) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key),
    error: (key) => `E-mail invalido. Recebido ${JSON.stringify(key)}.`,
  },
  phone: {
    ok: (key) => /^\+55\d{10,11}$/.test(key),
    error: (key) => `Telefone invalido. Recebido ${JSON.stringify(key)}, esperado +55 e 10 ou 11 digitos.`,
  },
  random: {
    ok: (key) => Boolean(key),
    error: (key) => `Chave aleatoria invalida. Recebido ${JSON.stringify(key)}.`,
  },
};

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
  const rule = PIX_KEY_RULES[type];

  if (!rule) {
    return `Tipo de chave invalido. Recebido ${JSON.stringify(type)}, esperado cpf, cnpj, email, phone ou random.`;
  }

  return rule.ok(normalizedKey) ? null : rule.error(normalizedKey);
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
    return {
      ok: false,
      error: `Valor invalido. Recebido ${JSON.stringify(input.amount)}, esperado numero >= 0.`,
      field: 'amount',
    };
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

function getPixKeyConfig(type) {
  return PIX_KEY_CONFIG[type] || PIX_KEY_CONFIG.cpf;
}

function getPixKeyTypeLabel(type) {
  return getPixKeyConfig(type).label;
}

function getPixKeyDisplayValue(input) {
  return normalizePixKey(input.pixKeyType, input.pixKey);
}

function applySavedKey(form, saved) {
  if (!saved) {
    return form;
  }

  form.pixKeyType = saved.keyType;
  form.pixKey = saved.pixKey;
  return form;
}

function parseSavedKeysJson(raw) {
  const text = String(raw || '').trim();
  if (!text) {
    return [];
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (error) {
    throw new Error(`JSON de chaves salvas invalido. Recebido ${JSON.stringify(text.slice(0, 80))}.`);
  }

  if (!Array.isArray(parsed)) {
    throw new Error(`JSON de chaves salvas invalido. Recebido ${JSON.stringify(text.slice(0, 80))}, esperado array.`);
  }

  return parsed;
}

function findSavedKey(savedKeys, savedKeyId) {
  const id = String(savedKeyId ?? '').trim();
  if (!id) {
    return null;
  }

  return (savedKeys || []).find((key) => String(key.id) === id) || null;
}

function chargeFormFromSavedKey(form, savedKeys, savedKeyId) {
  return applySavedKey({ ...form }, findSavedKey(savedKeys, savedKeyId));
}

const pixKeyApi = {
  PIX_DEFAULTS,
  PIX_KEY_CONFIG,
  normalizePixKey,
  validatePixKey,
  validatePixForm,
  getPixKeyConfig,
  getPixKeyTypeLabel,
  getPixKeyDisplayValue,
  applySavedKey,
  parseSavedKeysJson,
  findSavedKey,
  chargeFormFromSavedKey,
};

if (nodeModule && nodeModule.exports) {
  nodeModule.exports = pixKeyApi;
}
Object.assign(root, pixKeyApi);
})(typeof globalThis === 'object' ? globalThis : this, typeof module === 'object' ? module : null);
