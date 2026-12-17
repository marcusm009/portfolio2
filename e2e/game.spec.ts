import { expect, test, type Locator, type Page } from '@playwright/test';
import { openFaces, dismissIntro, expectReading, expectUpright, openHome, waitForBlock } from './helpers';

async function activate(button: Locator, mobile: boolean) {
    await expect(button).toBeVisible();
    await expect(button).toBeEnabled();
    if (mobile) await button.tap();
    else await button.press('Enter');
}

async function reload(page: Page) {
    await page.reload({ waitUntil: 'commit' });
    await expect(page.locator('body')).toHaveAttribute('data-state', 'ready');
}

test('dark horizon, palette, contrast and intact assets', async ({ page }) => {
    const problems: string[] = [];
    page.on('request', request => {
        if (/world_elevation_map|skybox/i.test(request.url())) problems.push(request.url());
    });
    page.on('response', response => {
        if (response.status() === 404) problems.push(response.url());
    });
    expect(await openHome(page)).toBe('ready');
    await page.waitForLoadState('load');
    await expect(page.locator('body')).toHaveCSS('background-color', 'rgb(32, 32, 32)');
    await expect(page.locator('.scene')).toHaveCSS('background-color', 'rgb(32, 32, 32)');
    await expect(page.locator('#stage')).toHaveCSS('background-image', /radial-gradient.*rgb\(81, 9, 9\).*linear-gradient.*rgb\(0, 0, 0\)/);
    await expect(page.locator('#jump [aria-current]')).toHaveCSS('background-color', 'rgb(204, 0, 0)');
    for (const selector of ['#page', '#page h2:first-of-type', '#jump button']) {
        const ratios = await page.locator(selector).evaluateAll(elements => {
            function luminance(rgb: string) {
                const [r,g,b] = rgb.match(/\d+/g)!.map(value => {
                    const c = Number(value) / 255;
                    return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
                });
                return .2126*r + .7152*g + .0722*b;
            }
            return elements.map(element => {
                const style = getComputedStyle(element);
                const a = luminance(style.color), b = luminance(style.backgroundColor);
                return (Math.max(a,b) + .05) / (Math.min(a,b) + .05);
            });
        });
        expect(ratios.length).toBeGreaterThan(0);
        expect(Math.min(...ratios), selector).toBeGreaterThanOrEqual(4.5);
    }
    const finish = (face: Element) => {
        const style = getComputedStyle(face, '::after');
        return { opacity: Number(style.opacity), events: style.pointerEvents, repeat: style.backgroundRepeat, grain: style.backgroundImage };
    };
    expect((await page.locator('.face:has(#page)').evaluate(finish)).opacity).toBe(0);
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page);
    await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
    await expect(page.locator('.scene')).toHaveCSS('background-color', 'rgb(32, 32, 32)');
    await expect(page.locator('#stage')).toHaveCSS('background-image', /radial-gradient.*linear-gradient/);
    const coating = await page.locator('.face:visible').first().evaluate(finish);
    expect(coating.events).toBe('none');
    expect(coating.grain).toContain('steel');
    expect(coating.repeat).toBe('no-repeat');
    expect(coating.opacity).toBeCloseTo(.26, 3);
    for (const face of await page.locator('.face:visible').all()) {
        await expect(face.locator('.reading')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
        const layers = await face.evaluate(element => {
            const layer = (target: Element, pseudo?: string) => Number.parseInt(getComputedStyle(target, pseudo).zIndex) || 0;
            return [layer(element, '::after'), layer(element.querySelector('.reading')!), layer(element.querySelector('button')!)];
        });
        expect(layers[0]).toBeGreaterThan(layers[1]);
        expect(layers[2]).toBeGreaterThan(layers[0]);
    }
    expect(problems).toEqual([]);
});

test('sound requires interaction and remembers both settings', async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.addInitScript(() => {
        window.AudioContext = class extends AudioContext {
            constructor() {
                super();
                document.documentElement.dataset.audio = 'started';
            }
        };
    });
    expect(await openHome(page)).toBe('ready');
    const sound = page.locator('#sound');
    async function check(enabled: boolean) {
        await expect(sound).toHaveAccessibleName(enabled ? 'Sound on' : 'Sound off');
        await expect(sound).toHaveAttribute('aria-pressed', String(enabled));
        await expect(sound.locator('.waves')).toBeVisible({ visible: enabled });
        await expect(sound.locator('.mute')).toBeVisible({ visible: !enabled });
        await expect(sound).toHaveCSS('animation-name', enabled ? 'none' : 'muted-sound');
        await expect(sound).toHaveCSS('box-shadow', enabled ? 'none' : /rgba\(255, 0, 0, 0\.\d+\)/);
    }
    async function enterPlay() {
        await expect(sound).toBeHidden();
        await expect(page.locator('html')).not.toHaveAttribute('data-audio', 'started');
        await openFaces(page);
        await activate(page.locator('#unlock'), isMobile);
        await dismissIntro(page);
    }
    await enterPlay();
    await check(false);
    for (const enabled of [true, false]) {
        await activate(sound, isMobile);
        await check(enabled);
        await expect(page.locator('html')).toHaveAttribute('data-audio', 'started');
        await reload(page);
        await enterPlay();
        await check(enabled);
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(sound).toHaveCSS('animation-name', 'none');
    await expect(sound).toHaveCSS('box-shadow', /rgba\(255, 0, 0, 0\.25\)/);
    await expect(page.locator('html')).not.toHaveAttribute('data-audio', 'started');
});

