import { expect, test } from '@playwright/test';
import { openFaces, expectReading, openHome } from './helpers';

test('reading fills the viewport and navigation returns without moving the article', async ({ page, isMobile }) => {
    expect(await openHome(page)).toBe('ready');
    await expectReading(page, 'about');
    const reader = page.locator('#page');
    const header = () => page.locator('#toolbar').evaluate(el => el.getBoundingClientRect().bottom);
    const full = await header();
    if (isMobile) expect(full).toBe(52);
    else expect(full).toBeGreaterThan(115);
    const visible = () => reader.evaluate(el => {
        const rect = el.getBoundingClientRect();
        const divider = document.querySelector('#toolbar')!.getBoundingClientRect().bottom;
        return rect.bottom - Math.max(0, rect.top, divider);
    });
    const initial = await visible();
    async function scroll(top: number, expected: number) {
        const before = await reader.evaluate((el, y) => {
            el.scrollTop = y;
            return el.firstElementChild!.getBoundingClientRect().top;
        }, top);
        await expect.poll(header).toBeCloseTo(expected, 0);
        expect(await reader.evaluate(el => el.scrollTop)).toBe(top);
        expect(await reader.evaluate(el => el.firstElementChild!.getBoundingClientRect().top)).toBeCloseTo(before, 0);
    }
    await scroll(380, 0);
    expect(await visible()).toBeGreaterThan(initial + full - 1);
    expect(await reader.evaluate(el => el.contains(document.elementFromPoint(innerWidth / 2, 10)))).toBe(true);
    await scroll(350, full);
    await openFaces(page);
    await page.locator('[data-face=projects]').click();
    await expectReading(page, 'projects');
    await scroll(380, 0);
    await page.keyboard.press('Escape');
    await expect(page.locator(isMobile ? '#topbar-button' : '[data-face=projects]')).toBeFocused();
    await expect.poll(header).toBeCloseTo(full, 0);
    await openFaces(page);
    await page.locator('#unlock').click();
    await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
    await openFaces(page);
    await page.locator('[data-face=about]').click();
    await expectReading(page, 'about');
    await expect.poll(header).toBeCloseTo(full, 0);
    await scroll(0, full);
});

test('reduced motion and keyboard paging respect the visible reader', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await openHome(page)).toBe('ready');
    const reader = page.locator('#page');
    await reader.focus();
    const toolbar = page.locator('#toolbar');
    const full = await toolbar.evaluate(el => el.getBoundingClientRect().bottom);
    await page.keyboard.press('PageDown');
    await expect(toolbar).toHaveCSS('transition-duration', '0s');
    await expect.poll(() => toolbar.evaluate(el => el.getBoundingClientRect().bottom)).toBeCloseTo(0, 0);
    expect(await reader.evaluate(el => el.scrollTop)).toBeCloseTo((page.viewportSize()!.height - full) * .9, 0);
    await page.keyboard.press('Home');
    await expect.poll(() => toolbar.evaluate(el => el.getBoundingClientRect().bottom)).toBeCloseTo(full, 0);
    await expect(reader).toBeFocused();
});

test('About header fits the viewport with usable controls', async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 412, height: 838 });
    expect(await openHome(page)).toBe('ready');
    await expectReading(page, 'about');
    const height = await page.locator('#toolbar').evaluate(el => el.getBoundingClientRect().bottom);
    expect(height).toBeLessThanOrEqual(isMobile ? 132 : 160);
    const heading = page.locator('main > h1');
    await expect(heading).toBeInViewport({ ratio: 1 });
    await expect(heading).toHaveAccessibleName(/Marcus Mills, Software Engineer/);
    await expect(heading).toHaveText('Marcus Mills');
    await expect(page.locator('#jump')).not.toContainText(/Beat Level|unlock/i);
    await openFaces(page);
    const controls = page.locator('#jump button:visible');
    await expect(controls).toHaveText(['About', 'Projects', 'Résumé', 'Contact', 'Play']);
    for (const control of await controls.all()) {
        await expect(control).toBeInViewport({ ratio: 1 });
        const box = (await control.boundingBox())!;
        expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(40);
        await control.click({ trial: true });
    }
});
