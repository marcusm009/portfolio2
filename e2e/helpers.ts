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

export async function openFaces(page: Page) {
    const trigger = page.locator('#topbar-button[aria-expanded=false]');
    if (await trigger.isVisible()) await trigger.click();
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

    const { width, height } = page.viewportSize()!;
    const center = await page.locator('#controls').isVisible() ? .4 : .6;
    if (page.context().browser()?.browserType().name() === 'webkit') {
        return page.evaluate(({ x, y, dx, dy, multi }) => {
            const target = document.elementFromPoint(x, y)!;
            // WebKit exposes Touch but only implements the legacy factory.
            const webkit = document as Document & {
                createTouchList(...touches: Touch[]): TouchList;
                createTouch(view: Window, target: Element, id: number, x: number, y: number, sx: number, sy: number): Touch;
            };
            for (let i = 0; i <= 7; i++) {
                const px = x + dx * Math.min(i, 6) / 6;
                const py = y + dy * Math.min(i, 6) / 6;
                const points = Array.from({ length: multi ? 2 : 1 }, (_, id) =>
                    webkit.createTouch(window, target, id, px, py + id * 60, px, py + id * 60));
                const changedTouches = webkit.createTouchList(...points);
                const touches = i === 7 ? webkit.createTouchList() : changedTouches;
                target.dispatchEvent(new TouchEvent(i === 0 ? 'touchstart' : i === 7 ? 'touchend' : 'touchmove', {
                    bubbles: true, cancelable: true, touches, targetTouches: touches, changedTouches,
                } as unknown as TouchEventInit));
            }
        }, { x: from?.x ?? (width - dx) / 2, y: from?.y ?? height * center - dy / 2, dx, dy, multi });
    }
    const session = await page.context().newCDPSession(page);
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

export async function dismissIntro(page: Page, number = 1) {
    const intro = page.locator('#intro');
    await expect(intro).toHaveAccessibleName(new RegExp('^Level ' + number + ': '));
    await expect(intro).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#renderCanvas')).toBeFocused();
}

export async function chooseLevel(page: Page, number: number) {
    await page.click('#pause');
    await page.click('#levels');
    await page.locator('#grid button').nth(number - 1).click();
    await dismissIntro(page, number);
}
