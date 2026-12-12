import { readFileSync, writeFileSync } from 'node:fs';
import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
    base: process.env.VITE_BASE || '/',
    plugins: [{
        name: 'portfolio-content',
        writeBundle({ dir }) {
            // Public files bypass Vite's HTML path rewriting.
            const base = process.env.VITE_BASE || '/';
            if (base !== '/') {
                const page = readFileSync('public/404.html', 'utf8');
                writeFileSync(`${dir}/404.html`, page.replaceAll('href="/', `href="${base}`));
            }
        },
        transformIndexHtml: {
            order: 'pre',
            handler(html) {
                if ((process.env.VITE_BASE || "/") !== "/" || /^(1|true)$/i.test(process.env.VITE_NOINDEX || "")) {
                    html = html.replace("</head>", '  <meta name="robots" content="noindex">\n</head>');
                }
                return html
                    .replace('<!-- header -->', () => readFileSync('header.html', 'utf8'))
                    .replace(/<!-- content:(about|resume|contact|projects) -->/g,
                        (_, slug) => readFileSync(`content/${slug}.html`, 'utf8'));
            },
        },
    }],
    test: { exclude: [...configDefaults.exclude, 'e2e/**'], setupFiles: ['./src/testSetup.ts'] },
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
