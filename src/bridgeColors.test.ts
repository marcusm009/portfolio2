import { expect, it } from 'vitest';
import { bridgeColors, bridgeStatus } from './bridgeColors';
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
