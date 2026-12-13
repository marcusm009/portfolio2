import { expect, test, type Page } from '@playwright/test';
import { expectReading, openHome } from './helpers';

async function drag(page: Page, dx: number, dy: number, multi = false) {
    const session = await page.context().newCDPSession(page);
    const { width, height } = page.viewportSize()!;
    for (let i = 0; i <= 6; i++) {
        const x = width / 2 + dx * (i / 6 - .5);
        const y = height * .6 + dy * (i / 6 - .5);
        await session.send('Input.dispatchTouchEvent', {
            type: i ? 'touchMove' : 'touchStart',
            touchPoints: multi ? [{ x, y }, { x, y: y + 60 }] : [{ x, y }],
        });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
}

test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
});

test('arrows wrap in menu order and respect editing, modifiers and Play', async ({ page, isMobile }) => {
    expect(await openHome(page, '#top')).toBe('ready');
    await expectReading(page, 'about');
    for (const tag of ['input', 'textarea', 'select', 'div']) {
        await page.evaluate(tag => {
            const el = document.createElement(tag);
            if (tag === 'div') el.contentEditable = 'true';
            document.body.append(el);
            el.focus();
        }, tag);
        await page.keyboard.press('ArrowRight');
        await expectReading(page, 'about');
        await page.evaluate(() => document.activeElement!.remove());
    }
    await page.locator('#page').focus();
    for (const modifier of ['Shift', 'Control', 'Meta']) {
        await page.keyboard.press(modifier + '+ArrowRight');
        await expectReading(page, 'about');
    }
    for (const slug of ['projects', 'contact', 'resume', 'about'] as const) {
        await page.keyboard.press('ArrowLeft');
        await expectReading(page, slug);
        await expect(page.locator('#page')).toBeFocused();
    }
    await page.keyboard.press('ArrowRight');
    await expectReading(page, 'resume');
    await page.locator('[data-face=projects]').click();
    await expectReading(page, 'projects');
    await page.locator('#unlock').click();
    await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
    await page.keyboard.press('ArrowRight');
    if (isMobile) await drag(page, 160, 0);
    await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
    await expect(page).toHaveURL(/#projects$/);
});

test('saved levels reveal only available pages in the wrap sequence', async ({ page }) => {
    expect(await openHome(page, '#projects')).toBe('ready');
    for (const count of [1, 2]) {
        await page.evaluate(n => localStorage.setItem('portfolio-levels-v1', String(n)), count);
        await page.reload();
        await expectReading(page, 'projects');
        await expect(page.locator('[data-face=top]')).toBeVisible();
        await expect(page.locator('[data-face=bottom]')).toBeVisible({ visible: count === 2 });
        const height = await page.locator('#toolbar').evaluate(el => el.getBoundingClientRect().bottom);
        expect(height).toBeLessThanOrEqual(page.viewportSize()!.width < 850 ? 132 : 201);
        await page.keyboard.press('ArrowLeft');
        await expect(page.locator('#page')).toHaveAttribute('aria-label', 'Top');
        await page.keyboard.press('ArrowLeft');
        await expect(page.locator('#page')).toHaveAttribute('aria-label', count === 1 ? 'Contact' : 'Bottom');
        await page.locator('[data-face=projects]').click();
        await expectReading(page, 'projects');
    }
});

test('vertical scrolling and repeated edge input stay on the article', async ({ page, isMobile }) => {
    expect(await openHome(page)).toBe('ready');
    const reader = page.locator('#page');
    await reader.focus();
    if (isMobile) {
        await drag(page, 12, -220);
        await expect.poll(() => reader.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    }
    for (const bottom of [true, false]) {
        await page.keyboard.press(bottom ? 'End' : 'Home');
        await expect.poll(() => reader.evaluate((el, bottom) => bottom
            ? el.scrollHeight - el.clientHeight - el.scrollTop : el.scrollTop, bottom)).toBeLessThan(1);
        const delta = bottom ? 200 : -200;
        if (isMobile) await drag(page, 0, -delta);
        await page.mouse.move(200, 420);
        await page.mouse.wheel(0, delta);
        await page.keyboard.press(bottom ? 'PageDown' : 'PageUp');
        await page.keyboard.press(bottom ? 'Space' : 'Shift+Space');
        await expectReading(page, 'about');
    }
});

test('horizontal swipes change pages and ignore multiple fingers and the gallery', async ({ page, isMobile }) => {
    if (!isMobile) {
        const session = await page.context().newCDPSession(page);
        await session.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 2 });
    }
    expect(await openHome(page)).toBe('ready');
    await drag(page, -180, 0, true);
    await expectReading(page, 'about');
    await drag(page, 180, 10);
    await expectReading(page, 'projects');
    await page.locator('#page .preview').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await drag(page, -180, 0);
    await page.keyboard.press('Escape');
    await expectReading(page, 'projects');
    await drag(page, -180, -10);
    await expectReading(page, 'about');
});
