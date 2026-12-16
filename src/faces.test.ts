import { expect, it } from 'vitest';
import { faces, nextHash, parseFace, syncFace } from './faces';

it('round trips every HUD index and skips redundant replacements', () => {
    faces.forEach((slug, index) => {
        const hash = '#' + slug;
        expect(nextHash(index, '#unknown')).toBe(hash);
        expect(parseFace(hash)).toBe(index);
        expect(nextHash(index, hash)).toBeUndefined();
    });
});

it('ignores invalid fragments and indices', () => {
    for (const hash of ['', '#', 'form', '#%zz', '#unknown', '#form/']) {
        expect(parseFace(hash)).toBeUndefined();
    }
    expect(nextHash(-1, '')).toBeUndefined();
});

it.each([
    ['#babylon-js', 'about'],
    ['#new-horizons', 'resume'],
    ['#form', 'contact'],
    ['#video', 'projects'],
])('keeps %s pointing to %s', (legacy, slug) => {
    const index = parseFace(legacy)!;
    expect(faces[index]).toBe(slug);
    expect(nextHash(index, legacy)).toBe("#" + slug);
    expect(nextHash(index, '')).toBe('#' + slug);
    expect(parseFace(slug)).toBeUndefined();
});

it('replaces aliases once and preserves history state', () => {
    const writes: unknown[][] = [];
    const target = { state: { id: 2 }, replaceState: (...args: unknown[]) => writes.push(args) };
    syncFace(1, '#video', target);
    syncFace(1, '#projects', target);
    expect(writes).toEqual([[target.state, '', '#projects']]);
});
