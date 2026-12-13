import { test, expect } from '@playwright/test';
import { sections } from './helpers';

for (const slug of ['about', 'projects', 'contact'] as const) {
    test(`plain ${slug} without trailing slash`, async ({ page }) => {
        await page.goto(slug, { waitUntil: 'domcontentloaded' });
        await expect(page.getByRole('heading', { level: 1 })).toHaveText(sections[slug][0]);
    });
    test(`plain ${slug}/`, async ({ page }) => {
        const response = await page.goto(slug + '/', { waitUntil: 'domcontentloaded' });
        expect(response?.status()).toBe(200);
        const main = page.getByRole('main');
        await expect(main.getByRole('heading', { level: 1 })).toHaveText(sections[slug][0]);
        await expect(main).toContainText(sections[slug][1]);
        if (slug === 'about') await expect(main.locator('#resume')).toContainText(sections.resume[1]);
    });
}

test('resume.pdf', async ({ page, request }) => {
    await page.goto('about/#resume');
    const link = page.locator('#resume a[href$="resume.pdf"]');
    await link.scrollIntoViewIfNeeded();
    await expect(link).toBeVisible();
    const pdf = await request.get('resume.pdf');
    expect(pdf.status()).toBe(200);
    expect(pdf.headers()['content-type']).toMatch(/^application\/pdf\b/i);
});

test('robots.txt', async ({ page }) => {
    const robots = await page.goto('robots.txt');
    expect(robots?.status()).toBe(200);
    const body = await robots!.text();
    expect(body).toMatch(/^User-agent:\s*\*/im);
    expect(body).toMatch(/^Sitemap:\s*https?:\/\/\S+\/sitemap\.xml/im);
});

test('sitemap.xml', async ({ page }) => {
    const sitemap = await page.goto('sitemap.xml');
    expect(sitemap?.status()).toBe(200);
    const body = await sitemap!.text();
    expect(body).toContain('<urlset');
    for (const slug of ['about', 'projects', 'contact'])
        expect(body).toContain(`/${slug}/</loc>`);
});

test('unknown path', async ({ page, request, baseURL }) => {
    // Vite preview rewrites HTML requests to index.html. Ask for the raw
    // status locally and verify its standalone error document separately.
    const local = ['localhost', '127.0.0.1'].includes(new URL(baseURL!).hostname);
    if (local) {
        const missing = await request.get('missing-e2e-page', { headers: { Accept: 'text/plain' } });
        expect(missing.status()).toBe(404);
    }
    const response = await page.goto(local ? '404.html' : 'missing-e2e-page');
    if (!local && response?.status() === 404) return;
    expect(response?.status()).toBe(200);
    expect(await response!.text()).toContain('<h1>Page not found</h1>');
});
