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

// Check the projection matrix as well as the visible heading.
export async function expectUpright(page: Page, label: string) {
    const panel = page.locator(`.face:not([hidden]):has(.reading[aria-label="${label}"])`);
    await expect.poll(() => panel.evaluate(element => {
        // Ignore the percentage translation that centers the panel.
        const projection = (element as HTMLElement).style.transform.match(/matrix3d\(.+\)/);
        if (!projection) return null;
        const { a, b, c, d } = new DOMMatrix(projection[0]);
        return {
            right: a > 0 && Math.abs(b) < .001 * a,
            down: d > 0 && Math.abs(c) < .001 * d,
        };
    }), { timeout: 5000 }).toEqual({ right: true, down: true });
}

export async function waitForRender(page: Page) {
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}

export async function waitForBlock(page: Page) {
    // App.update publishes canRoll after landing or recovery, before the
    // camera projects the faces. The initial pose has no ARIA state yet.
    await expect.poll(() => page.evaluate(async () => {
        const ready = () => document.querySelectorAll('#controls button[data-roll][aria-disabled="false"]').length === 4;
        if (!ready()) return false;
        const pose = () => Array.from(document.querySelectorAll<HTMLElement>('.face:not([hidden])'),
            face => face.style.transform).join('|');
        await new Promise(requestAnimationFrame);
        const before = pose();
        await new Promise(requestAnimationFrame);
        return ready() && before !== '' && pose() === before;
    }), { message: 'All four roll buttons ready and block projection stable' }).toBe(true);
}

export async function drag(page: Page, dx: number, dy: number, multi = false, from?: { x: number; y: number }) {
    const session = await page.context().newCDPSession(page);
    const { width, height } = page.viewportSize()!;
    const center = await page.locator('#controls').isVisible() ? .4 : .6;
    for (let i = 0; i <= 6; i++) {
        const x = (from?.x ?? (width - dx) / 2) + dx * i / 6;
        const y = (from?.y ?? height * center - dy / 2) + dy * i / 6;
        await session.send('Input.dispatchTouchEvent', {
            type: i ? 'touchMove' : 'touchStart',
            touchPoints: multi ? [{ x, y }, { x, y: y + 60 }] : [{ x, y }],
        });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await session.detach();
}
