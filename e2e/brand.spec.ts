import { expect, test } from '@playwright/test';
import { expectReading, openHome } from './helpers';

test('brand returns to About and all icon links serve images', async ({ page, request }) => {
    await openHome(page);
    await expectReading(page, 'about');
    const brand = page.locator('#brand');
    await expect(brand.locator('img')).toHaveAttribute('alt', 'Marcus Mills M logo');
    expect(await brand.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].some(font => font.family.includes('Zilla Slab Highlight') && font.status === 'loaded');
    })).toBe(true);
    async function checkImage(url: string) {
        const response = await request.get(url);
        expect(response.status(), url).toBe(200);
        expect(response.headers()['content-type'], url).toMatch(/^image\//);
    }
    for (const selector of ['[sizes="32x32"]', '[sizes="16x16"]', '[rel="shortcut icon"]',
        '[rel="apple-touch-icon"][sizes="180x180"]']) {
        await checkImage(await page.locator('head link' + selector).evaluate(link => (link as HTMLLinkElement).href));
    }
    const url = await page.locator('link[rel=manifest]').evaluate(link => (link as HTMLLinkElement).href);
    const manifest = await (await request.get(url)).json();
    expect(manifest.icons).toMatchObject([{ sizes: '192x192' }, { sizes: '512x512' }]);
    for (const icon of manifest.icons) await checkImage(new URL(icon.src, url).href);
    await page.click('[data-face=projects]');
    await expectReading(page, 'projects');
    await brand.click();
    await expectReading(page, 'about');
    expect(await page.locator('#page').evaluate(el => el.scrollTop)).toBe(0);
});
