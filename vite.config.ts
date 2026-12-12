import { defineConfig } from 'vite';

export default defineConfig({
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
