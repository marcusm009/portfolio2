import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';

import { checkRedirects } from './redirects.mjs';

const base = process.env.VITE_BASE || '/';
const root = new URL(base, 'https://portfolio.test');
const pages = ['', 'about/', 'projects/', 'contact/'];
const read = path => readFileSync('dist/' + path + 'index.html', 'utf8');
const ids = html => [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
const contains = (html, value) => assert.ok(html.includes(value), 'Missing ' + value);
const destinations = ['about/', 'about/#resume', 'contact/', 'projects/'];
const production = 'https://www.mmills.io/';
const noindex = base !== '/' || /^(1|true)$/i.test(process.env.VITE_NOINDEX || '');
const files = new Set(['robots.txt', 'sitemap.xml', 'resume.pdf', 'images/headshot.jpg']);
const titles = new Set();
const descriptions = new Set();
let checked = 0;

for (const path of pages) {
    const html = read(path);
    files.add(path);
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = html.match(/<meta name="description" content="([^"]+)">/)?.[1];
    assert.ok(title && description, path);
    titles.add(title);
    descriptions.add(description);
    contains(html, `<link rel="canonical" href="${production}${path}">`);
    contains(html, `<meta property="og:url" content="${production}${path}">`);
    contains(html, '<meta property="og:type" content="website">');
    contains(html, '<meta name="twitter:card" content="summary">');
    for (const prefix of ['property="og:', 'name="twitter:']) {
        contains(html, prefix + 'title" content="' + title + '"');
        contains(html, prefix + 'description" content="' + description + '"');
        contains(html, prefix + 'image" content="' + production + 'images/headshot.jpg"');
    }
    contains(html, 'rel="icon" type="image/png" sizes="32x32" href="' + base + 'favicon-32x32.png"');
    contains(html, 'rel="apple-touch-icon" sizes="180x180" href="' + base + 'apple-touch-icon.png"');
    assert.equal(html.includes('<meta name="robots" content="noindex">'), noindex, path);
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
        // The closed help dialog contains control definitions, hidden at startup.
        const visible = html.replace(noScript, '').replace(fallback, '')
            .replace(/<dialog id="hints" aria-labelledby="help-title">[\s\S]*?<\/dialog>/, '');
        assert.doesNotMatch(visible, /<(header|nav|dl|ul|article)\b/i);
        assert.equal(visible.match(/<a\s/g)?.length, 2);
        assert.doesNotMatch(html, /id="plain"|Plain view/i);
        assert.match(noScript, /#fallback\[hidden\]\s*\{\s*display:\s*block/);
        contains(visible, '<div class="scene" inert>');
        contains(visible, 'id="jump"');
        contains(visible, 'id="page"');
        contains(visible, '<button id="unlock">Play</button>');
        assert.doesNotMatch(html, /data-mode|id="transition"|>\s*(Camera|Roll)\s*<\/button>/i);
        const net = visible.match(/<div id="jump"[^>]*>([\s\S]*?)<\/div>/)?.[1];
        assert.ok(net);
        assert.equal(net.match(/<button data-face=/g)?.length, 4);
        assert.doesNotMatch(net, /id="progress"|Beat Level/i);
        assert.doesNotMatch(net, /id="sound"/); // Sound lives only in the Play toolbar.
        contains(visible, 'id="sound" aria-pressed="false" type="button" aria-label="Sound off"');
        for (const label of ['About', 'Projects', 'Contact', 'Résumé', 'Top', 'Bottom']) {
            const slug = label === 'Résumé' ? 'resume' : label.toLowerCase();
            const hidden = ['top', 'bottom'].includes(slug) ? ' hidden' : '';
            contains(net, '<button' + hidden + ' data-face="' + slug + '">' + label + '</button>');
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
        files.add(file);
        const directory = url.pathname.endsWith('/');
        assert.ok(statSync('dist/' + file + (directory ? 'index.html' : '')).isFile(), ref);
        if (url.hash) {
            assert.ok(directory && ids(read(file)).includes(url.hash.slice(1)), ref);
        }
        checked++;
    }
}
assert.equal(titles.size, pages.length);
assert.equal(descriptions.size, pages.length);
const dist = file => readFileSync('dist/' + file);
checkRedirects(dist('_redirects').toString());
assert.equal(dist('robots.txt').toString().trim(), 'User-agent: *\nAllow: /\nSitemap: ' + production + 'sitemap.xml');
const sitemap = dist('sitemap.xml').toString().replace(/>\s+</g, '><').trim();
assert.equal(sitemap, '<?xml version="1.0" encoding="UTF-8"?>' +
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    pages.map(path => `<url><loc>${production}${path}</loc></url>`).join('') + '</urlset>');
const missing = dist('404.html').toString();
assert.equal(missing.match(/<h1\b/g)?.length, 1);
for (const path of pages) contains(missing, 'href="' + base + path + '"');
assert.equal(dist('resume.pdf').subarray(0, 5).toString(), '%PDF-');
for (const name of ['favicon.png', 'apple-touch-icon.png']) {
    assert.equal(dist(name).readUInt32BE(), 0x89504e47);
}
for (const ext of ['js', 'css', 'wasm']) {
    const assets = readdirSync('dist/assets').filter(name => name.endsWith('.' + ext));
    assert.ok(assets.length, 'Missing ' + ext);
    for (const name of assets) files.add('assets/' + name);
}

// Compare with the same build so a soft 404 cannot pass as an asset.
const server = process.argv[2] && new URL(base, process.argv[2]);
async function request(path, status) {
    const response = await fetch(new URL(path, server), { redirect: 'manual', signal: AbortSignal.timeout(15000) });
    assert.equal(response.status, status, path);
    if (path.endsWith('.wasm')) assert.match(response.headers.get('content-type') || '', /^application\/wasm\b/i);
    return Buffer.from(await response.arrayBuffer());
}
for (const path of files) {
    const bytes = dist(pages.includes(path) ? path + 'index.html' : path);
    assert.ok(bytes.length, path);
    if (path.endsWith('.wasm')) assert.equal(bytes.readUInt32BE(), 0x0061736d);
    if (server) assert.ok(bytes.equals(await request(path, 200)), 'Unexpected response for ' + path);
}
if (server) assert.equal((await request('missing-release-check', 404)).toString(), missing);
console.log(`Passed 4 pages, ${checked} internal references and ${files.size} files under ${server || base}`);
