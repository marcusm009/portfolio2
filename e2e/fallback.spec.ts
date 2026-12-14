import { expect, test } from '@playwright/test';
import { expectReading, openHome, sections, type Section } from './helpers';

test.describe('without JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('home shows all articles and links to their standalone versions', async ({ page, baseURL }) => {
        await page.goto('./');
        await expect(page.locator('.scene')).toBeHidden();
        await expect(page.locator('#status')).toBeHidden();
        await expect(page.getByText('retry 3D')).toBeHidden();
        for (const slug of Object.keys(sections) as Section[]) {
            const [label, content] = sections[slug];
            const article = page.locator('#section-' + slug);
            await expect(article.getByRole('heading', { name: label, exact: true })).toBeVisible();
            await expect(article).toContainText(content);
            await page.getByRole('navigation').getByRole('link', { name: label }).click();
            await expect(page).toHaveURL(new URL(slug === 'resume' ? 'about/#resume' : slug + '/', baseURL).href);
            await expect(page.locator(slug === 'resume' ? '#resume' : 'main')).toContainText(content);
            await page.goBack();
        }
    });
});

test('startup never paints the directory or offers Plain view', async ({ page }) => {
    await page.addInitScript(() => {
        function checkFrame() {
            const fallback = document.querySelector('#fallback');
            if (fallback?.getClientRects().length || document.querySelector('#plain, noscript nav')) {
                document.documentElement.dataset.flashed = 'true';
            }
            if (document.body?.dataset.state !== 'ready') requestAnimationFrame(checkFrame);
        }
        requestAnimationFrame(checkFrame);
    });
    expect(await openHome(page, '?plain#plain')).toBe('ready');
    await expectReading(page, 'about');
    await expect(page.locator('html[data-flashed], #plain, noscript nav')).toHaveCount(0);
    await expect(page.getByText('Plain view', { exact: true })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Plain view' })).toHaveCount(0);
    await expect(page.locator('#fallback')).toBeHidden();
});
