import { expect, test, type Page } from '@playwright/test';
import { dismissIntro, expectReading, openHome, waitForBlock } from './helpers';

test.describe('portrait top bar', () => {
    test.skip(({ isMobile }) => !isMobile, 'Mobile portrait only');
    test.use({ viewport: { width: 390, height: 844 } });

    async function play(page: Page) {
        await page.tap('#unlock');
        await dismissIntro(page);
        // The black layer paints over the shared gray base color.
        await expect(page.locator('.scene')).toHaveCSS('background-image', /linear-gradient\(rgb\(0, 0, 0\), rgb\(0, 0, 0\)\)/);
    }

    test('slim fits one row and reuses face navigation', async ({ page }) => {
        await openHome(page);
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
        await expect(page).toHaveURL(/#projects$/);
    });

    test('play faces retain perspective at the starting camera distance', async ({ page }) => {
        await openHome(page);
        await page.tap('#topbar-button');
        await play(page);
        for (const move of [false, true]) {
            if (move) {
                await page.keyboard.press('ArrowRight');
                await expect(page.locator('#counters')).toContainText('Moves 1');
                await waitForBlock(page);
            }
            const faces = await page.locator('.face:not([hidden])').evaluateAll(nodes => nodes.map(node => {
                const transform = (node as HTMLElement).style.transform.split('matrix3d(')[1];
                const m = new DOMMatrix('matrix3d(' + transform);
                return { w: m.m44, perspective: Math.hypot(m.m14, m.m24) };
            }));
            expect(faces.length).toBeGreaterThan(1);
            for (const face of faces) {
                expect(face.w).toBeCloseTo(8);
                expect(face.perspective).toBeGreaterThan(0);
            }
        }
    });
});
