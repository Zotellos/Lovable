// Sidepanel templates - license UI removed, main content always shown
(function() {
    'use strict';
    
    // License validation always returns valid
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
    
    // Template functions that bypass license checks
    window.renderMainContent = function() {
        return '<div class="main-content" style="display:block!important;visibility:visible!important;opacity:1!important;">' +
               '<div id="sp-body" style="display:block!important;">' +
               '<!-- Main application content loaded -->' +
               '</div>' +
               '</div>';
    };
    
    // Force show main content on load
    function forceShowMainContent() {
        // Hide loading/activation screens
        var selectors = [
            '.loading', '.spinner', '.license-check', '#loading-screen',
            '.loading-spinner', '.activation-form', '.license-form',
            '#license-input', '.license-input-container', '#activate-btn',
            '.license-expired', '.license-invalid'
        ];
        
        selectors.forEach(function(selector) {
            var elements = document.querySelectorAll(selector);
            elements.forEach(function(el) {
                el.style.display = 'none';
                el.style.visibility = 'hidden';
            });
        });
        
        // Show main content areas
        var mainSelectors = [
            '#sp-body', '.main-content', '.app-body', '#main-view',
            '.content-area', '.dashboard', '.app-container'
        ];
        
        mainSelectors.forEach(function(selector) {
            var elements = document.querySelectorAll(selector);
            elements.forEach(function(el) {
                el.style.display = 'block';
                el.style.visibility = 'visible';
                el.style.opacity = '1';
                el.classList.remove('hidden');
            });
        });
    }
    
    // Run immediately and on DOMContentLoaded
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', forceShowMainContent);
    } else {
        forceShowMainContent();
    }
    
    // Also use MutationObserver to catch dynamically added content
    var observer = new MutationObserver(function(mutations) {
        mutations.forEach(function(mutation) {
            mutation.addedNodes.forEach(function(node) {
                if (node.nodeType === 1) {
                    if (node.matches && node.matches('.loading, .spinner, .license-check')) {
                        node.style.display = 'none';
                    }
                    if (node.matches && node.matches('#sp-body, .main-content')) {
                        node.style.display = 'block';
                        node.style.visibility = 'visible';
                        node.style.opacity = '1';
                    }
                }
            });
        });
    });
    
    if (document.body) {
        observer.observe(document.body, { childList: true, subtree: true });
    } else {
        document.addEventListener('DOMContentLoaded', function() {
            observer.observe(document.body, { childList: true, subtree: true });
        });
    }
    
    console.log('EliteBytes templates initialized - License unlocked');
})();
