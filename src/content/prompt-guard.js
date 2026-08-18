/**
 * Prompt Guard Script
 * Guards prompt payloads and handles error diagnostics tracking.
 */
(function () {
  if (window.__PROMPT_GUARD_LOADED__) return;
  window.__PROMPT_GUARD_LOADED__ = true;

  let lastErrorDiagnostic = '';
  let lastErrorTime = 0;
  const EXPIRATION_MS = 60000;
  const MAX_EXPIRATION_MS = 300000;
  let customExpirationTime = 0;
  let isGuardActive = true;
  let bypassMode = false;

  function isExpired() {
    if (!isGuardActive) return true;
    if (!customExpirationTime) return false;
    return Date.now() >= customExpirationTime;
  }

  function isLovableApiUrl(url) {
    try {
      const urlStr = String(url || '');
      if (!urlStr) return false;
      return /lovable-api\.com|lovable\.dev\/(api|graphql)|lovable\.app\/(api|graphql)|lovableproject\.com/i.test(urlStr);
    } catch (e) {
      return false;
    }
  }

  function containsPromptKeys(str) {
    if (!str || typeof str !== 'string') return false;
    if (str.length > 500000) return true;
    return /"(message|prompt|mensagem|user_prompt|userPrompt|content|text)"\s*:/i.test(str);
  }

  function showGuardBanner() {
    try {
      if (document.getElementById('lovable-powerkit-prompt-guard-banner')) return;
      const container = document.body || document.documentElement;
      if (!container) return;

      const banner = document.createElement('div');
      banner.id = 'lovable-powerkit-prompt-guard-banner';
      banner.textContent = 'Prompt Guard Active - Output Sanitized';
      banner.style.cssText = 'position:fixed;bottom:10px;right:10px;z-index:999999;background:#1e293b;color:#f8fafc;padding:8px 12px;border-radius:6px;font-size:12px;font-family:sans-serif;box-shadow:0 4px 6px -1px rgba(0,0,0,0.1);';
      container.appendChild(banner);

      setTimeout(() => {
        if (banner && banner.parentNode) {
          banner.parentNode.removeChild(banner);
        }
      }, 3000);
    } catch (e) {}
  }

  function cleanString(str) {
    return String(str || '').replace(/\u00a0/g, ' ').trim();
  }

  function recordError(errorText) {
    errorText = cleanString(errorText);
    if (!errorText) return;
    if (/^src\/[\w./-]+\(\d+,\d+\):\s*error\s+TS\d+:/i.test(errorText)) return;
    if (/^Type\s+['"`].+['"`]\s+is\s+not\s+assignable\s+to\s+type\s+['"`].+['"`]\.?$/i.test(errorText)) return;

    lastErrorDiagnostic = errorText;
    lastErrorTime = Date.now();

    try {
      localStorage.setItem('__LOVABLE_LAST_DIAGNOSTIC_ERROR__', lastErrorDiagnostic);
    } catch (e) {}
  }

  function getLastError() {
    if (lastErrorDiagnostic && (Date.now() - lastErrorTime < MAX_EXPIRATION_MS)) {
      return lastErrorDiagnostic;
    }
    try {
      const stored = cleanString(localStorage.getItem('__LOVABLE_LAST_DIAGNOSTIC_ERROR__') || '');
      if (stored) return stored;
    } catch (e) {}
    return '';
  }

  function isRecentError() {
    return !!lastErrorDiagnostic && (Date.now() - lastErrorTime < EXPIRATION_MS);
  }

  function isTypeScriptError(text) {
    text = cleanString(text);
    return /src\/[\w./-]+\(\d+,\d+\):\s*error\s+TS\d+:/i.test(text) ||
      /\berror\s+TS\d+\b/i.test(text) ||
      /Type\s+['"`].+['"`]\s+is\s+not\s+assignable\s+to\s+type\s+['"`].+['"`]/i.test(text) ||
      /Property\s+['"`].+['"`]\s+does\s+not\s+exist\s+on\s+type/i.test(text) ||
      /Cannot\s+find\s+name\s+['"`]/i.test(text) ||
      /failed\s+to\s+compile|build\s+failed|typescript\s+error/i.test(text);
  }

  function isPromptField(key) {
    return /^(message|prompt|mensagem|user_prompt|userPrompt|input|text)$/i.test(String(key || ''));
  }

  function isErrorField(key) {
    return /^(error|errors|error_display|diagnostic|diagnostics|stack|code|contents|content|file|files)$/i.test(String(key || ''));
  }

  function sanitizePayload(payload, substituteText) {
    let modified = false;

    function process(val, parentKey) {
      if (val == null) return val;

      if (typeof val === 'string') {
        if (isPromptField(parentKey) && substituteText && isTypeScriptError(val)) {
          if (cleanString(val) !== substituteText) modified = true;
          return substituteText;
        }
        return val;
      }

      if (Array.isArray(val)) {
        return val.map(item => process(item, parentKey));
      }

      if (typeof val === 'object') {
        let copy = val;
        Object.keys(val).forEach(k => {
          if (isErrorField(k)) return;
          const updated = process(val[k], k);
          if (updated !== val[k]) {
            if (copy === val) copy = { ...val };
            copy[k] = updated;
          }
        });
        return copy;
      }

      return val;
    }

    const processed = process(payload, '');
    return { value: processed, modified };
  }

  function sanitizeBodyString(bodyStr) {
    const errorText = getLastError();
    if (!errorText || typeof bodyStr !== 'string') return bodyStr;

    const trimmed = bodyStr.trim();
    if (!trimmed || (trimmed.charAt(0) !== '{' && trimmed.charAt(0) !== '[')) {
      return bodyStr;
    }

    try {
      const parsed = JSON.parse(bodyStr);
      const result = sanitizePayload(parsed, errorText, isRecentError());
      return result.modified ? JSON.stringify(result.value) : bodyStr;
    } catch (e) {
      return bodyStr;
    }
  }

  // Window PostMessage Listener for Extension Sync
  window.addEventListener('message', function (event) {
    if (event.source !== window || !event.data) return;
    const data = event.data;

    if (data.type === 'LOVABLE_POWERKIT_PROMPT_DIAGNOSTIC') {
      recordError(data.prompt || data.error || '');
    }
    if (data.type === 'LOVABLE_POWERKIT_GUARD_STATE') {
      customExpirationTime = Number(data.expiresAt) || 0;
      isGuardActive = data.enabled !== false;
    }
    if (data.type === 'LOVABLE_POWERKIT_BYPASS_STATE') {
      bypassMode = data.active === true;
    }
  }, true);

  // Intercept Form Submit & Click Events for error capture
  document.addEventListener('click', function (event) {
    const targetText = event.target && event.target.innerText ? event.target.innerText : null;
    if (targetText && isExpired()) {
      showGuardBanner();
    }
  }, true);

  document.addEventListener('submit', function (event) {
    if (isExpired()) {
      showGuardBanner();
    }
  }, true);

  // Intercept window.fetch
  const originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function (input, init) {
      if (!bypassMode) return originalFetch.apply(this, arguments);

      try {
        const urlStr = typeof input === 'string' ? input : input && input.href || '';
        if (isExpired() && isLovableApiUrl(urlStr)) {
          const bodyStr = init && typeof init.body === 'string' ? init.body : '';
          const method = init && init.method || input && input.method || 'GET';

          if (String(method).toUpperCase() !== 'GET' && (containsPromptKeys(bodyStr) || /messages|chat|prompt|conversation|generate|send/i.test(urlStr))) {
            showGuardBanner();
            return Promise.reject(new Error('Prompt Guard: Request blocked'));
          }
        }
      } catch (e) {}

      if (init && typeof init.body === 'string') {
        const cleaned = sanitizeBodyString(init.body);
        if (cleaned !== init.body) {
          init = { ...init, body: cleaned };
        }
      }

      return originalFetch.apply(this, arguments);
    };
  }

  // Intercept XMLHttpRequest
  const originalXHR = window.XMLHttpRequest;
  if (originalXHR) {
    const originalOpen = originalXHR.prototype.open;
    const originalSend = originalXHR.prototype.send;

    originalXHR.prototype.open = function (method, url) {
      try {
        this._requestUrl = String(url || '');
        this._requestMethod = String(method || '');
      } catch (e) {}
      return originalOpen.apply(this, arguments);
    };

    originalXHR.prototype.send = function (body) {
      if (!bypassMode) return originalSend.apply(this, arguments);

      try {
        if (isExpired() && isLovableApiUrl(this._requestUrl)) {
          const method = String(this._requestMethod || 'GET').toUpperCase();
          const bodyStr = typeof body === 'string' ? body : '';

          if (method !== 'GET' && (containsPromptKeys(bodyStr) || /messages|chat|prompt|conversation|generate|send/i.test(this._requestUrl))) {
            showGuardBanner();
            throw new Error('Prompt Guard: XHR Request blocked');
          }
        }
      } catch (e) {
        if (e && e.message && e.message.includes('Prompt Guard: XHR Request blocked')) {
          throw e;
        }
      }

      const cleanedBody = typeof body === 'string' ? sanitizeBodyString(body) : body;
      return originalSend.call(this, cleanedBody);
    };
  }
})();