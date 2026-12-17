import { expect, test } from '@playwright/test';
import { openFaces, openHome } from './helpers';

test('level cards stay readable after rotating a small phone', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('portfolio-levels-v1', '15'));
    await openHome(page);
    await openFaces(page);
    await page.click('#unlock');
    const catalog = page.locator('#catalog');
    await expect(catalog).toBeVisible();
    for (const [width, height] of [[393, 852], [320, 568], [568, 320], [667, 375]]) {
        await page.setViewportSize({ width, height });
        expect(await catalog.evaluate(el => el.scrollWidth - el.clientWidth)).toBe(0);
        expect(await catalog.locator('#grid button').evaluateAll(cards =>
            cards.flatMap(card => {
                const name = card.childNodes[1];
                const range = document.createRange();
                return [...name.textContent!.matchAll(/\S+/g)].filter(word => {
                    range.setStart(name, word.index);
                    range.setEnd(name, word.index + word[0].length);
                    return range.getClientRects().length > 1;
                }).map(word => word[0]);
            }))).toEqual([]);
    }
});
