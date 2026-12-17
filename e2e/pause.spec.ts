import { expect, test } from '@playwright/test';
import { openFaces, dismissIntro, drag, openHome } from './helpers';

test('pause traps focus, freezes play and persists graphics', async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHome(page);
    const menu = page.getByRole('dialog', { name: 'Menu' });
    const pause = page.locator('#pause');
    const resume = page.locator('#resume-game');
    const quality = page.locator('#quality');
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page);
    await expect(page.locator('#view > #pause + #sound + #help')).toHaveCount(1);
    if (isMobile) await page.setViewportSize({ width: 392, height: 852 });
    await expect(pause).toHaveAccessibleName('Menu');
    await pause.click();
    await expect(menu).toHaveAttribute('aria-modal', 'true');
    await expect(resume).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('#menu-help')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(resume).toBeFocused();
    const camera = () => page.evaluate(() => Reflect.get(window, '__camera'));
    const before = await camera();
    await page.keyboard.press('d');
    await page.keyboard.press('ArrowLeft');
    await page.locator('#d').dispatchEvent('click');
    if (isMobile) {
        await page.click('#swipe');
        await drag(page, 100, 0);
        await expect(page.locator('#swipe')).toHaveAttribute('aria-pressed', 'true');
    }
    if (!isMobile) await page.mouse.wheel(0, 350);
    await expect(page.locator('#counters')).toContainText('Moves 0');
    expect(await camera()).toEqual(before);
    await expect(quality).toHaveText('Graphics High');
    await quality.click();
    await expect(quality).toHaveText('Graphics Low');
    if (isMobile) await page.setViewportSize({ width: 852, height: 392 });
    await expect(menu).toBeInViewport({ ratio: 1 });
    await expect(menu.locator('button:visible').last()).toBeInViewport({ ratio: 1 });
    await resume.click();
    await expect(pause).toBeFocused();
    for (const key of ['Escape', 'p']) {
        await page.keyboard.press(key);
        await expect(resume).toBeFocused();
        await page.keyboard.press(key);
        await expect(menu).toBeHidden();
        await expect(pause).toBeFocused();
    }
    await page.reload();
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page);
    await pause.click();
    await expect(quality).toHaveText('Graphics Low');
    await quality.click();
    await expect(quality).toHaveText('Graphics High');
});

test('letter buttons expire and pause cancels the code without muting', async ({ page }) => {
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page);
    const sound = page.locator('#sound');
    await sound.click();
    const prefix = () => page.evaluate(() => {
        for (const id of 'wwssadad') document.getElementById(id)!.click();
    });
    await prefix();
    await expect(sound).toHaveAccessibleName('A');
    await expect(sound).toHaveAccessibleName('Sound on', { timeout: 4500 });
    await expect(sound.locator('svg')).toBeVisible();
    await prefix();
    await page.keyboard.press('x');
    await expect(sound).toHaveAccessibleName('Sound on');
    await prefix();
    await page.click('#pause');
    await expect(sound).toHaveAccessibleName('Sound on');
    await prefix();
    await page.click('#resume-game');
    await expect(page.locator('#help')).toHaveAccessibleName('Help');
    await expect(sound).toHaveAttribute('aria-pressed', 'true');
});
