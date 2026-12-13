import { expect, test } from '@playwright/test';
import { expectReading, openHome } from './helpers';

test('project gallery opens, zooms, cycles and restores focus', async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await openHome(page, '#projects')).toBe('ready');
    await expectReading(page, 'projects');
    const trigger = page.locator('#page .preview').first();
    if (isMobile) await trigger.tap();
    else await trigger.press('Enter');
    const gallery = page.getByRole('dialog', { name: 'Project screenshots' });
    await expect(gallery.getByRole('status')).toContainText('Political Bias Detector');
    const zoom = gallery.getByRole('button', { name: 'Zoom' });
    await zoom.click();
    await expect(zoom).toHaveAttribute('aria-pressed', 'true');
    expect(await gallery.getByRole('region').evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
    if (isMobile) await gallery.getByText('Next →').tap();
    else await page.keyboard.press('ArrowRight');
    await expect(gallery.getByRole('img')).toHaveAttribute('src', /react-website.png$/);
    await expect(zoom).toHaveAttribute('aria-pressed', 'false');
    await gallery.getByText('← Previous').click();
    await expect(gallery.getByRole('status')).toContainText('1 / 2');
    await page.keyboard.press('Escape');
    await expect(gallery).toBeHidden();
    await expect(trigger).toBeFocused();
    await expectReading(page, 'projects');

    await page.goto('projects/');
    await page.locator('.preview').last().click();
    await expect(gallery.getByRole('status')).toContainText('This Portfolio Site');
    await gallery.getByText('Close').click();
    await expect(gallery).toBeHidden();
});
