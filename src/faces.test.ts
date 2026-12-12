import { expect, it } from 'vitest';
import { explore, faces, nextHash, parseFace, plainPath, syncFace } from './faces';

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

it('counts distinct front-on views, excluding oblique and rear views', () => {
    const front = { x: 0, y: 0, z: -3 };
    expect(explore(0, 0, { ...front, z: 3 })).toBe(0);
    expect(explore(0, 0, { ...front, x: 2 })).toBe(0);
    let visited = 0;
    faces.forEach((_, i) => {
        visited = explore(visited, i, front);
        expect(explore(visited, i, front)).toBe(visited);
    });
    expect(visited).toBe(15);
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
    syncFace(3, '#video', target);
    syncFace(3, '#projects', target);
    expect(writes).toEqual([[target.state, '', '#projects']]);
});

it('maps selections to plain documents, defaulting to About', () => {
    expect(plainPath()).toBe('about/');
    expect(faces.map((_, i) => plainPath(i))).toEqual(['about/', 'about/#resume', 'contact/', 'projects/']);
});
