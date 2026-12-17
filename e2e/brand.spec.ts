import { expect, test } from '@playwright/test';
import { openFaces, expectReading, openHome } from './helpers';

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
    await openFaces(page);
    await page.click('[data-face=projects]');
    await expectReading(page, 'projects');
    await brand.click();
    await expectReading(page, 'about');
    expect(await page.locator('#page').evaluate(el => el.scrollTop)).toBe(0);
});

test('header stays gray through every row gap down to the divider', async ({ page, isMobile }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1', '15'));
    expect(await openHome(page)).toBe('ready');
    await expectReading(page, 'about');
    const { width, height } = page.viewportSize()!;
    const sizes = [{ width, height }];
    if (isMobile) sizes.push({ width: height, height: width }, { width: 320, height: 568 });

    // Wide toolbars ignore pointer events, so enable hit testing in the gutter.
    await page.addStyleTag({ content: '#toolbar { pointer-events: auto }' });
    for (const size of sizes) {
        await page.setViewportSize(size);
        const backgrounds = await page.locator('#toolbar').evaluate(toolbar => {
            const style = getComputedStyle(toolbar);
            const divider = toolbar.getBoundingClientRect().bottom - parseFloat(style.borderBottomWidth);
            const samples = new Set<string>();
            // Scan through the brand, every row gap and the last pixel above the divider.
            for (let y = 0; y < Math.floor(divider); y++) {
                const layer = getComputedStyle(document.elementFromPoint(2, y)!);
                samples.add(layer.backgroundColor + ' ' + layer.backgroundImage);
            }
            return [...samples];
        });
        expect(backgrounds, JSON.stringify(size)).toEqual(['rgb(32, 32, 32) none']);
    }
});
