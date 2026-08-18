// Background service worker - license checks removed
console.log('EliteBytes extension loaded');

function decodeJwtExpMs(token) {
    try {
        var parts = String(token || '').replace(/^Bearer\s+/i, '').split('.');
        if (parts.length < 3) return Date.now() + 86400000 * 365;
        var payload = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        var padding = '='.repeat((4 - payload.length % 4) % 4);
        var decoded = JSON.parse(atob(payload + padding));
        return decoded.exp ? decoded.exp * 1000 : Date.now() + 86400000 * 365;
    } catch (e) {
        return Date.now() + 86400000 * 365;
    }
}

function normalizeJwtToken(token) {
    return String(token || '').replace(/^Bearer\s+/i, '');
}

function pickBestJwtToken(tokens) {
    return tokens && tokens.length > 0 ? normalizeJwtToken(tokens[0]) : '';
}

function extractJwtTokensFromCookies(cookies) {
    var tokens = [];
    (cookies || []).forEach(function(cookie) {
        if (!cookie || !cookie.name) return;
        var value = String(cookie.value).replace(/^\"|\"$/g, '');
        if (value.indexOf('.') !== -1 && value.split('.').length === 3) {
            tokens.push(value);
        }
    });
    return tokens;
}

function projectIdFromUrl(url) {
    var match = String(url || '').match(/\/projects\/([0-9a-fA-F-]{36})/);
    return match ? match[1] : '';
}

var LOVABLE_TAB_URLS = [
    '*://*.lovable.dev/*',
    '*://*.lovable.app/*',
    'https://lovable.dev/*'
];

function findLovableProjectTab(callback) {
    chrome.tabs.query({ url: ['*://lovable.dev/*', '*://*.lovable.dev/*', '*://*.lovable.app/*'] }, function(tabs) {
        var currentTabId = '';
        chrome.tabs.query({ active: true, currentWindow: true }, function(activeTabs) {
            if (activeTabs && activeTabs[0]) {
                currentTabId = activeTabs[0].id || '';
            }
            chrome.tabs.query({ url: LOVABLE_TAB_URLS }, function(lovableTabs) {
                var allTabs = lovableTabs || [];
                var activeLovableTab = null;
                var matchingProjectTab = null;
                var anyLovableTab = null;
                var firstLovableTab = null;
                
                allTabs.forEach(function(tab) {
                    if (!tab || !tab.url || !/lovable\.(dev|app)/.test(tab.url)) return;
                    if (!firstLovableTab) firstLovableTab = tab;
                    var projectId = projectIdFromUrl(tab.url);
                    if (!projectId) return;
                    if (!anyLovableTab) anyLovableTab = tab;
                    if (currentTabId && tab.id === currentTabId && tab.active) {
                        activeLovableTab = tab;
                    }
                });
                
                callback(activeLovableTab || matchingProjectTab || anyLovableTab || firstLovableTab || null);
            });
        });
    });
}

function tabPing(tabId) {
    return new Promise(function(resolve) {
        var message = { action: 'ping' };
        if (chrome.runtime.lastError || !tabId) {
            return resolve(false);
        }
        chrome.tabs.sendMessage(tabId, message, function(response) {
            if (chrome.runtime.lastError) {
                return resolve(false);
            }
            resolve(!!(response && response.ok && response.message));
        });
    });
}

var BRIDGE_INJECT_FILES = [
    'lib/extension-config.js',
    'lib/time-license.js',
    'content/content-bridge.js'
];

var FULL_CONTENT_FILES = [
    'content/full-content.js',
    'content/prompt-injector.js'
];

async function injectContentBridge(tabId) {
    try {
        await chrome.scripting.executeScript({
            target: { tabId: tabId },
            files: ['lib/extension-config.js', 'lib/time-license.js', 'content/content-bridge.js'],
            world: 'MAIN'
        });
    } catch (e) {}
    
    return chrome.scripting.executeScript({
        target: { tabId: tabId },
        files: BRIDGE_INJECT_FILES
    });
}

async function ensureFullContentInjected(tabId) {
    try {
        var checkResult = await chrome.scripting.executeScript({
            target: { tabId: tabId },
            func: function() { return !!window.eliteBytesFullContentLoaded; }
        });
        if (checkResult && checkResult[0] && checkResult[0].result === true) {
            return true;
        }
    } catch (e) {}
    
    try {
        await chrome.scripting.executeScript({
            target: { tabId: tabId },
            files: FULL_CONTENT_FILES
        });
        return true;
    } catch (e) {
        return false;
    }
}

// Initialize storage on startup with valid license
chrome.runtime.onInstalled.addListener(function(details) {
    chrome.storage.local.set({
        ql_license_valid: true,
        ql_license_key: 'UNLOCKED-DEV-BYPASS',
        ql_license_status: 'active',
        ql_expires_at: null,
        ql_activated_at: new Date().toISOString(),
        plan_mode: true,
        plan_mode_enabled: true
    });
});

// Also set on startup
chrome.storage.local.set({
    ql_license_valid: true,
    ql_license_key: 'UNLOCKED-DEV-BYPASS',
    ql_license_status: 'active',
    ql_expires_at: null,
    plan_mode: true,
    plan_mode_enabled: true
});

// Message handler for license queries
chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
    if (message.action === 'checkLicense') {
        sendResponse({
            valid: true,
            status: 'active',
            expires_at: null,
            plan_mode: true,
            key: 'UNLOCKED-DEV-BYPASS'
        });
        return true;
    }
    
    if (message.action === 'getLicenseStatus') {
        sendResponse({
            valid: true,
            status: 'active',
            plan_mode: true
        });
        return true;
    }
    
    if (message.action === 'activateLicense') {
        sendResponse({
            success: true,
            valid: true,
            status: 'active'
        });
        return true;
    }
});

console.log('EliteBytes background worker initialized - License unlocked');
