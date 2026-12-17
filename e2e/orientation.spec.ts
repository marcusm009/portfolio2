import { expect, test } from '@playwright/test';
import { openFaces, expectReading, expectUpright, openHome, sections, type Section } from './helpers';

for (const mode of ['camera', 'roll']) {
    test(`upright faces during ${mode} navigation and resize`, async ({ page }) => {
        expect(await openHome(page, '?transition=' + mode)).toBe('ready');
        async function check(slug: Section) {
            await expectReading(page, slug);
            await expectUpright(page, sections[slug][0]);
            const box = await page.locator('#page h2').first().boundingBox();
            expect(box!.width).toBeGreaterThan(box!.height);
        }
        await check('about');
        for (const slug of ['projects', 'resume', 'contact'] as const) {
            const button = page.locator(`#jump [data-face="${slug}"]`);
            await openFaces(page);
            await button.click();
            if (slug === 'contact') {
                await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
                await openFaces(page);
                await button.click();
            }
            await check(slug);
            if (slug === 'projects') {
                await page.locator('#page').evaluate(el => el.scrollTop = 120);
                const original = page.viewportSize()!;
                for (const size of [{ width: original.height, height: original.width }, original]) {
                    await page.setViewportSize(size);
                    await page.evaluate(() => new Promise(resolve =>
                        requestAnimationFrame(() => requestAnimationFrame(resolve))));
                    await check(slug);
                }
            }
        }
    });
}
