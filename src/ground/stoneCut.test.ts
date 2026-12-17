import { expect, test } from 'vitest';
import { levels } from '../levels';
import { stoneCut } from './stoneCut';

test('stone cuts are stable, vary in orientation and differ across shared edges', () => {
    const cuts = new Set<string>();
    for (let x = -12; x <= 12; x++) {
        for (let z = -12; z <= 12; z++) {
            const cut = stoneCut(x, z);
            expect(stoneCut(x, z)).toEqual(cut);
            expect(stoneCut(x + 1, z).variant).not.toBe(cut.variant);
            expect(stoneCut(x, z + 1).variant).not.toBe(cut.variant);
            cuts.add(cut.variant + ':' + cut.turns);
        }
    }
    expect(cuts.size).toBe(6 * 4);
});

test('the opening board uses a unique slab and orientation pair per cell', () => {
    const cuts = levels[0].cells.map(({ x, z }) => JSON.stringify(stoneCut(x, z)));
    expect(new Set(cuts).size).toBe(cuts.length);
});
