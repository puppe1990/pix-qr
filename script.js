function chargePageElements(doc) {
  return {
    form: doc.getElementById('pixForm'),
    pixKeyInput: doc.getElementById('pixKey'),
    pixKeyTypeInput: doc.getElementById('pixKeyType'),
    pixKeyHelper: doc.getElementById('pixKeyHelper'),
    identifierInput: doc.getElementById('identifier'),
    formError: doc.getElementById('formError'),
    qrCanvas: doc.getElementById('qrCode'),
    pixCopyPaste: doc.getElementById('pixCopyPaste'),
    copyBtn: doc.getElementById('copyBtn'),
    amountDisplay: doc.getElementById('amountDisplay'),
    resultModal: doc.getElementById('resultModal'),
    closeModalBtn: doc.getElementById('closeModalBtn'),
    modalOverlay: doc.getElementById('modalOverlay'),
    savePngBtn: doc.getElementById('savePngBtn'),
    gradientPresetInput: doc.getElementById('gradientPreset'),
    customGradientFields: doc.getElementById('customGradientFields'),
    gradientColor1Input: doc.getElementById('gradientColor1'),
    gradientColor2Input: doc.getElementById('gradientColor2'),
    gradientColor3Input: doc.getElementById('gradientColor3'),
    gradientError: doc.getElementById('gradientError'),
    gradientPreview: doc.getElementById('gradientPreview'),
    pngCommentInput: doc.getElementById('pngComment'),
    savedKeySelect: doc.getElementById('savedKey'),
    savedKeysJson: doc.getElementById('savedKeysJson'),
    pixKeyTypeField: doc.getElementById('pixKeyTypeField'),
    pixKeyField: doc.getElementById('pixKeyField'),
  };
}

function setBanner(node, message) {
  node.textContent = message || '';
  node.classList.toggle('hidden', !message);
}

function setModalOpen(doc, modal, open) {
  modal.classList.toggle('hidden', !open);
  doc.body.classList.toggle('overflow-hidden', open);
}

function readChargeForm(ui) {
  return {
    pixKeyType: ui.pixKeyTypeInput.value,
    pixKey: ui.pixKeyInput.value,
    identifier: ui.identifierInput.value,
    amount: ui.form.querySelector('#amount').value,
  };
}

function readGradientForm(ui) {
  return {
    presetId: ui.gradientPresetInput.value,
    color1: ui.gradientColor1Input.value,
    color2: ui.gradientColor2Input.value,
    color3: ui.gradientColor3Input.value,
  };
}

function paintGradientPreview(ui) {
  const resolved = resolveExportGradient(readGradientForm(ui));

  if (!resolved.ok) {
    ui.gradientPreview.style.background = '#e2e8f0';
    return;
  }

  const [firstStop, middleStop, lastStop] = resolved.stops;
  ui.gradientPreview.style.background =
    `linear-gradient(135deg, ${firstStop.color} 0%, ${middleStop.color} 55%, ${lastStop.color} 100%)`;
}

function syncGradientInputs(ui) {
  if (isCustomGradientPreset(ui.gradientPresetInput.value)) {
    return;
  }

  const [firstStop, middleStop, lastStop] = getGradientPreset(ui.gradientPresetInput.value).stops;
  ui.gradientColor1Input.value = firstStop.color;
  ui.gradientColor2Input.value = middleStop.color;
  ui.gradientColor3Input.value = lastStop.color;
}

function updatePixKeyPlaceholder(ui) {
  const { placeholder, helper } = getPixKeyConfig(ui.pixKeyTypeInput.value);
  ui.pixKeyInput.placeholder = placeholder;
  ui.pixKeyHelper.textContent = helper;
}

function readSavedKeys(ui) {
  try {
    return parseSavedKeysJson(ui.savedKeysJson && ui.savedKeysJson.textContent);
  } catch (error) {
    return [];
  }
}

function fillFromSavedKey(ui) {
  if (!ui.savedKeySelect) {
    return;
  }

  const savedKeys = readSavedKeys(ui);
  const filled = chargeFormFromSavedKey(
    {
      pixKeyType: ui.pixKeyTypeInput.value,
      pixKey: ui.pixKeyInput.value,
    },
    savedKeys,
    ui.savedKeySelect.value
  );
  const usingSaved = Boolean(findSavedKey(savedKeys, ui.savedKeySelect.value));

  ui.pixKeyTypeInput.value = filled.pixKeyType;
  ui.pixKeyInput.value = filled.pixKey;
  ui.pixKeyTypeInput.disabled = usingSaved;
  ui.pixKeyInput.readOnly = usingSaved;
  ui.pixKeyTypeField.classList.toggle('hidden', usingSaved);
  ui.pixKeyField.classList.toggle('hidden', usingSaved);
  updatePixKeyPlaceholder(ui);
}

function showChargeAmount(ui, amountText) {
  ui.amountDisplay.textContent = amountText;
  ui.amountDisplay.classList.toggle('hidden', !amountText);
}

