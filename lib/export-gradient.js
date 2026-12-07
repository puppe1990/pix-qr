(function attachExportGradient(root, nodeModule) {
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

function invalidGradientColor(label, field, value) {
  return {
    ok: false,
    error: `${label} invalida. Recebido ${JSON.stringify(value)}, esperado hexadecimal (#RRGGBB).`,
    field,
  };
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
    return invalidGradientColor('Cor inicial', 'gradientColor1', input?.color1);
  }

  if (!color2) {
    return invalidGradientColor('Cor central', 'gradientColor2', input?.color2);
  }

  if (!color3) {
    return invalidGradientColor('Cor final', 'gradientColor3', input?.color3);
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

const exportGradientApi = {
  GRADIENT_DEFAULT_PRESET_ID,
  GRADIENT_PRESETS,
  GRADIENT_CUSTOM_DEFAULTS,
  normalizeHexColor,
  getGradientPreset,
  isCustomGradientPreset,
  resolveExportGradient,
  getExportGradientStops,
  applyExportGradient,
};

if (nodeModule && nodeModule.exports) {
  nodeModule.exports = exportGradientApi;
}
Object.assign(root, exportGradientApi);
})(typeof globalThis === 'object' ? globalThis : this, typeof module === 'object' ? module : null);
