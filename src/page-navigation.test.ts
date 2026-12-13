import { expect, it } from 'vitest';
import { adjacent, swipe } from './page-navigation';

for (const pages of [[0,1,2,3], [4,0,1,2,3], [0,1,2,3,5], [4,0,1,2,3,5]]) {
    it('wraps in visible menu order with ' + pages.join(', '), () => {
        const available = (i: number) => pages.includes(i);
        pages.forEach((face, i) => {
            expect(adjacent(face, 1, available)).toBe(pages[(i + 1) % pages.length]);
            expect(adjacent(face, -1, available)).toBe(pages.at(i - 1));
        });
    });
}

it('accepts quick horizontal swipes and ignores small, diagonal, vertical and slow movements', () => {
    expect(swipe(-60, 10, 500)).toBe(1);
    expect(swipe(100, -40, 240)).toBe(-1);
    expect(swipe(59, 0, 200)).toBe(0);
    expect(swipe(-70, 40, 200)).toBe(0);
    expect(swipe(90, -300, 150)).toBe(0);
    expect(swipe(200, 0, 501)).toBe(0);
});
