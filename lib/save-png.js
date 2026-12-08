(function attachSavePng(root, nodeModule) {
const PNG_DATA_URL_PREFIX = 'data:image/png;base64,';

function blobFromPngDataUrl(dataUrl) {
  const value = String(dataUrl ?? '');
  if (!value.startsWith(PNG_DATA_URL_PREFIX)) {
    throw new Error(
      `blobFromPngDataUrl expected a data:image/png;base64 URL, got ${JSON.stringify(value.slice(0, 80))}`
    );
  }

  const binary = atob(value.slice(PNG_DATA_URL_PREFIX.length));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: 'image/png' });
}

function isAppleTouchDevice(nav) {
  const ua = nav.userAgent || '';
  if (/iPad|iPhone|iPod/.test(ua)) {
    return true;
  }
  return nav.platform === 'MacIntel' && Number(nav.maxTouchPoints) > 1;
}

function isAndroidDevice(nav) {
  return /Android/i.test(nav.userAgent || '');
}

function isStandaloneDisplay(env) {
  const nav = env.navigator || {};
  if (nav.standalone === true) {
    return true;
  }
  if (typeof env.matchMedia !== 'function') {
    return false;
  }
  return env.matchMedia('(display-mode: standalone)').matches;
}

function pngDownloadNeedsShare(env) {
  const nav = env.navigator || {};
  return isStandaloneDisplay(env) || isAppleTouchDevice(nav) || isAndroidDevice(nav);
}

function canSharePngFile(env, file) {
  const nav = env.navigator || {};
  if (typeof nav.share !== 'function') {
    return false;
  }
  if (typeof nav.canShare !== 'function') {
    return true;
  }
  try {
    return nav.canShare({ files: [file] });
  } catch (error) {
    return false;
  }
}

function triggerBlobDownload(env, blob, filename) {
  const url = env.URL.createObjectURL(blob);
  const link = env.document.createElement('a');
  link.href = url;
  link.download = filename;
  link.rel = 'noopener';
  env.document.body.appendChild(link);
  link.click();
  link.remove();
  env.setTimeout(() => env.URL.revokeObjectURL(url), 2000);
  return 'download';
}

function fallbackAfterShare(error, env, blob, filename) {
  if (error && error.name === 'AbortError') {
    return;
  }
  triggerBlobDownload(env, blob, filename);
}

function savePngFile(env, blob, filename) {
  const FileCtor = env.File || File;
  const file = new FileCtor([blob], filename, { type: 'image/png' });
  if (pngDownloadNeedsShare(env) && canSharePngFile(env, file)) {
    const shared = env.navigator.share({ files: [file], title: filename });
    if (shared && typeof shared.catch === 'function') {
      shared.catch((error) => fallbackAfterShare(error, env, blob, filename));
    }
    return 'share';
  }
  return triggerBlobDownload(env, blob, filename);
}

const savePngApi = {
  blobFromPngDataUrl,
  pngDownloadNeedsShare,
  savePngFile,
};

if (nodeModule && nodeModule.exports) {
  nodeModule.exports = savePngApi;
}
Object.assign(root, savePngApi);
})(typeof globalThis === 'object' ? globalThis : this, typeof module === 'object' ? module : null);