test('solve both levels, persist cap unlocks and clear progress', async ({ page, isMobile }) => {
    test.setTimeout(150_000);
    expect(await openHome(page)).toBe('ready');
    const top = page.locator('[data-face=top]');
    const bottom = page.locator('[data-face=bottom]');
    async function caps(count: number) {
        for (const [i, cap] of [top, bottom].entries()) {
            const label = i ? 'Bottom' : 'Top';
            await expect(cap).toHaveJSProperty('hidden', count <= i);
            if (count > i) {
                await expect(cap).toHaveAccessibleName(new RegExp('^' + label + ' ·'));
                await expect(cap).toHaveText(label + ' ✓');
            }
        }
    }
    await caps(0);
    await openFaces(page);
    await activate(page.locator('#unlock'), isMobile);
    await dismissIntro(page);
    await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
    await expect(page.locator('#level, #picker')).toHaveCount(0);
    await expect(page.locator('[data-roll]')).toHaveCount(4);
    for (const button of await page.locator('[data-roll]').all()) {
        const rect = await button.boundingBox();
        expect(Math.min(rect!.width, rect!.height)).toBeGreaterThanOrEqual(44);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    for (const [index, moves] of ['dwd', 'dwwdwwdd'].entries()) {
        if (index) await dismissIntro(page, 2);
        await expect(page.locator('#objective')).toContainText('Level ' + (index + 1));
        for (const [i, key] of [...moves].entries()) {
            if (isMobile) await page.locator('#' + key).tap();
            else await page.keyboard.press(key);
            // Wait for the renderer to settle each roll, even on software WebGL.
            if (i + 1 < moves.length) await waitForBlock(page);
        }
        await caps(index + 1);
        await expect(page.locator('#feedback')).toContainText('Level ' + (index + 1) + ' complete');
    }
    await reload(page);
    await caps(2);
    for (const cap of [top, bottom]) {
        await openFaces(page);
        await activate(cap, isMobile);
        await expect(page.locator('.scene')).toHaveAttribute('data-view', 'page');
        await expectUpright(page, cap === top ? 'Top' : 'Bottom');
    }
    await openFaces(page);
    await activate(page.locator('#unlock'), isMobile);
    await dismissIntro(page, 3);
    await activate(page.locator('#help'), isMobile);
    await activate(page.locator('#clear'), isMobile);
    await caps(0);
    await dismissIntro(page);
    await page.click('#pause');
    await page.click('#levels');
    await expect(page.locator('#grid button:disabled')).toHaveCount(14);
    await expect(page.locator('#continue')).toBeHidden();
    await reload(page);
    await caps(0);
    await openFaces(page);
    await activate(page.locator('#unlock'), isMobile);
    await dismissIntro(page);
    await page.click('#pause');
    await page.click('#levels');
    await expect(page.locator('#continue')).toBeHidden();
});

test('face navigation, board and help return keyboard focus', async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    expect(await openHome(page)).toBe('ready');
    const about = page.locator('[data-face=about]');
    const projects = page.locator('[data-face=projects]');
    await openFaces(page);
    await about.press('ArrowRight');
    await expect(projects).toBeFocused({ timeout: 5000 });
    await expect(projects).toHaveCSS('outline-style', 'solid');
    await page.keyboard.press('Enter');
    await expectReading(page, 'projects');
    await expect(page.locator('#page')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(isMobile ? page.locator('#topbar-button') : projects).toBeFocused();
    await openFaces(page);
    await page.locator('#unlock').press('Space');
    await dismissIntro(page);
    await expect(page.locator('#renderCanvas')).toBeFocused();
    await page.locator('#help').press('Enter');
    await expect(page.locator('#dismiss')).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#help')).toBeFocused();
    await page.click('#pause');
    await page.locator('#reset').press('Space');
    await expect(page.locator('#feedback')).toHaveText('Block reset');
});

test('graphics failure keeps direct reading available', async ({ page }) => {
    await page.addInitScript(() => {
        HTMLCanvasElement.prototype.getContext = () => null;
    });
    expect(await openHome(page, '#projects')).toBe('fallback');
    await expect(page.locator('#section-projects')).toHaveAttribute('aria-current', 'location');
    await expect(page.locator('#fallback-projects a')).toHaveAttribute('href', /projects\/$/);
});

test('a half-supported landing tips and recovers as quickly as a full miss', async ({ page, isMobile }) => {
    expect(await openHome(page)).toBe('ready');
    await openFaces(page);
    await activate(page.locator('#unlock'), isMobile);
    await dismissIntro(page);
    await expect(page.locator('.scene')).toHaveAttribute('data-view', 'play');
    const feedback = page.locator('#feedback');
    async function fall(key: 's' | 'a') {
        // Timestamp both HUD changes in the browser to exclude Playwright polling latency.
        await feedback.evaluate(element => {
            let start: number | undefined;
            element.removeAttribute('data-duration');
            const observer = new MutationObserver(() => {
                if (element.textContent === 'Off the edge…') start = performance.now();
                if (start !== undefined && element.textContent === 'Off the edge · Block reset') {
                    observer.disconnect();
                    element.setAttribute('data-duration', String(performance.now() - start));
                }
            });
            observer.observe(element, { childList: true });
        });
        if (isMobile) await page.locator('#' + key).tap();
        else await page.keyboard.press(key);
        await expect(feedback).toHaveAttribute('data-duration', /.+/, { timeout: 5000 });
        await expect(page.locator('#a')).toBeEnabled();
        return Number(await feedback.getAttribute('data-duration'));
    }
    const full = await fall('s');
    const partial = await fall('a');
    console.log({ full, partial });
    // Allow extra scheduling jitter with SwiftShader and video capture.
    expect(Math.max(full, partial)).toBeLessThan(2500);
    expect(Math.abs(partial - full)).toBeLessThan(350);
});

test('intro consumes a roll key, catalog protects the board and selection replays the intro', async ({ page, isMobile }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    const intro = page.getByRole('dialog', { name: 'Level 1: First Steps' });
    await expect(intro).toBeFocused();
    await page.keyboard.press('d');
    const canvas = page.locator('#renderCanvas');
    await expect(canvas).toBeFocused();
    const levels = page.locator('#levels');
    const grid = page.locator('#grid');
    for (const action of ['Close', 'Escape', 'outside', 'choose']) {
        await page.click('#pause');
        await levels.click();
        await expect(page.locator('#continue')).toBeHidden();
        await expect(grid.locator('button')).toHaveCount(15);
        const current = grid.getByRole('button', { name: 'Level 1, First Steps, available' });
        await expect(current).toHaveAttribute('aria-current', 'true');
        await expect(current).toBeFocused();
        await expect(grid.getByRole('button', { name: /Level 2, .*locked/ })).toBeDisabled();
        await page.keyboard.press('d');
        await expect(page.locator('#d')).not.toHaveAttribute('aria-disabled', /.+/);
        if (action === 'choose') {
            await current.click();
            await expect(intro).toBeFocused();
            if (isMobile) await intro.tap();
            else await intro.click();
            await expect(canvas).toBeFocused();
        } else {
            if (action === 'Close') await page.click('#close-levels');
            if (action === 'Escape') await page.keyboard.press('Escape');
            if (action === 'outside') await page.locator('#catalog').click({ position: { x: 4, y: 4 } });
            await expect(page.locator('#pause')).toBeFocused();
        }
    }
    await page.click('#pause');
    await levels.click();
    await grid.locator('button').first().click();
    await expect(intro).toBeFocused();
    await expect(canvas).toBeFocused({ timeout: 4000 });
});

test('Continue returns from replay to the first uncleared level', async ({ page, isMobile }) => {
    await openHome(page);
    await page.evaluate(() => localStorage.setItem('portfolio-levels-v1', '5'));
    await reload(page);
    await openFaces(page);
    await activate(page.locator('#unlock'), isMobile);
    await dismissIntro(page, 6);
    await page.click('#pause');
    await page.click('#levels');
    const grid = page.locator('#grid');
    await expect(grid.locator('[aria-current]')).toHaveAccessibleName('Level 6, Twins, available');
    await expect(grid.locator('button:disabled')).toHaveCount(9);
    await activate(grid.locator('button').first(), isMobile);
    await dismissIntro(page);
    await page.click('#pause');
    await page.click('#levels');
    const resume = page.getByRole('button', { name: 'Continue — Level 6 · Twins', exact: true });
    await expect(resume).toBeFocused();
    // The catalog entrance translation can briefly produce fractional pixel rounding.
    await expect.poll(async () => {
        const bounds = (await resume.boundingBox())!;
        return Math.min(bounds.height, bounds.width);
    }, { timeout: 2000 }).toBeGreaterThanOrEqual(44);
    await activate(resume, isMobile);
    await dismissIntro(page, 6);
    await expect(page.locator('#objective')).toContainText('Level 6');
});
