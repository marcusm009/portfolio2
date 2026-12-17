import { test, expect } from '@playwright/test';
import { openFaces, expectReading, openHome, sections, type Section } from './helpers';

for (const path of ['./', '?transition=camera', '?transition=roll']) {
    test(`clean startup ${path}`, async ({ page, baseURL, isMobile }) => {
        const errors: string[] = [];
        const origin = new URL(baseURL!).origin;
        page.on('console', message => {
            if (message.type() === 'error') errors.push(message.text());
        });
        page.on('pageerror', error => errors.push(error.message));
        page.on('response', response => {
            if (response.status() >= 400 && new URL(response.url()).origin === origin)
                errors.push(`${response.status()} ${response.url()}`);
        });

        const state = await openHome(page, path);
        await page.waitForLoadState('load');
        if (state === 'ready') await expectReading(page, 'about');
        else await expect(page.locator('#fallback')).toBeVisible();
        if (isMobile) {
            const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
            expect(overflow).toBeLessThanOrEqual(1);
        }
        expect(errors).toEqual([]);
    });
}

for (const slug of Object.keys(sections) as Section[]) {
    test(`direct link #${slug}`, async ({ page }) => {
        const state = await openHome(page, '#' + slug);
        await expect(page).toHaveURL(new RegExp('#' + slug + '$'));
        if (state === 'ready') return expectReading(page, slug);
        const section = page.locator('#section-' + slug);
        await expect(section).toHaveAttribute('aria-current', 'location');
        await expect(section).toBeVisible();
        await expect(section).toContainText(sections[slug][1]);
    });
}

test('navigate the face net and return from the board', async ({ page, isMobile }) => {
    expect(await openHome(page)).toBe('ready');
    const nav = page.getByRole('group', { name: 'Portfolio faces' });
    await openFaces(page);
    await expect(nav).toBeVisible();
    await expect(nav.getByRole('button').and(nav.locator('[data-face]'))).toHaveCount(4);
    async function choose(slug: Section) {
        await openFaces(page);
        const button = nav.getByRole('button', { name: sections[slug][0], exact: true });
        if (isMobile) await button.tap();
        else await button.click();
        await expect(page).toHaveURL(new RegExp('#' + slug + '$'));
    }
    await expectReading(page, 'about');
    for (const slug of ['projects', 'resume', 'contact', 'about'] as const) {
        await choose(slug);
        // The fourth distinct visit automatically opens play mode.
        if (slug === 'contact') {
            await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
            await choose(slug);
        }
        await expectReading(page, slug);
    }
});
