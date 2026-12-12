import { defineConfig } from 'vitest/config';

export default defineConfig({
    base: process.env.VITE_BASE || '/',
    test: { setupFiles: ['./src/testSetup.ts'] },
    // Preserve the relative WASM URL in development.
    optimizeDeps: { exclude: ['@babylonjs/havok'] },
    build: {
        rollupOptions: {
            output: {
                manualChunks(id) {
                    if (id.includes('/@babylonjs/havok/')) return 'havok';
                    if (id.includes('/@babylonjs/addons/')) return 'babylon-addons';
                    if (id.includes('/@babylonjs/core/')) return 'babylon-core';
                },
            },
        },
    },
});
