import { expect, test } from '@playwright/test';
import { openFaces, dismissIntro, drag, expectReading, openHome, waitForBlock, waitForRender } from './helpers';

test('Play keeps the toolbar in order and at least 24px from the arrows', async ({ page, isMobile }) => {
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page);
    await expect(page.locator('#pause')).toBeVisible();
    for (const [width, height] of isMobile ? [[412,838], [360,640], [375,667], [838,412], [393,852], [852,393], [320,568]] : [[1440,900]]) {
        await page.setViewportSize({ width, height });
        await expect(page.locator('#topbar-button')).toHaveCount(width < height ? 1 : 0);
        const boxes = await page.locator('#topbar-button, #view > button:visible, #controls button:visible, #jump button:visible')
            .evaluateAll(nodes => nodes.map(node => ({ id: node.id, ...node.getBoundingClientRect().toJSON() })));
        const sound = boxes.find(b => b.id === 'sound')!;
        for (const name of ['Menu', 'Sound off', 'Help']) {
            const button = page.getByRole('button', { name, exact: true });
            await expect(button).toHaveAttribute('title', name);
            await expect(button.locator('svg')).toBeVisible();
        }
        if (width < height) expect(new Set(boxes.filter(b => ['pause','sound','help'].includes(b.id)).map(b => b.top)).size).toBe(1);
        expect(boxes.some(b => b.id === 'swipe')).toBe(false);
        const [up, left, down] = ['w','a','s'].map(id => boxes.find(b => b.id === id)!);
        expect(down.left - left.right).toBe(isMobile ? 10 : 8);
        expect(down.top - up.bottom).toBe(isMobile ? 10 : 8);
        const stage = (await page.locator('#stage').boundingBox())!;
        for (const b of boxes.filter(b => ['w','a','s','d'].includes(b.id))) {
            expect([b.width, b.height]).toEqual(isMobile ? [56,56] : [46,44]);
            expect(Math.max(b.left - stage.x - stage.width, b.top - stage.y - stage.height)).toBeGreaterThanOrEqual(0);
        }
        for (const [i, b] of boxes.entries()) {
            expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
            expect(Math.min(b.left, b.top, width - b.right, height - b.bottom)).toBeGreaterThanOrEqual(0);
            for (const other of boxes.slice(i + 1)) {
                expect(Math.max(other.left - b.right, b.left - other.right,
                    other.top - b.bottom, b.top - other.bottom)).toBeGreaterThanOrEqual(0);
            }
            if (['w','a','s','d'].includes(b.id)) expect(b.top - sound.bottom).toBeGreaterThanOrEqual(24);
        }
    }
});

