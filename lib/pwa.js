(function attachPwa(root, nodeModule) {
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

const pwaApi = {
  SERVICE_WORKER_URL,
  registerServiceWorker,
};

if (nodeModule && nodeModule.exports) {
  nodeModule.exports = pwaApi;
}
Object.assign(root, pwaApi);
})(typeof globalThis === 'object' ? globalThis : this, typeof module === 'object' ? module : null);
