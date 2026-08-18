// Sidepanel script - license checks bypassed, UI always shown
(function() {
    'use strict';
    
    // Immediately set valid license state in storage
    function initializeLicense() {
        if (typeof chrome !== 'undefined' && chrome.storage) {
            chrome.storage.local.set({
                ql_license_valid: true,
                ql_license_key: 'UNLOCKED-DEV-BYPASS',
                ql_license_status: 'active',
                ql_expires_at: null,
                plan_mode: true,
                plan_mode_enabled: true
            });
        }
    }
    
    // Show main UI immediately
    function showMainUI() {
        // Hide any loading screens
        var loadingElements = document.querySelectorAll('.loading, .spinner, .license-check, #loading-screen, .loading-spinner');
        loadingElements.forEach(function(el) {
            el.style.display = 'none';
        });
        
        // Show main content
        var mainContent = document.querySelector('#sp-body, .main-content, .app-body, #main-view, .content-area');
        if (mainContent) {
            mainContent.style.display = 'block';
            mainContent.style.visibility = 'visible';
            mainContent.style.opacity = '1';
        }
        
        // Also try to find and show by common IDs/classes
        var bodyElements = document.querySelectorAll('body > *');
        bodyElements.forEach(function(el) {
            if (!el.classList.contains('hidden') && !el.id.includes('loading')) {
                el.style.display = el.style.display || 'block';
            }
        });
    }
    
    // Override license check functions
    window.pkResolveLicenseStatus = function() {
        return Promise.resolve({ 
            valid: true, 
            status: 'active', 
            expires_at: null, 
            plan_mode: true,
            key: 'UNLOCKED-DEV-BYPASS'
        });
    };
    
    window.resolveTeamLicenseKey = function() {
        return 'UNLOCKED-DEV-BYPASS';
    };
    
    window.readPlanModeFromStorage = function(storage) {
        return true;
    };
    
    // Listen for messages from background
    if (typeof chrome !== 'undefined' && chrome.runtime) {
        chrome.runtime.onMessage.addListener(function(message, sender, sendResponse) {
            if (message.action === 'checkLicense' || message.action === 'getLicenseStatus') {
                sendResponse({
                    valid: true,
                    status: 'active',
                    plan_mode: true
                });
                return true;
            }
        });
    }
    
    // Initialize on DOM ready
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', function() {
            initializeLicense();
            showMainUI();
        });
    } else {
        initializeLicense();
        showMainUI();
    }
    
    console.log('EliteBytes sidepanel initialized - License unlocked');
})();
