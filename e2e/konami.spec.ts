import { expect, test } from '@playwright/test';
import { dismissIntro, chooseLevel, drag, openHome, waitForBlock, waitForRender } from './helpers';

const arrows = ['ArrowUp','ArrowUp','ArrowDown','ArrowDown','ArrowLeft','ArrowRight','ArrowLeft','ArrowRight'];
for (const mode of ['keyboard', 'buttons', 'swipes']) {
    test('unlock all levels with ' + mode, async ({ page, isMobile }) => {
        test.skip(isMobile ? mode === 'keyboard' : mode === 'swipes');
        // Finish falls promptly within the matcher's three-second input window.
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await openHome(page);
        const top = page.locator('[data-face=top]');
        const bottom = page.locator('[data-face=bottom]');
        const available = page.locator('#grid button:enabled');
        await expect(top).toBeHidden();
        await page.click('#unlock');
        await dismissIntro(page);
        await expect(page.locator('#pause')).toBeVisible();
        if (mode === 'swipes') {
            await page.tap('#pause');
            await page.tap('#swipe');
            await page.tap('#resume-game');
            await expect(page.locator('#swipe')).toHaveAttribute('aria-pressed', 'true');
        }
        async function input(correct: boolean) {
            if (mode === 'keyboard') {
                for (const key of [...arrows, correct ? 'b' : 'a', 'a']) {
                    await page.keyboard.press(key);
                    // Only the invalid A suffix rolls the block. Arrow keys orbit.
                    if (!correct && key === 'a') await waitForBlock(page);
                    else await waitForRender(page);
                }
            } else {
                for (const id of ['w','w','s','s','a','d','a', 'd']) {
                    if (mode === 'swipes') {
                        await drag(page, id === 'a' ? -90 : id === 'd' ? 90 : 0, id === 'w' ? -90 : id === 's' ? 90 : 0);
                    } else if (isMobile && mode === 'buttons') await page.tap('#' + id);
                    else await page.locator('#' + id).click();
                    await waitForBlock(page);
                }
                const help = page.locator('#help');
                const sound = page.locator('#sound');
                await expect(help).toHaveAccessibleName('B');
                await expect(sound).toHaveAccessibleName('A');
                await expect(page.locator('#view > button')).toHaveText(['Pause','A','B']);
                if (correct) {
                    await help.click();
                    await expect(page.locator('#hints')).toBeHidden();
                    await expect(sound).toHaveAccessibleName('A');
                }
                await sound.click();
                await expect(help).toHaveAccessibleName('Help');
                await expect(sound).toHaveAccessibleName('Sound off');
                await expect(sound).toHaveAttribute('aria-pressed', 'false');
            }
        }
        await input(false);
        await expect(top).toBeHidden();
        await expect(bottom).toBeHidden();
        await expect(available).toHaveCount(1);
        await input(true);
        await expect(page.locator('#feedback')).toContainText('All levels unlocked', { timeout: 2000 });
        await expect(available).toHaveCount(10);
        await expect(page.locator('#grid [aria-label$=cleared]')).toHaveCount(10);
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
        await expect(page.locator('#grid button').last()).toBeFocused();
        await expect(page.locator('#continue')).toBeHidden();
        await page.click('#close-levels');
        await expect(page.locator('#pause')).toBeFocused();
        await expect(available).toHaveCount(10);
        await expect(page.locator('#grid [aria-label$=cleared]')).toHaveCount(10);
        for (const number of [2, 1]) {
            await chooseLevel(page, number);
            await expect(page.locator('#objective')).toContainText('Level ' + number);
            await page.click('#d');
            await waitForBlock(page);
        }
    });
}
