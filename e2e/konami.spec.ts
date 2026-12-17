import { expect, test } from '@playwright/test';
import { openFaces, dismissIntro, chooseLevel, drag, openHome, waitForBlock, waitForRender } from './helpers';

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
        await openFaces(page);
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
                    if (key.startsWith('Arrow') || (!correct && key === 'a')) await waitForBlock(page);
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
                await expect(page.locator('#view > button span:visible')).toHaveText(['A', 'B']);
                await expect(page.locator('#view > button svg:visible')).toHaveCount(1);
                if (correct) {
                    await help.click();
                    await expect(page.locator('#hints')).toBeHidden();
                    await expect(sound).toHaveAccessibleName('A');
                }
                await sound.click();
                await expect(help).toHaveAccessibleName('Help');
                await expect(page.locator('#view > button svg:visible')).toHaveCount(3);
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
        await expect(available).toHaveCount(15);
        await expect(page.locator('#grid [aria-label$=cleared]')).toHaveCount(15);
        await openFaces(page);
        const about = (await page.locator('[data-face=about]').boundingBox())!;
        for (const cap of [top, bottom]) {
            await expect(cap).toBeVisible();
            const box = (await cap.boundingBox())!;
            if (isMobile) continue;
            expect(box.x + box.width / 2).toBeCloseTo(about.x + about.width / 2, 0);
            expect(cap === top ? box.y + box.height <= about.y : box.y >= about.y + about.height).toBe(true);
        }
        await page.reload();
        await expect(page.locator('#page')).toBeVisible();
        await openFaces(page);
        await expect(top).toBeVisible();
        await expect(bottom).toBeVisible();
        await page.click('#unlock');
        await expect(page.locator('#grid button').last()).toBeFocused();
        await expect(page.locator('#continue')).toBeHidden();
        await page.click('#close-levels');
        await expect(page.locator('#pause')).toBeFocused();
        await expect(available).toHaveCount(15);
        await expect(page.locator('#grid [aria-label$=cleared]')).toHaveCount(15);
        for (const number of [2, 1]) {
            await chooseLevel(page, number);
            await expect(page.locator('#objective')).toContainText('Level ' + number);
            await page.click('#d');
            await waitForBlock(page);
        }
    });
}

for (const mode of ['buttons', 'swipes', 'keyboard']) {
    test('rapid Konami via ' + mode, async ({ page, isMobile }) => {
        if (mode === 'swipes') {
            await page.addInitScript(desktop => {
                localStorage.setItem('portfolio-swipe-v1', 'true');
                // Exercise the phone-only gesture path on desktop Chromium too.
                if (desktop) {
                    const match = window.matchMedia.bind(window);
                    window.matchMedia = q => match(q.startsWith('(pointer: coarse)') ? 'all' : q);
                }
            }, !isMobile);
        }
        await openHome(page);
        await openFaces(page);
        await page.click('#unlock');
        await dismissIntro(page);
        for (const delay of [0, 20]) {
            await page.evaluate(async ({ mode, arrows, delay }) => {
                function touch(target: Element, type: string, x: number, y: number) {
                    const point = { clientX: x, clientY: y };
                    return target.dispatchEvent(Object.assign(new Event(type, { bubbles: true, cancelable: true }), {
                        touches: type === 'touchend' ? [] : [point], changedTouches: [point],
                    }));
                }
                for (const [i, id] of ['w','w','s','s','a','d','a','d','help','sound'].entries()) {
                    if (delay && i) await new Promise(resolve => setTimeout(resolve, delay));
                    if (mode === 'keyboard') {
                        const key = [...arrows, 'b', 'a'][i];
                        for (const repeat of [false, true]) window.dispatchEvent(new KeyboardEvent('keydown', { key, repeat, cancelable: true }));
                    } else if (mode === 'swipes' && i < 8) {
                        const canvas = document.querySelector('#renderCanvas')!;
                        touch(canvas, 'touchstart', 150, 200);
                        touch(canvas, 'touchend', 150 + (id === 'a' ? -90 : id === 'd' ? 90 : 0),
                            200 + (id === 'w' ? -90 : id === 's' ? 90 : 0));
                    } else {
                        const button = document.getElementById(id)!;
                        const rect = button.getBoundingClientRect();
                        const x = rect.x + rect.width / 2, y = rect.y + rect.height / 2;
                        touch(button, 'touchstart', x, y);
                        if (touch(button, 'touchend', x, y)) throw new Error('Unconsumed tap on ' + id);
                        // Include a compatibility click even when touchend was canceled.
                        button.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
                    }
                }
            }, { mode, arrows, delay });
            await waitForBlock(page);
            await expect(page.locator('#feedback')).toContainText(delay ? 'already unlocked' : 'Konami code accepted', { timeout: 1500 });
            await expect(page.locator('#sound')).toHaveAccessibleName('Sound off');
            await expect(page.locator('#hints')).toBeHidden();
        }
    });
}
