// Content script - license bypassed, all checks pass
(function() {
    'use strict';
    
    // Override license validation to always return valid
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
    
    // Initialize storage with valid license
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
    
    console.log('EliteBytes content script initialized - License unlocked');
})();
