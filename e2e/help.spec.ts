import { expect, test } from '@playwright/test';
import { openFaces, dismissIntro, openHome } from './helpers';

test('help fits the screen and keeps Close available throughout the guide', async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page);
    await page.locator('#help').press('Enter');
    const help = page.getByRole('dialog', { name: 'Help' });
    const close = help.getByRole('button', { name: 'Close' });
    await expect(close).toBeFocused();
    await expect(help.locator('h3')).toHaveText([
        'Reading', 'Play on desktop', 'Play on phones', 'Goal & tiles', 'Buttons', 'Settings',
    ]);
    await expect(help).toContainText('Switch between High (default) and Low. Low saves battery by reducing resolution on sharp screens and turning off shadows, effects and tile highlights. Your choice is remembered.');
    const sizes = [page.viewportSize()!];
    if (isMobile) sizes.push({ width: 360, height: 640 }, { width: 412, height: 838 });
    for (const size of sizes) {
        await page.setViewportSize(size);
        await expect(help).toBeInViewport({ ratio: 1 });
        for (const node of [help, help.locator('.help-body')]) {
            expect(await node.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
        }
        await help.locator('#clear').scrollIntoViewIfNeeded();
        await expect(close).toBeInViewport({ ratio: 1 });
    }
    await page.keyboard.press('Escape');
    await expect(page.locator('#help')).toBeFocused();
});
