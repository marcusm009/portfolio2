import { expect, test } from '@playwright/test';
import { openFaces, dismissIntro, openHome, waitForRender } from './helpers';

test('Level 2 projections stop at the canvas edge', async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1', '1'));
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page, 2);
    await waitForRender(page);
    type Camera = { radius: number; orbit(a: number, b: number, r: number): void };
    await page.evaluate(mobile => {
        const camera = (window as Window & { __camera?: Camera }).__camera!;
        // Look along the start-to-goal diagonal on phones, across the left rail on desktop.
        if (mobile) camera.orbit(Math.atan2(3, -2.5), 1.1, 6.8);
        else camera.orbit(Math.PI, .48, 9);
    }, isMobile);
    await waitForRender(page);
    const stage = page.locator('#stage');
    await expect(stage).toHaveCSS('overflow', 'hidden');
    await expect(stage).toHaveCSS('clip-path', /^inset\(0/);
    const hits = await stage.evaluate((el, mobile) => {
        const canvas = el.querySelector('canvas')!.getBoundingClientRect();
        const points: [number, number][] = [];
        for (let offset = 5; offset < 100; offset += 4) {
            for (let along = 5; along < (mobile ? canvas.width : canvas.height); along += 4) {
                points.push(mobile ? [canvas.left + along, canvas.bottom + offset]
                    : [canvas.left - offset, canvas.top + along]);
            }
        }
        const count = () => points.filter(([x,y]) =>
            document.elementsFromPoint(x,y).some(node => node.closest('.face'))).length;
        const clipped = count();
        // Positive control at the same pose, restored before the next paint.
        const style = (el as HTMLElement).style;
        style.overflow = 'visible';
        style.clipPath = 'none';
        const exposed = count();
        style.removeProperty('overflow');
        style.removeProperty('clip-path');
        return { clipped, exposed };
    }, isMobile);
    expect(hits.exposed).toBeGreaterThan(10);
    expect(hits.clipped).toBe(0);

    // The old 3.3 limit let the camera pass behind the Level 2 start tile.
    await page.evaluate(() => (window as Window & { __camera?: Camera }).__camera!.orbit(Math.atan2(3, -2.5), 1.235, 3.3));
    await waitForRender(page);
    const radius = await page.evaluate(() => (window as Window & { __camera?: Camera }).__camera!.radius);
    expect(radius).toBeGreaterThan(Math.hypot(3, 3.5, 1.6));
    expect(radius).toBeLessThan(6.8);
});
