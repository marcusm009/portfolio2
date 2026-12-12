import { expect, type Page } from '@playwright/test';

export const sections = {
    about: ['About', 'Languages and interests'],
    projects: ['Projects', 'Political Bias Detector'],
    resume: ['Résumé', 'Download résumé (PDF)'],
    contact: ['Contact', 'Send an email'],
};
export type Section = keyof typeof sections;

export async function openHome(page: Page, path = './') {
    const response = await page.goto(path, { waitUntil: 'commit' });
    expect(response?.status(), page.url()).toBe(200);
    // The app marks ready only after a rendered frame.
    await expect(page.locator('body')).toHaveAttribute('data-state', /^(ready|fallback)$/);
    if (await page.locator('#fallback').isVisible()) {
        await expect(page.locator('#section-about')).toContainText(sections.about[1]);
        return 'fallback';
    }
    await expect(page.locator('#renderCanvas')).toBeVisible();
    return 'ready';
}

export async function expectReading(page: Page, slug: Section) {
    const [label, content] = sections[slug];
    await expect(page.locator(`#jump [data-face="${slug}"]`)).toHaveAttribute('aria-current', 'page');
    const reader = page.getByRole('region', { name: label, exact: true }).and(page.locator('#page'));
    await expect(reader).toBeVisible();
    await expect(reader).toContainText(content);
}
