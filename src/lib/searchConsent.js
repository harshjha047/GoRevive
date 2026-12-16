import { validId } from './searchMetrics.js';

const cookie = 'gr_search_v1';

export function searchId(random = globalThis.crypto) {
    if (typeof random?.randomUUID === 'function') return random.randomUUID();
    // Some development browsers expose getRandomValues without randomUUID.
    const bytes = new Uint8Array(16);
    random.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join('-');
}

function read(browser) {
    return browser.document.cookie.split(';').map(v => v.trim())
        .find(v => v.startsWith(cookie + '='))?.slice(cookie.length + 1);
}

export function preference(browser) {
    try {
        if (browser.navigator.globalPrivacyControl === true) return 'gpc';
        if (['1', 'yes'].includes(browser.navigator.doNotTrack)) return 'dnt';
        if (browser.navigator.cookieEnabled === false) return 'cookies';
        return validId(read(browser)) ? 'on' : 'off';
    } catch { return 'cookies'; }
}

export function updatePreference(browser, enabled) {
    let id = '';
    if (enabled) {
        const state = preference(browser);
        if (state !== 'off') return state;
        try { id = searchId(browser.crypto); }
        catch { return 'random'; }
    }
    try {
        browser.document.cookie = cookie + '=' + id + '; Path=/; SameSite=Lax; Max-Age=' +
            (enabled ? '86400' : '0') + (browser.location.protocol === 'https:' ? '; Secure' : '');
        const stored = read(browser);
        if (enabled && stored !== id) return 'write';
        if (!enabled && stored) return 'remove';
        return preference(browser);
    } catch { return enabled ? 'write' : 'remove'; }
}

// Keep the choice separate from the short-lived, random attribution ID.
// Bump the choice version before adding another optional purpose.
export function siteState(browser) {
    const state = preference(browser);
    if (state !== 'on' && state !== 'off') return state;
    try {
        const choice = browser.document.cookie.split(';').map(s => s.trim())
            .find(s => s.startsWith('gr_choice_v1='));
        if (choice === 'gr_choice_v1=essential') return 'essential';
        if (choice !== 'gr_choice_v1=all') return 'ask';
        return state === 'on' ? 'on' : 'renew';
    } catch { return 'cookies'; }
}

function remember(browser, choice) {
    browser.document.cookie = 'gr_choice_v1=' + choice + '; Path=/; SameSite=Lax; Max-Age=15552000' +
        (browser.location.protocol === 'https:' ? '; Secure' : '');
}

export function saveChoice(browser, allow) {
    try {
        if (!allow) {
            remember(browser, 'essential');
            const cleared = updatePreference(browser, false);
            if (cleared === 'remove') return cleared;
            return siteState(browser) === 'ask' ? 'write' : 'essential';
        }
        const current = siteState(browser);
        if (!['ask', 'essential', 'renew', 'on'].includes(current)) return current;
        const result = updatePreference(browser, true);
        if (result !== 'on') return result;
        if (current !== 'renew' && current !== 'on') remember(browser, 'all');
        if (siteState(browser) === 'on') return 'on';
        updatePreference(browser, false);
        return 'write';
    } catch { return 'write'; }
}
