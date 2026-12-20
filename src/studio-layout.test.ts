import { expect, it } from 'vitest';
import { fov, framing, glide, selection, slot, titles } from './studio-layout';

it('maps the number row and Escape without changing selection on unrelated keys', () => {
    expect(['1', '2', '3', '4'].map(key => selection(key, null))).toEqual([0, 1, 2, 3]);
    expect(selection('5', 1)).toBe(1);
    expect(selection('Escape', 0)).toBeNull();
});

it.each([1440 / 900, 390 / 844])('keeps the desk subjects inside the frustum at aspect %f', aspect => {
    const { distance, compact, elevation, y } = framing(aspect, false);
    const c = Math.cos(elevation);
    const s = Math.sin(elevation);
    function visible(x: number, height: number, z: number) {
        const depth = distance + z * c - (height - y) * s;
        const half = depth * Math.tan(fov / 2);
        expect(Math.abs(x)).toBeLessThan(half * aspect);
        expect(Math.abs((height - y) * c + z * s)).toBeLessThan(half);
    }
    for (const i of titles.keys()) {
        const home = slot(i, compact);
        visible(Math.abs(home.x) + .9, home.y + 1.28, home.z);
        visible(Math.abs(home.x) + .9, home.y - 1.28, home.z);
    }
    visible(compact ? 3.42 : 5.63, .6, -3.15);
    visible(compact ? -3.65 : 5.9, 1.7, compact ? -2.7 : .15);
});

it.each([1440 / 900, 390 / 844])('centers every folio ahead of the props at aspect %f', aspect => {
    const view = framing(aspect, true);
    const half = (view.distance - .08) * Math.tan(fov / 2);
    expect(half).toBeGreaterThan(1.28);
    expect(half * aspect).toBeGreaterThan(.9);
    expect(view.elevation).toBe(0);
    for (const i of titles.keys()) {
        expect(glide(i, view.compact, 0)).toEqual(slot(i, view.compact));
        const card = glide(i, view.compact, 1);
        expect(card.x).toBeCloseTo(0);
        expect(card.y).toBeCloseTo(view.y);
        expect(card.z).toBeCloseTo(view.z);
        expect(card.z).toBeLessThan(-3.2);
    }
});
