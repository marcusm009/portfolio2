import { expect, test } from '@playwright/test';
import { openFaces, openHome, dismissIntro } from './helpers';

test('sound recovers on the first gesture after an interruption', async ({ page }) => {
    await page.addInitScript(() => {
        const contexts: Fake[] = [];
        class Fake extends EventTarget {
            state = 'running';
            attempts = 0;
            notes = 0;
            loops = 0;
            currentTime = 1;
            constructor() { super(); contexts.push(this); }
            resume() { this.attempts++; return new Promise(() => {}); }
            async close() { this.state = 'closed'; }
            createBuffer(_: number, length: number) {
                const data = new Float32Array(length);
                return { getChannelData: () => data };
            }
            createGain() {
                const param = { setTargetAtTime() {}, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} };
                return { gain: param, frequency: param, connect(target: unknown) { return target; },
                    start: () => { this.notes++; }, stop() {} };
            }
            createBufferSource() {
                const source = { ...this.createGain(), loop: false, start: () => {
                    if (source.loop) this.loops++;
                    else this.notes++;
                } };
                return source;
            }
        }
        Object.assign(window, { AudioContext: Fake, contexts });
    });
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page);
    const sound = page.locator('#sound');
    await sound.click();
    await expect(sound).toHaveAccessibleName('Sound on');
    const metadata = await page.evaluate(() => {
        if (!('mediaSession' in navigator) || !('MediaMetadata' in window)) return false;
        const data = navigator.mediaSession.metadata;
        return [data?.title, data?.artist, ...Array.from(data?.artwork ?? [], image => image.src)];
    });
    if (metadata) expect(metadata).toEqual(['Marcus Mills', 'Red Shale',
        ...[192, 512].map(size => new URL(`android-chrome-${size}x${size}.png`, page.url()).href)]);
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
        const contexts = (window as unknown as { contexts: { state: string; loops: number; notes: number }[] }).contexts;
        const { state, notes, loops } = contexts[contexts.length - 1];
        return { state, notes, loops };
    });
    expect(latest.state).toBe('running');
    expect(latest.loops).toBe(1);
    expect(latest.notes).toBeGreaterThan(0);
    await expect(sound).toHaveAccessibleName('Sound on');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
});
