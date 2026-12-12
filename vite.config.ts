import { readFileSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

export default defineConfig({
    base: process.env.VITE_BASE || '/',
    plugins: [{
        name: 'portfolio-content',
        transformIndexHtml: {
            order: 'pre',
            handler(html) {
                return html
                    .replace('<!-- header -->', () => readFileSync('header.html', 'utf8'))
                    .replace(/<!-- content:(about|resume|contact|projects) -->/g,
                        (_, slug) => readFileSync(`content/${slug}.html`, 'utf8'));
            },
        },
    }],
    test: { setupFiles: ['./src/testSetup.ts'] },
    // Preserve the relative WASM URL in development.
    optimizeDeps: { exclude: ['@babylonjs/havok'] },
    build: {
        rollupOptions: {
            input: {
                main: 'index.html',
                about: 'about/index.html',
                projects: 'projects/index.html',
                contact: 'contact/index.html',
            },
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