test('locked swipes and taps solve the same board at home and after an orbit', async ({ page, isMobile }) => {
    test.skip(!isMobile);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHome(page);
    await openFaces(page);
    await page.tap('#unlock');
    await dismissIntro(page);
    const toggle = page.locator('#swipe');
    async function toggleSwipe() {
        await page.click('#pause');
        await toggle.click();
        await page.click('#resume-game');
    }
    // Swipe is initialized before the transition to Play enables the controls.
    await expect(toggle).toBeEnabled();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    // The visible faces' clip matrices encode both block pose and camera view.
    const projection = () => page.locator('.face:not([hidden])').evaluateAll(faces =>
        faces.map(face => (face as HTMLElement).style.transform));
    await waitForRender(page);
    const home = await projection();
    // Keep touch coverage before the first drag. After dragging, activate
    // resets independently of Chromium synthesizing a click from a tap.
    async function resetBlock(expected: string[], tap = false) {
        await page.click('#pause');
        const reset = page.locator('#reset');
        if (tap) await reset.tap();
        else await reset.click();
        await expect(page.locator('#feedback')).toHaveText('Block reset');
        await waitForBlock(page);
        await expect.poll(projection, { timeout: 5000 }).toEqual(expected);
    }
    for (const rotated of [false, true]) {
        if (rotated) {
            await toggleSwipe();
            if (page.context().browser()?.browserType().name() === 'webkit') {
                // Synthetic touch events do not generate Babylon pointer events.
                await page.mouse.move(290, 290);
                await page.mouse.down();
                await page.mouse.move(130, 290, { steps: 6 });
                await page.mouse.up();
            } else await drag(page, -160, 0);
            // Allow Babylon's inertial orbit to reach the next quadrant.
            await page.evaluate(async () => {
                for (let i = 0; i < 35; i++) await new Promise(requestAnimationFrame);
            });
            expect(await projection()).not.toEqual(home);
        }
        await toggleSwipe();
        await expect(toggle).toHaveAttribute('aria-pressed', 'true');
        await waitForRender(page);
        const locked = await projection();
        await resetBlock(locked, !rotated);
        // A bad move can fall and recover in two frames under reduced motion.
        // Observe the roll gate so even a recovered move fails this check.
        const activity = await page.locator('#d').evaluateHandle(button => {
            let changed = false;
            const observer = new MutationObserver(() => { changed = true; });
            observer.observe(button, { attributeFilter: ['aria-disabled'] });
            return () => {
                observer.disconnect();
                return changed;
            };
        });
        for (const control of [page.locator('#sound'), page.locator('#d')]) {
            const { x, y } = (await control.boundingBox())!;
            await drag(page, 0, -125, false, { x: x + 28, y: y + 28 });
            await expect(toggle).toHaveAttribute('aria-pressed', 'true');
        }
        await drag(page, 90, 90);
        await drag(page, -100, 0, true);
        await waitForBlock(page);
        expect(await projection()).toEqual(locked);
        expect(await activity.evaluate(stop => stop())).toBe(false);
        await activity.dispose();
        const right = rotated ? [0, 100] : [100, 0];
        const up = rotated ? [100, 0] : [0, -100];
        await drag(page, right[0], right[1]);
        await waitForBlock(page);
        const moved = await projection();
        expect(moved).not.toEqual(locked);
        await resetBlock(locked);
        await page.click(rotated ? '#s' : '#d');
        await waitForBlock(page);
        expect(await projection()).toEqual(moved);
        await drag(page, up[0], up[1]);
        await waitForBlock(page);
        await drag(page, right[0], right[1]);
        await expect(page.locator('#feedback')).toContainText('Level 1 complete', { timeout: 3000 });
        await resetBlock(locked);
        if (rotated) await toggleSwipe();
        await waitForBlock(page);
        await expect.poll(projection, { timeout: 5000 }).toEqual(home);
    }
    await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
    await toggleSwipe();
    await page.reload();
    await expectReading(page, 'about');
    await drag(page, -160, 0);
    await expectReading(page, 'projects');
    // The first Play activation covers touch. Check persistence after the
    // reader drag independently of Chromium synthesizing a click from a tap.
    await openFaces(page);
    await page.locator('#unlock').click();
    await dismissIntro(page, 2);
    await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
    await page.click('#pause');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
});

for (const surface of ['canvas', 'lower HUD', 'wide landscape']) {
    test('swipe from ' + surface, async ({ page, isMobile }) => {
        test.skip(!isMobile);
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await openHome(page);
        await openFaces(page);
        await page.click('#unlock');
        await dismissIntro(page);
        await page.tap('#pause');
        await page.tap('#swipe');
        await page.tap('#resume-game');
        if (surface === 'wide landscape') await page.setViewportSize({ width: 852, height: 393 });
        await waitForRender(page);
        const stage = (await page.locator('#stage').boundingBox())!;
        const from = surface === 'lower HUD' ? { x: 50, y: stage.y + stage.height + 45 }
            : { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 };
        console.log(surface, await page.evaluate(({ x,y }) => document.elementFromPoint(x,y)?.outerHTML.slice(0,70), from));
        await drag(page, 90, 0, false, from);
        await expect(page.locator('#d')).toHaveAttribute('aria-disabled', 'false', { timeout: 3000 });
        await waitForBlock(page);
    });
}

test('Play keeps the canvas outline hidden for automatic, keyboard and pointer focus', async ({ page, isMobile }) => {
    await openHome(page);
    const activate = isMobile ? 'tap' : 'click';
    await openFaces(page);
    await page.locator('#unlock')[activate]();
    const canvas = page.locator('#renderCanvas');
    // Let the intro time out without any keyboard input.
    await expect(canvas).toBeFocused();
    await expect(canvas).toHaveCSS('outline-style', 'none');
    const { width, height } = page.viewportSize()!;
    for (const size of [{ width, height }, { width: height, height: width }]) {
        await page.setViewportSize(size);
        await waitForRender(page);
        await canvas.press('d');
        await expect(canvas).toHaveCSS('outline-style', 'none');
        for (const selector of ['#stage', '.scene']) {
            const container = page.locator(selector);
            await expect(container).toHaveCSS('outline-style', 'none');
            await expect(container).toHaveCSS('box-shadow', 'none');
            await expect(container).toHaveCSS('border-width', '0px');
        }
        await canvas[activate]({ position: { x: 20, y: 20 } });
        await expect(canvas).toHaveCSS('outline-style', 'none');
    }
});
