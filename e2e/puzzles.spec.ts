import { solve } from '../src/solver';
import { expect, test } from '@playwright/test';
import { dismissIntro, chooseLevel, openHome } from './helpers';

test('break fragile floor, operate bridge and reunite cubes', async ({ page, isMobile }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1','15'));
    await openHome(page);
    await page.click('#unlock');
    await expect(page.locator('#grid [aria-current]')).toBeFocused();
    await expect(page.locator('#continue')).toBeHidden();
    const feedback = page.locator('#feedback');
    const swap = page.locator('#swap');
    async function moves(keys: string, win = false) {
        for (const [i, key] of [...keys].entries()) {
            if (key === ' ') await change();
            else if (isMobile) await page.tap('#' + key);
            else await page.keyboard.press(key);
            if (!win || i + 1 < keys.length) await expect(page.locator('#d')).toHaveAttribute('aria-disabled','false');
        }
    }
    await page.locator('#grid button').nth(2).click();
    await dismissIntro(page, 3);
    await moves('d');
    if (isMobile) await page.tap('#d');
    else await page.keyboard.press('d');
    await expect(feedback).toHaveText('Off the edge…');
    await expect(feedback).toHaveText('Off the edge · Block reset');
    await chooseLevel(page, 4);
    await moves('d');
    await page.click('#pause');
    await page.click('#reset');
    await moves(solve(3)!, true);
    await expect(feedback).toHaveText('Level 4 complete');
    await chooseLevel(page, 6);
    await moves('dd');
    await expect(swap).toBeVisible();
    await page.click('#pause');
    await page.click('#reset');
    await expect(swap).toBeHidden();
    await page.locator('#renderCanvas').focus();
    await moves('dd');
    const bounds = (await swap.boundingBox())!;
    expect(Math.min(bounds.width,bounds.height)).toBeGreaterThanOrEqual(44);
    async function change() {
        if (isMobile) await swap.tap();
        else await page.keyboard.press('Space');
    }
    await moves(solve(5)!.slice(2), true);
    await expect(swap).toBeHidden();
    await expect(feedback).toHaveText('Level 6 complete');
});

test('ten saved clears resume at the first paired bridges', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1', '10'));
    await openHome(page);
    await page.click('#unlock');
    await dismissIntro(page, 11);
    const path = solve(10)!;
    for (const [i, key] of [...path.slice(0, 20)].entries()) {
        await page.keyboard.press(key);
        await expect(page.locator('#d')).toHaveAttribute('aria-disabled','false');
        if (i === 3) await expect(page.locator('#feedback')).toHaveText('Bridge A opened');
    }
    await expect(page.locator('#feedback')).toHaveText('Bridge B opened');
});
