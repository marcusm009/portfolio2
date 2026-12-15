import { expect, test, type Page } from '@playwright/test';
import { dismissIntro, openHome, waitForBlock } from './helpers';

async function solve(page: Page, moves: string) {
    for (const [i, key] of [...moves].entries()) {
        await page.keyboard.press(key === ' ' ? 'Space' : key);
        if (i + 1 < moves.length) {
            await page.waitForFunction(() => document.querySelector('#d')?.getAttribute('aria-disabled') === 'false');
        }
    }
}

test('goal locks rolls, sinks the prism and accepts reset during and after descent', async ({ page }) => {
    await openHome(page);
    await page.click('#unlock');
    await dismissIntro(page);
    const faces = page.locator('.face:not([hidden])');
    const feedback = page.locator('#feedback');
    for (const midDrop of [true, false]) {
        // Observe the rendered frame in-page. Under CPU throttling several
        // driver round trips can outlast the entire descent.
        const sample = await page.evaluateHandle(midDrop => {
            const result = { locked: 0, message: '', reset: false };
            const observer = new MutationObserver(() => {
                const win = document.querySelector('#feedback.win');
                if (!win) return;
                const visible = [...document.querySelectorAll<HTMLElement>('.face:not([hidden])')];
                if (midDrop ? !visible.some(face => face.style.clipPath.includes('%')) : visible.length) return;
                observer.disconnect();
                result.locked = document.querySelectorAll('[data-roll][aria-disabled=true]').length;
                for (const key of ['w', ' ']) document.querySelector('#renderCanvas')!
                    .dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
                document.getElementById('a')!.click();
                result.message = win.textContent!;
                document.getElementById('pause')!.click();
                document.getElementById('reset')!.click();
                result.reset = true;
            });
            observer.observe(document.querySelector('#stage')!, { subtree: true, attributes: true });
            return result;
        }, midDrop);
        await solve(page, 'dwd');
        await page.waitForFunction(result => result.reset, sample, { timeout: 5000 });
        expect(await sample.jsonValue()).toEqual({
            locked: 4, message: midDrop ? 'Level 1 complete · Top unlocked!' : 'Level 1 complete', reset: true,
        });
        await sample.dispose();
        await waitForBlock(page);
        await expect(feedback).toHaveText('Block reset');
        await expect(faces.first()).toBeVisible();
        await expect(faces.first()).toHaveCSS('clip-path', 'none');
        await page.locator('#renderCanvas').focus();
    }
    await solve(page, 'dwd');
    await expect(feedback).toHaveText('Level 1 complete');
    await expect(faces).toHaveCount(0);
    // Hold beyond the entire 1.6s descent. The first frame after Resume
    // must still be on this level, with time left on the win message.
    await page.keyboard.press('p');
    await expect(page.locator('#pause-menu')).toBeVisible();
    await page.waitForTimeout(1800);
    await page.keyboard.press('p');
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await expect(feedback).toHaveText('Level 1 complete');
    await dismissIntro(page, 2);
    await waitForBlock(page);
});

test('reduced motion clears all fifteen boards and returns to the cleared catalog', async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHome(page);
    await page.click('#unlock');
    const paths = ['dwd', 'dwwdwwdd', 'dwddsd', 'dddd', 'ddwwssdd', 'ddddsssad',
        'wwssddddww', 'ddwwddssss', 'ddddaas d ssd', 'ddddaas ddd ssddd',
        'dddaww', 'aaddwwssdd', 'ddddwaaasaaww', 'ddddswaaw ddd wwddd', 'aaddwwssddwwssaaaassdddd'];
    for (const [index, path] of paths.entries()) {
        await dismissIntro(page, index + 1);
        await solve(page, path);
        const message = index === 0 ? 'Top unlocked!' : index === 1 ? 'Bottom unlocked!'
            : index === 14 ? 'All clear!' : 'Next level unlocked';
        await expect(page.locator('#feedback')).toHaveText(`Level ${index + 1} complete · ${message}`);
        await expect(page.locator('.face:not([hidden])')).toHaveCount(0, { timeout: 600 });
    }
    await expect(page.locator('#catalog')).toBeVisible();
    await expect(page.locator('#grid [aria-label$=cleared]')).toHaveCount(15);
    await page.keyboard.press('Escape');
    await waitForBlock(page);
});
