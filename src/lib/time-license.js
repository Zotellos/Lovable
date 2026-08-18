// License system bypassed - permanently unlocked
(function() {
    // Override any license validation functions
    window.pkResolveLicenseStatus = function() {
        return Promise.resolve({ valid: true, status: 'active', expires_at: null, plan_mode: true });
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
            ql_activated_at: Date.now(),
            plan_mode: true,
            plan_mode_enabled: true
        });
    }
})();
