import { expect, test } from '@playwright/test';
import { openFaces, openHome } from './helpers';

for (const mode of ['camera','roll']) {
    test(`continuous face and reader during ${mode} zoom`, async ({ page }) => {
        expect(await openHome(page, '?transition=' + mode)).toBe('ready');
        await openFaces(page);
        await page.locator('#unlock').click();
        await expect(page.locator('.scene')).toHaveAttribute('data-view','play');
        for (const label of ['About','Projects']) {
            const result = await page.evaluate(async label => {
                const scene = document.querySelector<HTMLElement>('.scene')!;
                const body = scene.querySelector<HTMLElement>(`.face .reading[aria-label="${label}"]`)!;
                const panel = body.parentElement!;
                async function sample(enter: boolean) {
                    const frames = [];
                    const scroll = body.scrollTop;
                    const selector = enter ? `[data-face="${label.toLowerCase()}"]` : '#unlock';
                    const button = scene.querySelector<HTMLButtonElement>(selector)!;
                    if (enter) button.click();
                    for (;;) {
                        const dock = Number(scene.style.getPropertyValue('--dock'));
                        if (dock > 0) {
                            const a = panel.getBoundingClientRect(), b = body.getBoundingClientRect();
                            const css = getComputedStyle(body);
                            // The docked scrollport extends behind the header. Its extra
                            // padding must place the article at the same projected origin.
                            const top = body.id === 'page'
                                ? b.top + parseFloat(css.paddingTop) - parseFloat(getComputedStyle(document.documentElement).fontSize)
                                : b.top;
                            frames.push({
                                dock, width: b.width, top, scroll: body.scrollTop - scroll,
                                error: Math.max(Math.abs(a.top - top), ...(['left','right','bottom'] as const).map(key =>
                                    Math.abs(a[key] - b[key]))),
                                color: css.backgroundColor, opacity: css.opacity,
                                backing: getComputedStyle(panel).backgroundColor,
                                steel: Number(getComputedStyle(panel, '::after').opacity),
                                canvas: Number(getComputedStyle(document.querySelector('canvas')!).opacity),
                            });
                        }
                        if (scene.dataset.view === (enter ? 'page' : 'play')) break;
                        if (!enter && scene.dataset.view === 'page') button.click();
                        await new Promise(requestAnimationFrame);
                    }
                    return frames;
                }
                const incoming = await sample(true);
                const same = document.querySelector('#page') === body;
                const toolbar = document.querySelector('#toolbar')!.getBoundingClientRect().bottom;
                body.scrollTop = 100;
                const outgoing = await sample(false);
                return { incoming, outgoing, same, toolbar };
            },label);
            expect(result.same).toBe(true);
            for (const frames of [result.incoming,result.outgoing.reverse()]) {
                expect(frames.length).toBeGreaterThan(3);
                let last = 0;
                let width = 0;
                for (const frame of frames) {
                    expect(frame.dock).toBeGreaterThanOrEqual(last);
                    expect(frame.dock - last).toBeLessThan(.35);
                    expect(frame.canvas).toBeCloseTo(1-frame.dock,3);
                    expect(frame.opacity).toBe('1');
                    // The transparent scrollport reveals the black face as its steel fades.
                    expect(frame.color).toBe('rgba(0, 0, 0, 0)');
                    expect(frame.backing).toBe('rgb(0, 0, 0)');
                    expect(frame.steel).toBeCloseTo(.26 * (1 - frame.dock), 3);
                    expect(frame.error).toBeLessThan(1);
                    expect(frame.width).toBeGreaterThanOrEqual(width - 1);
                    width = frame.width;
                    expect(Math.abs(frame.scroll)).toBeLessThanOrEqual(1);
                    last = frame.dock;
                }
                expect(Math.abs(frames[frames.length-1].top - result.toolbar)).toBeLessThan(3);
            }
        }
    });
}
