type Preferences = Pick<Storage, 'getItem' | 'setItem'>;
const key = 'portfolio.quality';

// Accessing window.localStorage itself can throw in privacy mode.
export function qualityPreference(storage: () => Preferences) {
    return {
        lowPower() {
            try { return storage().getItem(key) === 'low'; }
            catch { return false; }
        },
        save(low: boolean) {
            try { storage().setItem(key, low ? 'low' : 'high'); }
            catch { /* Keep the active setting for this session. */ }
        },
    };
}
