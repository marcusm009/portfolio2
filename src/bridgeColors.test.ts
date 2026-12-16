import { expect, it } from 'vitest';
import { bridgeColors, bridgeStatus, letterAt } from './bridgeColors';
import { levels } from './levels';

it('keeps a distinct color per network regardless of board order', () => {
    expect(Object.values(bridgeColors).map(c => c.name)).toEqual(['teal', 'amber', 'violet']);
    expect(new Set(Object.values(bridgeColors).map(c => c.hex)).size).toBe(3);
    expect(bridgeStatus('B', false)).toBe('Amber bridge retracted');
});

it('uses teal for the switch and single bridge tile on Contact', () => {
    const colors = levels[3].cells.flatMap(c => c.network ? [bridgeColors[c.network].name] : []);
    expect(colors).toEqual(['teal', 'teal']);
    expect(bridgeStatus('A', true)).toBe('Teal bridge opened');
});

it('pairs each switch with one matching letter per run', () => {
    const letters = (level: typeof levels[number], deck: boolean) => level.cells
        .filter(cell => (cell.tile === 'B') === deck)
        .map(cell => letterAt(level, cell.x, cell.z)).filter(Boolean).sort();
    for (const deck of [true, false]) {
        expect(letters(levels[3], deck)).toEqual(['A']);
        expect(letters(levels[14], deck)).toEqual(['A', 'B', 'C']);
    }
});
