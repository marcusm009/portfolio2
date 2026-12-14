import { expect, test } from '@playwright/test';
import { drag, openHome } from './helpers';

const arrows = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight'];
for (const mode of ['keyboard', 'buttons', 'swipes']) {
    test('unlock all levels with ' + mode, async ({ page, isMobile }) => {
        test.skip(isMobile ? mode === 'keyboard' : mode === 'swipes');
        await openHome(page);
        const top = page.locator('[data-face=top]');
        const bottom = page.locator('[data-face=bottom]');
        const level = page.locator('#level');
        await expect(top).toBeHidden();
        await page.click('#unlock');
        await expect(page.locator('#reset')).toBeVisible();
        if (mode === 'swipes') await page.tap('#swipe');
        async function input(correct: boolean) {
            if (mode === 'keyboard') {
                for (const key of [...arrows, correct ? 'b' : 'a', 'a']) await page.keyboard.press(key);
            } else {
                for (const id of ['w','w','s','s','a','d','a', correct ? 'd' : 'a','reset','home']) {
                    if (mode === 'swipes' && id.length === 1) {
                        await drag(page, id === 'a' ? -90 : id === 'd' ? 90 : 0, id === 'w' ? -90 : id === 's' ? 90 : 0);
                    } else if (isMobile) await page.tap('#' + id);
                    else await page.click('#' + id);
                }
            }
        }
        await input(false);
        await expect(top).toBeHidden();
        await expect(bottom).toBeHidden();
        await expect(level).toBeDisabled();
        await input(true);
        await expect(page.locator('#feedback')).toContainText('All levels unlocked', { timeout: 2000 });
        await expect(level).toBeEnabled();
        const about = (await page.locator('[data-face=about]').boundingBox())!;
        for (const cap of [top, bottom]) {
            await expect(cap).toBeVisible();
            const box = (await cap.boundingBox())!;
            expect(box.x + box.width / 2).toBeCloseTo(about.x + about.width / 2, 0);
            expect(cap === top ? box.y + box.height <= about.y : box.y >= about.y + about.height).toBe(true);
        }
        await page.reload();
        await expect(top).toBeVisible();
        await expect(bottom).toBeVisible();
        await page.click('#unlock');
        await expect(page.locator('#picker option:enabled')).toHaveCount(10);
        for (const number of [2, 1]) {
            await level.click();
            await expect(page.locator('#objective')).toContainText('Level ' + number);
            await page.click('#d');
            await expect(page.locator('#d')).toBeEnabled();
        }
    });
}
