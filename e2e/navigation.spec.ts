import { expect, test } from '@playwright/test';
import { openFaces, dismissIntro, drag, expectReading, openHome } from './helpers';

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
    for (const slug of ['contact', 'resume', 'projects', 'about'] as const) {
        await page.keyboard.press('ArrowLeft');
        await expectReading(page, slug);
        await expect(page.locator('#page')).toBeFocused();
    }
    await page.keyboard.press('ArrowRight');
    await expectReading(page, 'projects');
    await openFaces(page);
    await page.locator('#unlock').click();
    await dismissIntro(page);
    await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
    await page.keyboard.press('ArrowRight');
    if (isMobile) await drag(page, 160, 0);
    await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
    await expect(page).toHaveURL(/#projects$/);
});

test('saved levels reveal only available pages in the wrap sequence', async ({ page, isMobile }) => {
    expect(await openHome(page, '#about')).toBe('ready');
    for (const count of [1, 2]) {
        await page.evaluate(n => localStorage.setItem('portfolio-levels-v1', String(n)), count);
        await page.reload();
        await expectReading(page, 'about');
        await openFaces(page);
        await expect(page.locator('[data-face=top]')).toBeVisible();
        await expect(page.locator('[data-face=bottom]')).toBeVisible({ visible: count === 2 });
        if (isMobile) await page.keyboard.press('Escape');
        const height = await page.locator('#toolbar').evaluate(el => el.getBoundingClientRect().bottom);
        expect(height).toBeLessThanOrEqual(page.viewportSize()!.width < 850 ? 132 : 201);
        await page.keyboard.press('ArrowLeft');
        await expect(page.locator('#page')).toHaveAttribute('aria-label', 'Top');
        await page.keyboard.press('ArrowLeft');
        await expect(page.locator('#page')).toHaveAttribute('aria-label', count === 1 ? 'Contact' : 'Bottom');
        for (const label of ['Top', 'About', 'Projects', 'Résumé', 'Contact', ...(count === 2 ? ['Bottom'] : []), 'Top', 'About']) {
            if (isMobile) await drag(page, -180, 0);
            else await page.keyboard.press('ArrowRight');
            await expect(page.locator('#page')).toHaveAttribute('aria-label', label);
        }
    }
});

test('vertical scrolling and repeated edge input stay on the article', async ({ page, isMobile, browserName }) => {
    expect(await openHome(page)).toBe('ready');
    const reader = page.locator('#page');
    await reader.focus();
    if (isMobile) {
        await drag(page, 12, -220);
        // Synthetic WebKit touches cannot trigger browser-native scrolling.
        if (browserName === 'webkit') {
            await expect(reader).toHaveCSS('touch-action', /pan-y/);
            await page.keyboard.press('PageDown');
        }
        await expect.poll(() => reader.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    }
    for (const bottom of [true, false]) {
        await page.keyboard.press(bottom ? 'End' : 'Home');
        await expect.poll(() => reader.evaluate((el, bottom) => bottom
            ? el.scrollHeight - el.clientHeight - el.scrollTop : el.scrollTop, bottom)).toBeLessThan(1);
        const delta = bottom ? 200 : -200;
        if (isMobile) await drag(page, 0, -delta);
        await page.mouse.move(200, 420);
        // Wheel dispatch can return before Chromium applies the scroll. Let
        // the edge input finish before Home or End moves to the opposite edge.
        const wheel = page.evaluate(() => new Promise<void>(resolve => {
            window.addEventListener('wheel', () => {
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
            }, { once: true, passive: true });
        }));
        if (browserName === 'webkit') await reader.dispatchEvent('wheel', { bubbles: true, deltaY: delta });
        else await page.mouse.wheel(0, delta);
        await wheel;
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
    await drag(page, -180, 10);
    await expectReading(page, 'projects');
    await page.locator('#page .preview').first().click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await drag(page, -180, 0);
    await page.keyboard.press('Escape');
    await expectReading(page, 'projects');
    await drag(page, 180, -10);
    await expectReading(page, 'about');
});

test('caps align with the leftmost About button in every menu state', async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 412, height: 838 });
    expect(await openHome(page, '#bottom')).toBe('ready');
    await expectReading(page, 'about');
    await expect(page).toHaveURL(/#about$/);
    const button = (slug: string) => page.locator(`[data-face="${slug}"]`);
    for (const state of ['locked', 'top', 'both', 'bottom']) {
        if (state === 'bottom') {
            // Level wins are cumulative. Isolate Bottom for the layout check.
            await button('top').evaluate(el => el.setAttribute('hidden', ''));
        } else if (state !== 'locked') {
            await page.evaluate(n => localStorage.setItem('portfolio-levels-v1', n), state === 'top' ? '1' : '2');
            await page.reload();
            await expectReading(page, 'about');
        }
        await openFaces(page);
        const about = (await button('about').boundingBox())!;
        if (isMobile) {
            const items = page.locator('#jump button:visible');
            await expect(items).toHaveCount(state === 'locked' ? 4 : state === 'both' ? 6 : 5);
            await expect(page.locator('#jump button:visible:not([data-face])')).toHaveCount(0);
            await expect(page.locator('#toolbar > #unlock')).toBeInViewport({ ratio: 1 });
            for (const item of await items.all()) await expect(item).toBeInViewport({ ratio: 1 });
            continue;
        }
        let previous = about;
        for (const slug of ['projects', 'resume', 'contact']) {
            const box = (await button(slug).boundingBox())!;
            expect(box.x).toBeGreaterThan(previous.x + previous.width);
            expect(box.y).toBe(about.y);
            previous = box;
        }
        for (const cap of ['top', 'bottom']) {
            const box = await button(cap).boundingBox();
            if (state !== 'both' && state !== cap) {
                expect(box).toBeNull();
                await expect(page.getByRole('button').and(button(cap))).toHaveCount(0);
                continue;
            }
            await button(cap).click({ trial: true });
            expect(Math.abs(box!.x + box!.width / 2 - about.x - about.width / 2)).toBeLessThan(3);
            if (cap === 'top') expect(box!.y + box!.height).toBeLessThan(about.y);
            else expect(box!.y).toBeGreaterThan(about.y + about.height);
        }
        await expect(page.locator('#sound')).toBeHidden();
        await expect(page.locator('#jump button:visible')).toHaveCount(state === 'locked' ? 5 : state === 'both' ? 7 : 6);
        const play = (await page.locator('#unlock').boundingBox())!;
        const start = state === 'both' || state === 'bottom' ? 'projects' : 'about';
        expect(play.x).toBeCloseTo((await button(start).boundingBox())!.x, 0);
        expect(play.x + play.width).toBeCloseTo(previous.x + previous.width, 0);
    }
});
