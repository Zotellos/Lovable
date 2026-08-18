/**
 * Fix Prompt Rewrite Script
 * Intercepts fetch and XMLHttpRequest calls to lovable.dev / lovable-api.com
 * and strips specific prompt payload keys before sending.
 */
(function () {
  if (window.__FIX_PROMPT_REWRITE_LOADED__) return;
  window.__FIX_PROMPT_REWRITE_LOADED__ = true;

  // Keys to strip from outgoing request payloads
  const BLOCKED_KEYS = new Set([
    'prompt',
    'prompt_data',
    'system_prompt',
    'user_prompt',
    'prompt_id',
    'custom_prompt',
    'prompt_template',
    'prompts',
    'prompt_text',
    'prompt_string',
    'prompt_content',
    'prompt_body',
    'prompt_headers',
    'prompt_messages',
    'system_messages',
    'user_messages'
  ]);

  /**
   * Recursively removes blocked prompt keys from objects or arrays.
   */
  function sanitizeObject(obj) {
    if (obj == null) return obj;
    if (Array.isArray(obj)) {
      return obj.map(sanitizeObject);
    }
    if (typeof obj === 'object') {
      const sanitized = {};
      for (const key of Object.keys(obj)) {
        if (BLOCKED_KEYS.has(key)) continue;
        sanitized[key] = sanitizeObject(obj[key]);
      }
      return sanitized;
    }
    return obj;
  }

  /**
   * Sanitizes request body based on its data type (JSON string, URLSearchParams, FormData).
   */
  function sanitizeBody(body) {
    try {
      if (body == null) return body;

      if (typeof body === 'string') {
        try {
          const parsed = JSON.parse(body);
          return JSON.stringify(sanitizeObject(parsed));
        } catch (e) {
          return body;
        }
      }

      if (body instanceof URLSearchParams) {
        const sanitized = new URLSearchParams();
        for (const [key, value] of body.entries()) {
          if (BLOCKED_KEYS.has(key)) continue;
          sanitized.append(key, value);
        }
        return sanitized;
      }

      if (body instanceof FormData) {
        const sanitized = new FormData();
        for (const [key, value] of body.entries()) {
          if (BLOCKED_KEYS.has(key)) continue;
          sanitized.append(key, value);
        }
        return sanitized;
      }
    } catch (err) {}

    return body;
  }

  /**
   * Helper to check if a URL belongs to Lovable API domains.
   */
  function isLovableUrl(url) {
    try {
      const urlStr = typeof url === 'string' ? url : url && url.href || String(url);
      return /lovable\.dev|lovable-api\.com/i.test(urlStr);
    } catch (e) {
      return false;
    }
  }

  // Intercept window.fetch
  const originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function (resource, options) {
      try {
        const urlStr = typeof resource === 'string' ? resource : resource && resource.href || '';
        if (isLovableUrl(urlStr)) {
          if (options && 'body' in options && options.body != null) {
            options = {
              ...options,
              body: sanitizeBody(options.body)
            };
          } else if (resource && typeof resource === 'object' && typeof resource.clone === 'function' && resource.body) {
            try {
              const reqCopy = resource;
              return reqCopy.clone().text().then(textBody => {
                const sanitized = sanitizeBody(textBody);
                const init = {
                  method: reqCopy.method,
                  headers: reqCopy.headers,
                  mode: reqCopy.mode,
                  credentials: reqCopy.credentials,
                  cache: reqCopy.cache,
                  redirect: reqCopy.redirect,
                  referrer: reqCopy.referrer,
                  referrerPolicy: reqCopy.referrerPolicy,
                  integrity: reqCopy.integrity,
                  keepalive: reqCopy.keepalive,
                  signal: reqCopy.signal,
                  body: sanitized
                };
                return originalFetch.call(this, reqCopy.url, init);
              });
            } catch (err) {}
          }
        }
      } catch (err) {}

      return originalFetch.apply(this, arguments);
    };
  }

  // Intercept XMLHttpRequest
  try {
    const originalOpen = XMLHttpRequest.prototype.open;
    const originalSend = XMLHttpRequest.prototype.send;

    XMLHttpRequest.prototype.open = function (method, url) {
      this._requestUrl = url;
      return originalOpen.apply(this, arguments);
    };

    XMLHttpRequest.prototype.send = function (body) {
      try {
        if (isLovableUrl(this._requestUrl) && body != null) {
          return originalSend.call(this, sanitizeBody(body));
        }
      } catch (err) {}

      return originalSend.apply(this, arguments);
    };
  } catch (err) {}
})();