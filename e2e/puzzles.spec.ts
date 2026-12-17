import { solve } from '../src/solver';
import { expect, test } from '@playwright/test';
import { openFaces, dismissIntro, chooseLevel, openHome } from './helpers';

test('break fragile floor, operate bridge and reunite cubes', async ({ page, isMobile }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1','15'));
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await expect(page.locator('#grid [aria-current]')).toBeFocused();
    await expect(page.locator('#continue')).toBeHidden();
    const feedback = page.locator('#feedback');
    const swap = page.locator('#swap');
    async function moves(keys: string, win = false) {
        for (const [i, key] of [...keys].entries()) {
            if (key === ' ') await change();
            else if (isMobile) await page.tap('#' + key);
            else await page.keyboard.press(key);
            if (!win || i + 1 < keys.length) await expect(page.locator('#d')).toHaveAttribute('aria-disabled','false');
        }
    }
    await page.locator('#grid button').nth(2).click();
    await dismissIntro(page, 3);
    await moves('d');
    if (isMobile) await page.tap('#d');
    else await page.keyboard.press('d');
    await expect(feedback).toHaveText('Off the edge…');
    await expect(feedback).toHaveText('Off the edge · Block reset');
    await chooseLevel(page, 4);
    await moves('d');
    await page.click('#pause');
    await page.click('#reset');
    await moves(solve(3)!, true);
    await expect(feedback).toHaveText('Level 4 complete');
    await chooseLevel(page, 6);
    await moves('dd');
    await expect(swap).toBeVisible();
    await page.click('#pause');
    await page.click('#reset');
    await expect(swap).toBeHidden();
    await page.locator('#renderCanvas').focus();
    await moves('dd');
    const bounds = (await swap.boundingBox())!;
    expect(Math.min(bounds.width,bounds.height)).toBeGreaterThanOrEqual(44);
    async function change() {
        if (isMobile) await swap.tap();
        else await page.keyboard.press('Space');
    }
    await moves(solve(5)!.slice(2), true);
    await expect(swap).toBeHidden();
    await expect(feedback).toHaveText('Level 6 complete');
});

test('ten saved clears resume at the first paired bridges', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1', '10'));
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await dismissIntro(page, 11);
    const path = solve(10)!;
    for (const [i, key] of [...path.slice(0, 20)].entries()) {
        await page.keyboard.press(key);
        await expect(page.locator('#d')).toHaveAttribute('aria-disabled','false');
        if (i === 3) await expect(page.locator('#feedback')).toHaveText('Teal bridge opened');
    }
    await expect(page.locator('#feedback')).toHaveText('Amber bridge opened');
});

test('bridge colors follow the switches and reset on a smaller board', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1', '15'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    await page.click('#grid button:nth-child(15)');
    await dismissIntro(page, 15);
    await expect(page.locator('#objective')).toContainText('Open teal · Toggle amber · Reach violet');
    await expect(page.locator('#hints')).toContainText('Match colors (teal, amber, violet)');
    async function checkBoard(colors: string[]) {
        await expect(page.locator('[class*="badge"], [id*="badge"]')).toHaveCount(0);
        const board = await page.evaluate(() => (window as unknown as {
            __board: { billboards: string[], materials: string[], textures: string[] }
        }).__board);
        expect(board.billboards).toEqual([]);
        expect([...board.materials, ...board.textures].join(' ')).not.toMatch(/badge-|rail-/);
        expect(board.materials.filter(name => ['teal','amber','violet'].includes(name)).sort()).toEqual(colors);
    }
    async function move(keys: string, message: string) {
        for (const key of keys) {
            await page.keyboard.press(key);
            await expect(page.locator('#d')).toHaveAttribute('aria-disabled', 'false');
        }
        await expect(page.locator('#feedback')).toHaveText(message);
    }
    await checkBoard(['amber','teal','violet']);
    const path = solve(14)!;
    await move(path.slice(0, 8), 'Teal bridge opened');
    await move(path.slice(8, 17), 'Amber bridge opened');
    await move(path.slice(17, 22), 'Violet bridge opened');
    await move(path.slice(22, 27), 'Amber bridge retracted');
    await move(path.slice(27, 29), 'Amber bridge opened');
    await move(path.slice(29, 49), 'Violet bridge retracted');
    await chooseLevel(page, 4);
    await checkBoard(['teal']);
    await move(solve(3)!.slice(0, 5), 'Teal bridge opened');
});

test('Menu toggles flat bridge letters across boards and reloads', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1', '15'));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const toggle = page.locator('#color-blind');
    async function start(level: number) {
        await openHome(page);
        await openFaces(page);
        await page.click('#unlock');
        await page.click(`#grid button:nth-child(${level})`);
        await dismissIntro(page, level);
    }
    async function check(letters: string) {
        const board = await page.evaluate(() => Reflect.get(window, '__board'));
        expect(board.billboards).toEqual([]);
        expect(board.letters.sort()).toEqual([...letters].map(id => 'letter-' + id));
    }
    async function change(on: boolean) {
        await page.click('#pause');
        await expect(toggle).toHaveAttribute('aria-pressed', String(!on));
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-pressed', String(on));
        await expect(toggle).toHaveAccessibleName('Color blind mode: ' + (on ? 'On' : 'Off'));
        await page.click('#resume-game');
    }
    await start(15);
    await check('');
    await change(true);
    await check('AABBCC');
    await chooseLevel(page, 4);
    await check('AA');
    const textures = await page.evaluate(() => Reflect.get(window, '__board').textures as string[]);
    expect(textures.filter(name => name.startsWith('glyph-'))).toEqual(['glyph-A']);
    await change(false);
    await check('');
    await change(true);
    await page.reload();
    await start(4);
    await check('AA');
    await chooseLevel(page, 15);
    await check('AABBCC');
    await change(false);
    await check('');
});
