import { expect, test } from '@playwright/test';
import { drag, expectReading, openHome, waitForRender } from './helpers';

test('reader focus frame stays clear as cards scroll past both edges', async ({ page, browserName, isMobile }) => {
    await openHome(page, '#projects');
    await expectReading(page, 'projects');
    const reader = page.locator('#page');
    await page.keyboard.press('Shift');
    await reader.focus();
    await expect(reader).toHaveCSS('outline-style', 'solid');
    const check = async () => {
        await expect.poll(() => page.locator('#toolbar').evaluate(el => el.getBoundingClientRect().bottom)).toBeLessThan(1);
        await waitForRender(page);
        const png = await page.screenshot({ scale: 'css' });
        const result = await reader.evaluate(async (el, data) => {
            const image = new Image();
            image.src = 'data:image/png;base64,' + data;
            await image.decode();
            const canvas = document.createElement('canvas');
            canvas.width = image.width;
            canvas.height = image.height;
            const ctx = canvas.getContext('2d')!;
            ctx.drawImage(image, 0, 0);
            const pixels = ctx.getImageData(0, 0, image.width, image.height).data;
            const rect = el.getBoundingClientRect();
            const left = Math.round(rect.left), right = Math.round(rect.right) - 1;
            const bottom = image.height - 1;
            let obscured = 0, outside = 0;
            function sample(x: number, y: number, red: boolean) {
                const i = (y * image.width + x) * 4;
                if (red && (pixels[i] < 220 || pixels[i+1] > 35 || pixels[i+2] > 35)) obscured++;
                if (!red && pixels[i+1] > 12) outside++;
            }
            for (let x = left + 6; x <= right - 6; x++) {
                sample(x, 2, true);
                sample(x, bottom - 2, true);
                sample(x, 0, false);
                sample(x, bottom, false);
            }
            for (let y = 6; y < bottom - 5; y++) {
                sample(left + 2, y, true);
                sample(right - 2, y, true);
            }
            // Raw layout boxes include scrolled-out text. IntersectionObserver
            // reports the visible part after applying ancestor clips.
            const leaks = await new Promise<string[]>(resolve => {
                const observer = new IntersectionObserver(entries => {
                    observer.disconnect();
                    resolve(entries.filter(({ isIntersecting, intersectionRect: r }) => isIntersecting &&
                        (r.top < 3 || r.bottom > bottom - 2 || r.left < left + 3 || r.right > right - 2))
                        .map(entry => entry.target.tagName));
                });
                el.querySelectorAll('*').forEach(child => observer.observe(child));
            });
            return { obscured, outside, leaks };
        }, png.toString('base64'));
        expect.soft(result).toEqual({ obscured: 0, outside: 0, leaks: [] });
    };
    for (const y of [300, 550, 850]) {
        await reader.evaluate((el, y) => el.scrollTop = y, y);
        await check();
    }
    await page.emulateMedia({ reducedMotion: 'reduce' });
    if (browserName === 'webkit') await page.keyboard.press('PageDown');
    else if (isMobile) await drag(page, 0, -200);
    else await page.mouse.wheel(0, 240);
    await check();
});
