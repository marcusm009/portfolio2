import { expect, test } from '@playwright/test';
import { openFaces, dismissIntro, openHome } from './helpers';

test.beforeEach(async ({ page }) => {
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page);
});

test('channel levels survive mute, unmute and reload', async ({ page }) => {
    const errors: Error[] = [];
    page.on('pageerror', error => errors.push(error));
    const menu = page.locator('#pause-menu');
    const music = menu.getByRole('slider', { name: 'Music' });
    const fx = menu.getByRole('slider', { name: 'Sound FX' });
    const sound = page.locator('#sound');
    await page.click('#pause');
    await expect(menu.locator('output')).toHaveText(['100%', '100%']);
    await music.fill('61');
    await music.press('ArrowLeft');
    await expect(music).toHaveAttribute('aria-valuetext', 'Music volume 60%');
    await music.press('Tab');
    await expect(fx).toBeFocused();
    await fx.fill('0');
    await expect(menu.locator('output')).toHaveText(['60%', '0%']);
    await fx.press('Escape');
    await expect(page.locator('#counters')).toContainText('Moves 0');
    for (const state of ['true', 'false', 'true']) {
        await sound.click();
        await expect(sound).toHaveAttribute('aria-pressed', state);
    }
    await page.click('#pause');
    await fx.fill('32');
    await expect(menu.locator('output')).toHaveText(['60%', '32%']);
    expect(await page.evaluate(() => ['music', 'sfx'].map(id =>
        localStorage.getItem(`portfolio-${id}-volume-v1`)))).toEqual(['60', '32']);
    await page.reload();
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page);
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
    await page.click('#pause');
    await expect(music).toHaveValue('60');
    await expect(fx).toHaveValue('32');
    expect(errors).toEqual([]);
});

test('Help shares Menu styling and restores the opener', async ({ page, isMobile }) => {
    const style = (selector: string) => page.locator(selector).evaluate(element => {
        const { backgroundColor, backgroundImage, border, borderRadius, fontFamily } = getComputedStyle(element);
        return { backgroundColor, backgroundImage, border, borderRadius, fontFamily };
    });
    const help = page.locator('#help');
    const hints = page.locator('#hints');
    for (const close of ['button', 'escape', 'backdrop', 'direct']) {
        if (close === 'direct') await help.press('Enter');
        else {
            await page.click('#pause');
            const expected = await style('#pause-menu');
            await page.click('#menu-help');
            await expect(page.locator('#pause-menu')).toBeHidden();
            expect(await style('#hints')).toEqual(expected);
        }
        await expect(help).toHaveAttribute('aria-expanded', 'true');
        await expect(page.locator('#dismiss')).toBeFocused();
        if (close === 'escape') await page.keyboard.press('Escape');
        else if (close === 'backdrop') {
            if (isMobile) await page.touchscreen.tap(3, 3);
            else await page.mouse.click(3, 3);
        } else await page.click('#dismiss');
        await expect(hints).toBeHidden();
        await expect(help).toHaveAttribute('aria-expanded', 'false');
        await expect(close === 'direct' ? help : page.locator('#pause')).toBeFocused();
    }
});
