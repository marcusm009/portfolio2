import { expect, test } from 'vitest';
import { resumeState } from './continue';
import { preferences } from './preferences';

test.each([
    [1, 'Narrow Crossing'], [2, 'Thin Ice'], [5, 'Twins'], [9, 'Reunion'],
] as const)('continues after %i clears', (count, name) => {
    expect(resumeState(count)).toEqual({
        index: count, complete: false, label: `Continue — Level ${count + 1} · ${name}`,
    });
});

test.each([0, -1, 1.5, NaN, Infinity])('starts fresh for %s', count => {
    expect(resumeState(count)).toEqual({ index: 0, complete: false, label: '' });
});

test.each([10, 11])('caps the board index for %i clears', count => {
    expect(resumeState(count)).toEqual({ index: 9, complete: true, label: '' });
});

test.each(['11', '05', '5.5', '5x'])('rejects invalid stored progress %s before resuming', value => {
    const settings = preferences(() => ({ getItem: () => value, setItem() {} }));
    expect(resumeState(settings.cleared).index).toBe(0);
});
