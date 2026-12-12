import { expect, it } from 'vitest';
import { faces, nextHash, parseFace } from './faces';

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
