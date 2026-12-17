import { expect, test, type Page } from '@playwright/test';
import { dismissIntro, expectReading, openHome } from './helpers';

test.describe('topbar preview', () => {
    test.skip(({ isMobile }) => !isMobile, 'Mobile portrait only');
    test.use({ viewport: { width: 390, height: 844 } });

    async function play(page: Page) {
        await page.tap('#unlock');
        await dismissIntro(page);
        // The black layer paints over the shared gray base color.
        await expect(page.locator('.scene')).toHaveCSS('background-image', /linear-gradient\(rgb\(0, 0, 0\), rgb\(0, 0, 0\)\)/);
    }

    test('default keeps the original header and stage', async ({ page }) => {
        await openHome(page);
        await expect(page.locator('#topbar-button')).toHaveCount(0);
        await play(page);
        expect((await page.locator('#toolbar').boundingBox())?.height).toBe(144);
        await expect(page.locator('#stage')).toHaveCSS('top', '218px');
    });

    test('slim fits one row and reuses face navigation', async ({ page }) => {
        await openHome(page, './?topbar=slim');
        const button = page.locator('#topbar-button');
        await button.tap();
        await expect(page.locator('#jump [aria-current]')).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(button).toBeFocused();
        await button.tap();
        await play(page);
        const bottoms = await page.locator('#brand, #toolbar, #view').evaluateAll(nodes =>
            nodes.map(node => node.getBoundingClientRect().bottom));
        expect(Math.max(...bottoms)).toBeLessThanOrEqual(52);
        await expect(page.locator('#stage')).toHaveCSS('top', '52px');
        await button.tap();
        await page.touchscreen.tap(12, 300);
        await expect(page.locator('#jump')).toBeHidden();
        await button.tap();
        await page.tap('[data-face=projects]');
        await expect(button).toHaveAttribute('aria-expanded', 'false');
        await expect(page.locator('#jump')).toBeHidden();
        await expectReading(page, 'projects');
        await expect(page).toHaveURL(/\?topbar=slim#projects$/);
    });

    test('toggle reclaims stage height and restores the controls', async ({ page }) => {
        await openHome(page, './?topbar=toggle');
        const button = page.locator('#topbar-button');
        const stage = page.locator('#stage');
        const height = () => stage.evaluate(node => node.clientHeight);
        await button.tap();
        await expect(page.locator('#toolbar')).toBeHidden();
        await expectReading(page, 'about');
        await button.tap();
        await play(page);
        const pixels = () => page.locator('canvas').evaluate((canvas: HTMLCanvasElement) => canvas.height);
        const original = await height();
        const buffer = await pixels();
        await button.tap();
        await expect(button).toHaveAccessibleName('Show top bar');
        await expect(page.locator('#view')).toBeHidden();
        await expect.poll(height).toBeGreaterThan(original + 200);
        await expect.poll(pixels).toBeGreaterThan(buffer + 200);
        await button.tap();
        await expect.poll(height).toBe(original);
        await expect.poll(pixels).toBe(buffer);
        await expect(page.locator('#brand')).toBeVisible();
        await expect(page.locator('#pause')).toBeVisible();
    });
});
