import { expect, test, type Page } from '@playwright/test';
import { dismissIntro, openHome } from './helpers';

type View = { alpha: number; beta: number; radius: number };
type State = View & { phase: string; target: View; due?: number };
const camera = (page: Page) => page.evaluate(() => (window as Window & { __camera?: State }).__camera!);
async function centered(page: Page) {
    await expect.poll(async () => {
        const { alpha, beta, radius, target, phase } = await camera(page);
        return phase === 'idle' && Math.abs(alpha-target.alpha) < .001 &&
            Math.abs(beta-target.beta) < .001 && Math.abs(radius-target.radius) < .001;
    }, { timeout: 6000 }).toBe(true);
}

for (const reduced of [false, true]) {
    test('orbit and idle return with reduced motion ' + reduced, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: reduced ? 'reduce' : 'no-preference' });
        await openHome(page);
        await page.click('#unlock');
        await dismissIntro(page);
        await centered(page);
        const { x, y, width, height } = (await page.locator('#renderCanvas').boundingBox())!;
        await page.mouse.move(x + width*.25, y + height*.25);
        await page.mouse.down();
        await page.mouse.move(x + width*.25 + 85, y + height*.25, { steps: 5 });
        await page.mouse.up();
        await expect.poll(async () => Math.abs((await camera(page)).alpha - Math.PI)).toBeGreaterThan(.15);
        const away = await camera(page);
        expect(away.phase).toBe('waiting');
        await page.keyboard.press('d');
        await expect(page.locator('#counters')).toContainText('Moves 1');
        expect((await camera(page)).due).toBe(away.due);
        if (reduced) {
            const phase = await page.waitForFunction(() => {
                const state = (window as Window & { __camera?: State }).__camera!;
                return state.phase !== 'waiting' && state.phase;
            }, undefined, { timeout: 5000 });
            expect(await phase.jsonValue()).toBe('idle');
        } else {
            await page.waitForFunction(() => {
                const state = (window as Window & { __camera?: State }).__camera!;
                return state.phase === 'returning' && performance.now() - state.due! > 100;
            }, undefined, { timeout: 5000 });
            await page.keyboard.down('ArrowDown');
            const interrupted = await camera(page);
            expect(interrupted.phase).toBe('waiting');
            expect(Math.abs(interrupted.alpha - Math.PI)).toBeGreaterThan(.05);
            await expect.poll(async () => (await camera(page)).beta).toBeGreaterThan(interrupted.beta + .01);
            await page.keyboard.up('ArrowDown');
        }
        await centered(page);
    });
}
