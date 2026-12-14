import { expect, test } from '@playwright/test';
import { drag, expectReading, openHome } from './helpers';

test('Play keeps both resets together and at least 24px from the arrows', async ({ page, isMobile }) => {
    await openHome(page);
    await page.click('#unlock');
    await expect(page.locator('#reset')).toBeVisible();
    for (const [width, height] of isMobile ? [[412,838], [360,640], [375,667], [838,412]] : [[1440,900]]) {
        await page.setViewportSize({ width, height });
        const boxes = await page.locator('#view > button, #controls button:visible, #jump button:visible')
            .evaluateAll(nodes => nodes.map(node => ({ id: node.id, ...node.getBoundingClientRect().toJSON() })));
        const reset = boxes.find(b => b.id === 'reset')!;
        const home = boxes.find(b => b.id === 'home')!;
        expect(boxes.some(b => b.id === 'swipe')).toBe(isMobile);
        const [up, left, down] = ['w','a','s'].map(id => boxes.find(b => b.id === id)!);
        expect(down.left - left.right).toBe(isMobile ? 10 : 8);
        expect(down.top - up.bottom).toBe(isMobile ? 10 : 8);
        const stage = (await page.locator('#stage').boundingBox())!;
        for (const b of boxes.filter(b => ['w','a','s','d'].includes(b.id))) {
            expect([b.width, b.height]).toEqual(isMobile ? [56,56] : [46,44]);
            expect(Math.max(b.left - stage.x - stage.width, b.top - stage.y - stage.height)).toBeGreaterThanOrEqual(0);
        }
        expect(reset.top).toBe(home.top);
        expect(reset.left - home.right).toBeCloseTo(8);
        for (const [i, b] of boxes.entries()) {
            expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
            expect(Math.min(b.left, b.top, width - b.right, height - b.bottom)).toBeGreaterThanOrEqual(0);
            for (const other of boxes.slice(i + 1)) {
                expect(Math.max(other.left - b.right, b.left - other.right,
                    other.top - b.bottom, b.top - other.bottom)).toBeGreaterThanOrEqual(0);
            }
            if (['w','a','s','d'].includes(b.id)) expect(b.top - reset.bottom).toBeGreaterThanOrEqual(24);
        }
    }
});

test('locked swipes and taps solve the same board at home and after an orbit', async ({ page, isMobile }) => {
    test.skip(!isMobile);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHome(page);
    await page.tap('#unlock');
    const toggle = page.locator('#swipe');
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    // The visible faces' clip matrices encode both block pose and camera view.
    const projection = () => page.locator('.face:not([hidden])').evaluateAll(faces =>
        faces.map(face => (face as HTMLElement).style.transform));
    const ready = async () => {
        await expect(page.locator('#d')).toBeEnabled();
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    };
    await ready();
    const home = await projection();
    for (const rotated of [false, true]) {
        if (rotated) {
            await toggle.tap();
            await drag(page, -160, 0);
            // Allow Babylon's inertial orbit to reach the next quadrant.
            await page.evaluate(async () => {
                for (let i = 0; i < 35; i++) await new Promise(requestAnimationFrame);
            });
            expect(await projection()).not.toEqual(home);
        }
        await toggle.tap();
        await expect(toggle).toHaveAttribute('aria-pressed', 'true');
        await ready();
        const locked = await projection();
        await page.tap('#reset');
        await ready();
        expect(await projection()).toEqual(locked);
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
        for (const control of [toggle, page.locator('#d')]) {
            const { x, y } = (await control.boundingBox())!;
            await drag(page, 0, -125, false, { x: x + 28, y: y + 28 });
            await expect(toggle).toHaveAttribute('aria-pressed', 'true');
        }
        await drag(page, 90, 90);
        await drag(page, -100, 0, true);
        await ready();
        expect(await projection()).toEqual(locked);
        expect(await activity.evaluate(stop => stop())).toBe(false);
        await activity.dispose();
        const right = rotated ? [0, 100] : [100, 0];
        const up = rotated ? [100, 0] : [0, -100];
        await drag(page, right[0], right[1]);
        await ready();
        const moved = await projection();
        expect(moved).not.toEqual(locked);
        await page.tap('#reset');
        await ready();
        expect(await projection()).toEqual(locked);
        await page.tap(rotated ? '#s' : '#d');
        await ready();
        expect(await projection()).toEqual(moved);
        await drag(page, up[0], up[1]);
        await ready();
        await drag(page, right[0], right[1]);
        await ready();
        await expect(page.locator('#feedback')).toContainText('Level 1 complete', { timeout: 3000 });
        // Activate Reset Block independently of touch-to-click synthesis after
        // the winning swipe. Reset View only moves the camera.
        await page.locator('#reset').click();
        await expect.poll(projection, { timeout: 5000 }).toEqual(locked);
        await page.tap('#home');
        await expect.poll(projection, { timeout: 5000 }).toEqual(home);
    }
    await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
    await page.reload();
    await expectReading(page, 'about');
    await drag(page, -160, 0);
    await expectReading(page, 'projects');
    await page.tap('#unlock');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
});
