import { expect, test } from '@playwright/test';
import { openHome } from './helpers';

test('Play keeps both resets together and at least 24px from the arrows', async ({ page, isMobile }) => {
    await openHome(page);
    await page.click('#unlock');
    await expect(page.locator('#reset')).toBeVisible();
    for (const [width, height] of isMobile ? [[412,838], [360,640], [838,412]] : [[1440,900]]) {
        await page.setViewportSize({ width, height });
        const boxes = await page.locator('#view > button, #controls button, #jump button:visible')
            .evaluateAll(nodes => nodes.map(node => ({ id: node.id, ...node.getBoundingClientRect().toJSON() })));
        const reset = boxes.find(b => b.id === 'reset')!;
        const home = boxes.find(b => b.id === 'home')!;
        expect(reset.top).toBe(home.top);
        expect(reset.left - home.right).toBeCloseTo(8);
        for (const [i, b] of boxes.entries()) {
            expect(Math.min(b.width, b.height)).toBeGreaterThanOrEqual(44);
            expect(Math.min(b.left, b.top, width - b.right, height - b.bottom)).toBeGreaterThanOrEqual(0);
            for (const other of boxes.slice(i + 1)) {
                expect(Math.max(other.left - b.right, b.left - other.right,
                    other.top - b.bottom, b.top - other.bottom)).toBeGreaterThanOrEqual(0);
            }
            if (['w','a','s','d'].includes(b.id)) expect(b.top - reset.bottom).toBeGreaterThanOrEqual(24);
        }
    }
});
