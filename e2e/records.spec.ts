import { expect, test, type Page } from '@playwright/test';
import { openFaces, chooseLevel, dismissIntro, openHome } from './helpers';

async function roll(page: Page, keys: string) {
    for (const key of keys) {
        await page.keyboard.press(key);
        await expect(page.locator('#d')).toHaveAttribute('aria-disabled', 'false');
    }
}

async function checkLayout(page: Page) {
    const counters = page.locator('#counters');
    await expect(counters).toBeInViewport({ ratio: 1 });
    await expect.poll(() => counters.evaluate(el => {
        const a = el.getBoundingClientRect();
        return [...document.querySelectorAll('#toolbar, #view, #controls, #objective, #feedback')]
            .filter(node => {
                const b = node.getBoundingClientRect();
                return b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
            }).map(node => node.id);
    })).toEqual([]);
}

test('only landed rolls count across falls, resets, blocked inputs and swaps', async ({ page, isMobile }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1', '15'));
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await page.locator('#grid button').first().click();
    await expect(page.locator('#intro')).toBeFocused();
    await page.keyboard.press('d');
    const counters = page.locator('#counters');
    await expect(counters).toHaveText('Moves 0 · Attempts 1');
    await checkLayout(page);
    // Dispatch in one task so the second input always arrives during the roll.
    await page.evaluate(() => {
        for (const key of ['d', 'w']) window.dispatchEvent(new KeyboardEvent('keydown', { key }));
    });
    await expect(counters).toHaveText('Moves 1 · Attempts 1');
    await roll(page, 's');
    await expect(counters).toHaveText('Moves 0 · Attempts 2');
    await page.click('#pause');
    await page.click('#reset');
    await expect(counters).toHaveText('Moves 0 · Attempts 3');
    await chooseLevel(page, 6);
    await roll(page, 'dd');
    await page.click('#swap');
    await expect(counters).toHaveText('Moves 2 · Attempts 1');
    if (isMobile) {
        for (const size of [{ width: 360, height: 640 }, { width: 640, height: 360 }]) {
            await page.setViewportSize(size);
            await checkLayout(page);
        }
    }
});

test('save on the winning roll, keep the best on replay and clear with progress', async ({ page }) => {
    const saved = () => page.evaluate(() => localStorage.getItem('portfolio-records-v2'));
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page);
    await roll(page, 'd');
    await page.click('#pause');
    await page.click('#reset');
    await roll(page, 'dw');
    await page.keyboard.press('d');
    const result = page.locator('#result');
    await expect(result).toHaveText('New best! 3 moves');
    await expect(result).toBeVisible();
    expect(await saved()).toBe('{"0":3}');
    await dismissIntro(page, 2);
    await page.click('#pause');
    await page.click('#levels');
    const first = page.locator('#grid button').first();
    await expect(page.locator('#bests strong')).toHaveText('Personal bests · 1 of 15');
    await expect(page.locator('#bests .earned')).toHaveText(['1']);
    await expect(first).toContainText('Best 3');
    await expect(first).toHaveAccessibleName(/Best 3/);
    await first.click();
    await dismissIntro(page);
    await roll(page, 'dadw');
    await page.keyboard.press('d');
    await expect(result).toHaveText('Cleared in 5 moves (best 3)');
    expect(await saved()).toBe('{"0":3}');
    await dismissIntro(page, 2);
    await page.click('#pause');
    await page.click('#reset');
    await page.click('#help');
    await page.click('#clear');
    await dismissIntro(page);
    await expect(page.locator('#counters')).toHaveText('Moves 0 · Attempts 1');
    expect(await saved()).toBe('{}');
    await page.click('#pause');
    await page.click('#levels');
    await expect(page.locator('#bests strong')).toHaveText('Personal bests · 0 of 15');
    await expect(first).not.toContainText('Best');
});

test('replay improves a best without moving Continue, which starts a fresh visit', async ({ page, isMobile }) => {
    if (isMobile) await page.setViewportSize({ width: 360, height: 640 });
    await page.addInitScript(() => {
        localStorage.setItem('portfolio-levels-v1', '5');
        localStorage.setItem('portfolio-records-v2', '{"0":5}');
    });
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page, 6);
    const counters = page.locator('#counters');
    await expect(counters).toHaveText('Moves 0 · Attempts 1');
    await chooseLevel(page, 1);
    await roll(page, 'dw');
    await page.keyboard.press('d');
    await expect(page.locator('#result')).toHaveText('New best! 3 moves');
    await dismissIntro(page, 2);
    await page.click('#pause');
    await page.click('#reset');
    await expect(counters).toHaveText('Moves 0 · Attempts 2');
    await page.click('#pause');
    await page.click('#levels');
    const resume = page.locator('#continue');
    await expect(resume).toHaveText('Continue — Level 6 · Twins');
    const badge = page.locator('#grid button').first().locator('small');
    await expect(badge).toHaveText('Best 3');
    await expect(badge).toBeInViewport({ ratio: 1 });
    await expect(resume).toBeInViewport({ ratio: 1 });
    expect(await resume.evaluate(el => el.getBoundingClientRect().bottom <=
        document.querySelector('#grid')!.getBoundingClientRect().top)).toBe(true);
    await resume.click();
    await dismissIntro(page, 6);
    await expect(counters).toHaveText('Moves 0 · Attempts 1');
});

test('personal best tiles follow saved scores independently of unlocked levels', async ({ page }) => {
    await page.addInitScript(() => {
        localStorage.setItem('portfolio-levels-v1', '15');
        if (!localStorage.getItem('portfolio-records-v2')) localStorage.setItem('portfolio-records-v2', '{"2":4,"9":14}');
    });
    await page.setViewportSize({ width: 320, height: 568 });
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    const tiles = page.locator('#bests .earned');
    await expect(tiles).toHaveText(['3', '10']);
    await expect(page.locator('#bests strong')).toHaveText('Personal bests · 2 of 15');
    await page.evaluate(() => localStorage.setItem('portfolio-records-v2',
        JSON.stringify(Object.fromEntries(Array.from({ length: 15 }, (_, i) => [i, 10])))));
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await expect(page.locator('#bests strong')).toHaveText('Full set! All 15 personal bests');
    await expect(tiles).toHaveCount(15);
    expect(await tiles.evaluateAll(nodes => nodes.every(n => n.scrollWidth <= n.clientWidth))).toBe(true);
});

test('desktop rail centers wrapped records and keeps feedback below the hint card', async ({ page, isMobile }) => {
    test.skip(isMobile);
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1', '15'));
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await page.locator('#grid button').nth(14).click();
    await dismissIntro(page, 15);
    await expect(page.locator('#objective')).toContainText('Level 15');
    await page.evaluate(() => {
        document.querySelector('#counters')!.textContent = 'Moves 12345 · Attempts 999 · Best 12345';
        document.querySelector('#feedback')!.textContent = 'Off the edge · Block reset';
    });
    for (const [width, height] of [[1440, 900], [850, 601]]) {
        await page.setViewportSize({ width, height });
        await checkLayout(page);
        const nav = (await page.locator('#jump').boundingBox())!;
        const card = (await page.locator('#level-info').boundingBox())!;
        const feedback = (await page.locator('#feedback').boundingBox())!;
        expect(Math.abs(card.x + card.width / 2 - nav.x - nav.width / 2)).toBeLessThan(1);
        expect(feedback.y).toBeGreaterThan(card.y + card.height);
        expect(feedback.y + feedback.height).toBeLessThan(height);
    }
});
