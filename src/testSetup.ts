// Let Babylon use its in-memory fallback without invoking Node's file-backed getter.
Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: undefined,
});
