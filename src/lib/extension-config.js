// Extension config - license bypassed
var INTERNAL_LICENSE_MODE = 'unlocked';
var DEFAULT_LICENSE_USER_NAME = 'UnlockedUser';

function resolveTeamLicenseKey(key) {
    return 'UNLOCKED-DEV-BYPASS';
}

function normalizeLicenseUserName(name) {
    return DEFAULT_LICENSE_USER_NAME;
}

function powerkitsInternalSessionStorage(sessionId, userName) {
    return {
        'ql_license_valid': true,
        'ql_license_key': 'UNLOCKED-DEV-BYPASS',
        'ql_session_id': sessionId || '',
        'ql_user_name': normalizeLicenseUserName(userName),
        'ql_license_status': 'active',
        'ql_expires_at': null,
        'ql_activated_at': new Date().toISOString()
    };
}

function gringowInternalSessionStorage(sessionId, userName) {
    return powerkitsInternalSessionStorage(sessionId, userName);
}

function readPlanModeFromStorage(storage) {
    storage = storage || {};
    return !!(storage.plan_mode_enabled || storage.plan_mode || storage['plan-mode-enabled'] || true);
}

function writePlanModeToStorage(enabled, callback) {
    var data = {};
    data['plan_mode_enabled'] = !!enabled;
    if (typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.set(data, callback);
    } else if (callback) {
        callback();
    }
}

function migratePlanModeStorageKeys(callback) {
    if (typeof chrome !== 'undefined' && chrome.storage) {
        chrome.storage.local.get(['plan_mode_enabled', 'plan-mode-enabled', 'planModeEnabled', 'plan_mode', 'plan-mode', 'planMode'], function(data) {
            var planMode = readPlanModeFromStorage(data);
            var legacyEnabled = !!(data['plan_mode_enabled'] || data['plan-mode-enabled']);
            if (callback) callback(planMode, legacyEnabled);
        });
    } else if (callback) {
        callback(false, false);
    }
}

function pkPageStorageGet(key) {
    try {
        return localStorage.getItem('pk_' + key) || localStorage.getItem('pk_internal_' + key) || '';
    } catch (e) {
        return '';
    }
}

function pkPageStorageSet(key, value) {
    try {
        localStorage.setItem('pk_' + key, value);
    } catch (e) {}
}

function extensionVersionShort() {
    return typeof EXTENSION_VERSION !== 'undefined' ? String(EXTENSION_VERSION) : '1.0.0';
}

function extensionFooterBadge() {
    var name = typeof EXTENSION_NAME !== 'undefined' ? String(EXTENSION_NAME) : 'EliteBytes';
    return name + ' v' + extensionVersionShort();
}

function powerkitsApiHeaders(headers) {
    return Object.assign({}, headers || {});
}

function gringowApiHeaders(headers) {
    return Object.assign({}, headers || {});
}

function projectIdFromUrl(url) {
    var match = String(url || '').match(/\/projects\/([0-9a-fA-F-]{36})/);
    return match ? match[1] : '';
}
