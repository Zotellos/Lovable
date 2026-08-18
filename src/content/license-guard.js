/**
 * License Guard Script
 * Manages team license validation, bypass token generation, and header injection.
 */
(function () {
  const CACHE_TTL_MS = 300000;
  let cachedState = {
    at: 0,
    allowed: false,
    bypassToken: null
  };

  function parseExpiration(data) {
    let exp = data && data.bypass_token_exp ? Number(data.bypass_token_exp) || 0 : 0;
    if (!exp && data && data.expires_at) {
      const parsed = new Date(data.expires_at).getTime();
      if (!isNaN(parsed)) exp = parsed;
    }
    return exp;
  }

  function formatBypassToken(expTime) {
    return 'l:' + (expTime || 0);
  }

  function isValidBypassToken(token) {
    if (!token) return false;
    const tokenStr = String(token || '');
    if (tokenStr.indexOf('l:') === 0) {
      const exp = Number(tokenStr.slice(2)) || 0;
      return !exp || exp > Date.now();
    }
    return tokenStr.length > 0;
  }

  function updateGlobalLicenseState(token, expTime) {
    if (!token || !isValidBypassToken(token)) {
      window.__LOVABLE_LICENSE_KEY__ = null;
      return;
    }
    cachedState.bypassToken = token;
    window.__LOVABLE_LICENSE_KEY__ = token;

    try {
      const payload = {
        'x-license-key': token,
        'x-license-expiration': expTime != null ? expTime : null
      };
      chrome.storage.local.set(payload);
    } catch (e) {}
  }

  function getApiBaseUrl() {
    return typeof POWERKITS_API_BASE !== 'undefined'
      ? POWERKITS_API_BASE
      : 'https://api.powerkits.dev';
  }

  function getApiKey() {
    return typeof POWERKITS_API_KEY !== 'undefined'
      ? POWERKITS_API_KEY
      : '';
  }

  function getApiHeaders(customHeaders) {
    const baseHeaders = typeof powerkitsApiHeaders === 'function'
      ? powerkitsApiHeaders({ 'Content-Type': 'application/json' })
      : {
          'apikey': getApiKey(),
          'Content-Type': 'application/json'
        };
    return Object.assign({}, baseHeaders, customHeaders || {});
  }

  function sendBackgroundRequest(url, options) {
    options = options || {};
    return new Promise((resolve, reject) => {
      const payload = {
        action: 'backgroundFetch',
        url: url,
        method: options.method || 'GET',
        headers: options.headers || {},
        body: options.body || null
      };
      chrome.runtime.sendMessage(payload, response => {
        if (chrome.runtime.lastError) {
          return reject(new Error(chrome.runtime.lastError.message));
        }
        if (!response) {
          return reject(new Error('No response received from background script extension.'));
        }
        if (!response.ok) {
          const errMsg = (response.data && (response.data.message || response.data.error || response.data.details)) ||
            (response.text && response.text) ||
            ('HTTP request failed (' + response.status + ')');
          return reject(new Error(errMsg));
        }
        resolve(response.json || {});
      });
    });
  }

  function resetStateCache() {
    cachedState = {
      at: 0,
      allowed: false,
      bypassToken: null
    };
  }

  function getStoredStorageKeys() {
    return new Promise(resolve => {
      chrome.storage.local.get([
        'x-license-key',
        'x-license-expiration',
        'x-session-id',
        'x-device-id',
        'x-license-status'
      ], result => {
        resolve(result || {});
      });
    });
  }

  function getHardwareFingerprintPromise() {
    if (typeof getHardwareFingerprint === 'function') {
      return getHardwareFingerprint();
    }
    return Promise.resolve('');
  }

  function checkLicenseActive(storageData) {
    if (typeof INTERNAL_LICENSE_MODE !== 'undefined' && INTERNAL_LICENSE_MODE) {
      return true;
    }
    if (!storageData || !storageData['x-license-key']) return false;
    if (typeof resolveTeamLicenseKey !== 'function') return false;
    if (!resolveTeamLicenseKey(storageData['x-license-key'])) return false;

    const expTime = parseExpiration(storageData);
    if (expTime && expTime <= Date.now()) return false;
    return true;
  }

  function clearLicenseStorage() {
    resetStateCache();
    if (typeof window.setPowerkitLicenseState === 'function') {
      window.setPowerkitLicenseState(false);
    }
    return new Promise(resolve => {
      chrome.storage.local.remove([
        'x-license-key',
        'x-license-expiration',
        'x-session-id',
        'x-device-id',
        'x-license-status'
      ], () => {
        window.__LOVABLE_LICENSE_KEY__ = null;
        resetStateCache();
        resolve();
      });
    });
  }

  function validateValidationResponse(resp, count) {
    if (!resp || resp.expired) {
      return { allowed: false, count: 0 };
    }
    if (typeof INTERNAL_LICENSE_MODE !== 'undefined' && INTERNAL_LICENSE_MODE) {
      return { allowed: false, count: 0 };
    }
    if (resp.status === 'valid') {
      count = (count || 0) + 1;
      if (count < 3) {
        return { allowed: false, count };
      }
    }
    return {
      allowed: true,
      count: count || 0,
      message: resp.message || 'License active',
      status: resp.status || null
    };
  }

  function fetchOrGetLicenseState(forceRefresh) {
    if (typeof INTERNAL_LICENSE_MODE !== 'undefined' && INTERNAL_LICENSE_MODE) {
      return Promise.resolve({ allowed: true });
    }
    const now = Date.now();
    if (!forceRefresh && cachedState.allowed && (now - cachedState.at < CACHE_TTL_MS)) {
      return Promise.resolve({
        allowed: true,
        cached: true,
        bypass_token: cachedState.bypassToken || window.__LOVABLE_LICENSE_KEY__ || null
      });
    }

    return getStoredStorageKeys().then(storageData => {
      if (!checkLicenseActive(storageData)) {
        return clearLicenseStorage().then(() => {
          throw new Error('License check failed: invalid or expired license key.');
        });
      }

      const expTime = parseExpiration(storageData);
      const bypassToken = formatBypassToken(expTime);
      cachedState = {
        at: Date.now(),
        allowed: true,
        bypassToken: bypassToken
      };
      updateGlobalLicenseState(bypassToken, expTime || null);

      return {
        allowed: true,
        local: true,
        bypass_token: bypassToken,
        bypass_token_exp: expTime || null,
        expires_at: expTime ? new Date(expTime).toISOString() : (storageData['x-license-expiration'] || null)
      };
    });
  }

  function attachLicenseHeaders(headers) {
    return getStoredStorageKeys().then(storageData => {
      if (!checkLicenseActive(storageData)) {
        throw new Error('License check failed: invalid or expired license key.');
      }
      return getHardwareFingerprintPromise().then(deviceId => {
        return fetchOrGetLicenseState(false).then(() => {
          return Object.assign({}, headers || {}, {
            'x-license-key': resolveTeamLicenseKey(storageData['x-license-key']),
            'x-session-id': storageData['x-session-id'] || '',
            'x-device-id': deviceId || ''
          });
        });
      });
    });
  }

  // Export functions to global scope
  window.resetTeamLicenseState = resetStateCache;
  window.validateTeamLicenseBypass = isValidBypassToken;
  window.getOrFetchTeamLicenseState = fetchOrGetLicenseState;
  window.ensureTeamLicenseStateActive = function () {
    return fetchOrGetLicenseState(true);
  };
  window.clearTeamLicenseStorage = clearLicenseStorage;
  window.applyTeamLicenseValidation = validateValidationResponse;
  window.attachTeamLicenseHeaders = attachLicenseHeaders;
  window.isTeamLicenseActive = checkLicenseActive;
})();