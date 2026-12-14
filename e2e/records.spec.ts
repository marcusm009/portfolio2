import { expect, test, type Page } from '@playwright/test';
import { chooseLevel, dismissIntro, openHome } from './helpers';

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
        return [...document.querySelectorAll('#toolbar, #view, #controls, #objective, #feedback, #explored')]
            .filter(node => {
                const b = node.getBoundingClientRect();
                return b.width && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
            }).map(node => node.id);
    })).toEqual([]);
}

test('only landed rolls count across falls, resets, blocked inputs and swaps', async ({ page, isMobile }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1', '10'));
    await openHome(page);
    await page.click('#unlock');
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
    const saved = () => page.evaluate(() => localStorage.getItem('portfolio-records-v1'));
    await openHome(page);
    await page.click('#unlock');
    await dismissIntro(page);
    await roll(page, 'd');
    await page.click('#reset');
    await roll(page, 'dw');
    await page.keyboard.press('d');
    const result = page.locator('#result');
    await expect(result).toHaveText('New best! 3 moves');
    await expect(result).toBeVisible();
    expect(await saved()).toBe('{"0":3}');
    await dismissIntro(page, 2);
    await page.click('#levels');
    const first = page.locator('#grid button').first();
    await expect(first).toContainText('Best 3');
    await expect(first).toHaveAccessibleName(/Best 3/);
    await first.click();
    await dismissIntro(page);
    await roll(page, 'dadw');
    await page.keyboard.press('d');
    await expect(result).toHaveText('Cleared in 5 moves (best 3)');
    expect(await saved()).toBe('{"0":3}');
    await dismissIntro(page, 2);
    await page.click('#reset');
    await page.click('#help');
    await page.click('#clear');
    await dismissIntro(page);
    await expect(page.locator('#counters')).toHaveText('Moves 0 · Attempts 1');
    expect(await saved()).toBe('{}');
    await page.click('#levels');
    await expect(first).not.toContainText('Best');
});
