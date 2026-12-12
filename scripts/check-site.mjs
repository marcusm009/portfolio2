import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';

const base = process.env.VITE_BASE || '/';
const root = new URL(base, 'https://portfolio.test');
const pages = ['', 'about/', 'projects/', 'contact/'];
const read = path => readFileSync('dist/' + path + 'index.html', 'utf8');
const ids = html => [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
const contains = (html, value) => assert.ok(html.includes(value), 'Missing ' + value);
const destinations = ['about/', 'about/#resume', 'contact/', 'projects/'];
let checked = 0;

for (const path of pages) {
    const html = read(path);
    const names = ids(html);
    assert.equal(new Set(names).size, names.length, 'Duplicate IDs on /' + path);
    assert.equal(html.match(/<h1\b/gi)?.length, 1);
    assert.doesNotMatch(html, /<(iframe|form)\b/i);
    contains(html, 'href="#content"');
    if (!path) {
        const noScript = html.match(/<noscript>[\s\S]*?<\/noscript>/)?.[0];
        const fallback = html.match(/<article id="fallback"[^>]* hidden[^>]*>[\s\S]*?<\/article>\s*<\/main>/)?.[0];
        assert.ok(noScript && fallback, 'Missing noscript or hidden fallback');
        for (const dest of destinations) {
            for (const section of [noScript, fallback]) contains(section, 'href="' + base + dest + '"');
        }
        const visible = html.replace(noScript, '').replace(fallback, '');
        assert.doesNotMatch(visible, /<(header|nav|dl|ul|article)\b/i);
        assert.equal(visible.match(/<a\s/g)?.length, 2);
        contains(visible.split('<div class="scene" inert>')[0], 'id="plain" href="' + base + 'about/">Plain view</a>');
        contains(visible, '<div class="scene" inert>');
        contains(visible, 'id="jump"');
        contains(visible, 'id="page"');
        contains(visible, '<button id="unlock">Unlock</button>');
        contains(visible, 'id="transition"');
        for (const label of ['Camera', 'Roll']) {
            contains(visible, '<button data-mode="' + label.toLowerCase() + '">' + label + '</button>');
        }
        const net = visible.match(/<div id="jump"[^>]*>([\s\S]*?)<\/div>/)?.[1];
        assert.ok(net);
        assert.equal(net.match(/<button /g)?.length, 6);
        for (const label of ['About', 'Projects', 'Contact', 'Résumé', 'Top', 'Bottom']) {
            const slug = label === 'Résumé' ? 'resume' : label.toLowerCase();
            contains(net, '<button data-face="' + slug + '">' + label + '</button>');
        }
        for (const slug of ['about', 'resume', 'contact', 'projects']) {
            contains(visible, 'data-face="' + slug + '"');
            contains(fallback, 'id="section-' + slug + '"');
        }
    } else {
        const nav = html.match(/<nav\b[\s\S]*?<\/nav>/)?.[0];
        assert.ok(nav);
        for (const label of ['Home', 'About', 'Projects', 'Contact', 'Résumé', 'GitHub', 'LinkedIn']) {
            contains(nav, '>' + label + '</a>');
        }
        contains(html, 'href="' + base + '#' + path.slice(0, -1) + '">View in 3D</a>');
        if (path === 'about/') {
            contains(html, 'id="resume"');
            contains(html, 'href="' + base + '#resume">View in 3D</a>');
            contains(html.split('id="resume"')[1], 'href="' + base + 'resume.pdf"');
        }
    }
    for (const [, ref] of html.matchAll(/\s(?:href|src)=["']([^"']+)["']/g)) {
        const url = new URL(ref, new URL(path, root));
        if (url.origin !== root.origin) continue;
        assert.ok(url.pathname.startsWith(base), ref + ' escapes ' + base);
        const file = url.pathname.slice(base.length);
        const directory = url.pathname.endsWith('/');
        assert.ok(statSync('dist/' + file + (directory ? 'index.html' : '')).isFile(), ref);
        if (url.hash) {
            assert.ok(directory && ids(read(file)).includes(url.hash.slice(1)), ref);
        }
        checked++;
    }
}
console.log(`Passed 4 pages and ${checked} internal references under ${base}`);
