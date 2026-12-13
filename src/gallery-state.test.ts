import { expect, it } from 'vitest';
import { slide } from './gallery-state';

it('cycles through the gallery in either direction', () => {
    expect(slide(0, -1, 3)).toBe(2);
    expect(slide(2, 1, 3)).toBe(0);
    expect(slide(1, -1, 3)).toBe(0);
    expect(slide(0, 1, 1)).toBe(0);
});