async function paintChargeTicket(ui, state, formValues, validation) {
  const payload = buildPixPayload(formValues);
  await QRCode.toCanvas(ui.qrCanvas, payload, {
    width: 240,
    margin: 2,
    color: { dark: '#1f1b16', light: '#ffffff' },
  });
  ui.pixCopyPaste.value = payload;
  state.keyDisplay = getPixKeyDisplayValue(formValues);
  state.keyTypeLabel = getPixKeyTypeLabel(formValues.pixKeyType);
  state.amountText = formatAmountForExport(validation.amount);
  state.identifier = validation.identifier;
  showChargeAmount(ui, state.amountText);
}

async function handleChargeSubmit(event, ui, state, doc) {
  event.preventDefault();
  setBanner(ui.formError, '');
  const formValues = chargeFormFromSavedKey(
    readChargeForm(ui),
    readSavedKeys(ui),
    ui.savedKeySelect ? ui.savedKeySelect.value : ''
  );
  const validation = validatePixForm(formValues);

  if (!validation.ok) {
    setBanner(ui.formError, validation.error);
    setModalOpen(doc, ui.resultModal, false);
    return;
  }

  await paintChargeTicket(ui, state, formValues, validation);
  setModalOpen(doc, ui.resultModal, true);
}

function handleCopyPayload(ui) {
  navigator.clipboard.writeText(ui.pixCopyPaste.value).then(() => {
    const originalText = ui.copyBtn.innerHTML;
    ui.copyBtn.textContent = 'Copiado';
    ui.copyBtn.classList.add('is-copied');
    window.setTimeout(() => {
      ui.copyBtn.innerHTML = originalText;
      ui.copyBtn.classList.remove('is-copied');
    }, 1800);
  });
}

function downloadReceiptPng(plan, qrCanvas, stops, identifier) {
  const exportCanvas = document.createElement('canvas');
  const exportContext = exportCanvas.getContext('2d');
  exportCanvas.width = plan.width;
  exportCanvas.height = plan.height;
  drawPixReceiptExport(exportContext, plan, qrCanvas, stops);
  // data: + a.download is ignored in installed PWAs; share or blob: URL instead
  const blob = blobFromPngDataUrl(exportCanvas.toDataURL('image/png'));
  savePngFile(window, blob, buildQrCodeFilename(identifier));
}

function handleSaveReceiptPng(ui, state) {
  if (!ui.pixCopyPaste.value || !ui.qrCanvas.width || !ui.qrCanvas.height) {
    return;
  }

  setBanner(ui.gradientError, '');
  const gradientResolution = resolveExportGradient(readGradientForm(ui));

  if (!gradientResolution.ok) {
    setBanner(ui.gradientError, gradientResolution.error);
    return;
  }

  downloadReceiptPng(
    buildPixReceiptExportPlan({
      keyTypeLabel: state.keyTypeLabel,
      keyDisplay: state.keyDisplay,
      amountText: state.amountText,
      comment: ui.pngCommentInput.value,
    }),
    ui.qrCanvas,
    gradientResolution.stops,
    state.identifier
  );
}

function bindGradientControls(ui) {
  ui.gradientPresetInput.addEventListener('change', () => {
    setBanner(ui.gradientError, '');
    syncGradientInputs(ui);
    ui.customGradientFields.classList.toggle(
      'hidden',
      !isCustomGradientPreset(ui.gradientPresetInput.value)
    );
    paintGradientPreview(ui);
  });
  ui.gradientColor1Input.addEventListener('input', () => paintGradientPreview(ui));
  ui.gradientColor2Input.addEventListener('input', () => paintGradientPreview(ui));
  ui.gradientColor3Input.addEventListener('input', () => paintGradientPreview(ui));
}

function bindChargeModal(ui, state, doc) {
  ui.copyBtn.addEventListener('click', () => handleCopyPayload(ui));
  ui.savePngBtn.addEventListener('click', () => handleSaveReceiptPng(ui, state));
  ui.closeModalBtn.addEventListener('click', () => setModalOpen(doc, ui.resultModal, false));
  ui.modalOverlay.addEventListener('click', () => setModalOpen(doc, ui.resultModal, false));
  doc.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !ui.resultModal.classList.contains('hidden')) {
      setModalOpen(doc, ui.resultModal, false);
    }
  });
}

function bindChargePage(doc) {
  const ui = chargePageElements(doc);

  if (!ui.form) {
    registerServiceWorker(window);
    return;
  }

  const state = {
    identifier: PIX_DEFAULTS.identifier,
    keyDisplay: '',
    keyTypeLabel: '',
    amountText: '',
  };

  ui.pixKeyTypeInput.addEventListener('change', () => updatePixKeyPlaceholder(ui));
  ui.form.addEventListener('submit', (event) => handleChargeSubmit(event, ui, state, doc));
  bindGradientControls(ui);
  bindChargeModal(ui, state, doc);

  if (ui.savedKeySelect) {
    ui.savedKeySelect.addEventListener('change', () => fillFromSavedKey(ui));
    fillFromSavedKey(ui);
  }

  updatePixKeyPlaceholder(ui);
  ui.gradientPresetInput.dispatchEvent(new Event('change'));
  registerServiceWorker(window);
}

if (typeof document !== 'undefined') {
  bindChargePage(document);
}
