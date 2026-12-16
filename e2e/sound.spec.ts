import { expect, test } from '@playwright/test';
import { openHome, dismissIntro } from './helpers';

test('sound recovers on the first gesture after an interruption', async ({ page }) => {
    await page.addInitScript(() => {
        const contexts: Fake[] = [];
        class Fake extends EventTarget {
            state = 'running';
            attempts = 0;
            notes = 0;
            currentTime = 1;
            constructor() { super(); contexts.push(this); }
            resume() { this.attempts++; return new Promise(() => {}); }
            async close() { this.state = 'closed'; }
            createGain() {
                const param = { setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
                return { gain: param, frequency: param, connect(target: unknown) { return target; },
                    start: () => { this.notes++; }, stop() {} };
            }
            createOscillator() { return this.createGain(); }
        }
        Object.assign(window, { AudioContext: Fake, contexts });
    });
    await openHome(page);
    await page.click('#unlock');
    await dismissIntro(page);
    const sound = page.locator('#sound');
    await sound.click();
    await expect(sound).toHaveAccessibleName('Sound on');
    await page.evaluate(() => {
        let hidden = true;
        Object.defineProperties(document, {
            hidden: { get: () => hidden },
            visibilityState: { get: () => hidden ? 'hidden' : 'visible' },
        });
        document.dispatchEvent(new Event('visibilitychange'));
        const [ctx] = (window as unknown as { contexts: (EventTarget & { state: string })[] }).contexts;
        ctx.state = 'interrupted';
        ctx.dispatchEvent(new Event('statechange'));
        Object.assign(window, { showPage() {
            hidden = false;
            document.dispatchEvent(new Event('visibilitychange'));
            window.dispatchEvent(new Event('pageshow'));
            window.dispatchEvent(new Event('focus'));
            return (ctx as unknown as { attempts: number }).attempts;
        } });
    });
    await page.waitForTimeout(1100);
    expect(await page.evaluate(() => (window as unknown as { showPage(): number }).showPage())).toBeGreaterThan(0);
    await page.click('#help');
    await expect(page.locator('#hints')).toBeVisible();
    const latest = await page.evaluate(() => {
        const contexts = (window as unknown as { contexts: { state: string; notes: number }[] }).contexts;
        const { state, notes } = contexts[contexts.length - 1];
        return { state, notes };
    });
    expect(latest.state).toBe('running');
    expect(latest.notes).toBeGreaterThan(3); // Three ambient oscillators plus the tap.
    await expect(sound).toHaveAccessibleName('Sound on');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
});
