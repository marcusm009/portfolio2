// Rows run north (+X) to south. Columns run west to east (-Z) at the home camera.
export type Network = 'A' | 'B' | 'C';
type Legend = Partial<Record<string, ['O' | 'X', Network, 'open' | 'close' | 'toggle']>>;

// a/b/c are spans. Each switch glyph maps to [pressure, target, action].
// O and X default to toggling A. Open connects, close retracts.
export function board(rows: string[], name = '', switches: Legend = {}) {
    const legend: Legend = { O: ['O','A','toggle'], X: ['X','A','toggle'], ...switches };
    const spans: Partial<Record<string, Network>> = { a: 'A', b: 'B', c: 'C' };
    if (rows.some(row => row.length !== rows[0].length)) throw Error('Uneven board: ' + name);
    const start = rows.findIndex(row => row.includes('S'));
    const left = rows[start].indexOf('S');
    const cells = rows.flatMap((row, i) => [...row].flatMap((glyph, j) => {
        if (glyph === '.') return [];
        const span = spans[glyph];
        if (!span && !legend[glyph] && !'#SGFT12'.includes(glyph)) throw Error('Unknown tile: ' + glyph);
        const [tile, network, action] = legend[glyph] ?? [span ? 'B' : glyph, span];
        return [{ x: start - i, z: left - j, tile, network, action }];
    }));
    const cellAt = (x: number, z: number) => cells.find(c => c.x === x && c.z === z);
    const goal = cells.find(cell => cell.tile === 'G')!;
    return {
        cells, goal, name, cellAt,
        // Enclose every tile corner and the highest point of a rolling 1×2 block.
        orbitExtent: Math.hypot(rows.length / 2, rows[0].length / 2, Math.sqrt(5) - .4),
        radius: Math.max(7.5, rows[0].length * 1.4, rows.length * 1.5),
        center: { x: start - (rows.length - 1) / 2, z: left - (rows[0].length - 1) / 2 },
        hasTile: (x: number, z: number) => !!cellAt(x,z),
    };
}

export const levels = [
    board([
        '..###',
        '####G',
        '#S###',
    ], 'First Steps'),
    board([
        '...###G',
        '...####',
        '..##...',
        '.###...',
        '####...',
        'S##....',
    ], 'Narrow Crossing'),
    board([
        '.#.G.##',
        '###FFF#',
        '##.S##F',
        '.###.##',
        '#######',
    ], 'Thin Ice'),
    board([
        '.O.####',
        '###G###',
        '##..##.',
        'a###...',
        '#S##...',
    ], 'Contact', { O: ['O','A','open'] }),
    board([
        '##X###.',
        '.G.###.',
        '##a####',
        '#######',
        '.##.###',
        '##..S..',
    ], 'Dead Weight'),
    board([
        'S##T...',
        '....###',
        '#2#1#.#',
        '.#.....',
        '####...',
        '..#G##.',
    ], 'Twins'),
    board([
        'S######',
        '######F',
        '#.##a.O',
        '####.F#',
        '#F#.###',
        '#.#..#G',
    ], 'Pressure'),
    board([
        '####..##',
        '###...##',
        'F####.##',
        'a.##S#F.',
        'G...###.',
        '.####X##',
    ], 'Fork'),
    board([
        'S##T....',
        '.....G##',
        'O.#.####',
        '#####.#.',
        '2a.#..##',
        '.##.##.#',
        '..#1#.##',
    ], 'Relay', { O: ['O','A','open'] }),
    board([
        'S##T....',
        '.....##.',
        '1.#####.',
        'a#.#..##',
        '####.###',
        '.##.GF#O',
        '2#..F#.#',
    ], 'Reunion'),
    board([
        '##.#.##.',
        '###.#.##',
        '#..###.#',
        '###a####',
        'bOG.####',
        '#.###S.#',
        '####...P',
    ], 'Double Take', { O: ['O','A','open'], P: ['O','B','open'] }),
    board([
        '..#.####',
        'S#######',
        'O#.#.###',
        '#...G#.#',
        '####b###',
        '#..##.##',
        '##.##Xa#',
    ], 'Counterweight', { O: ['O','A','open'], X: ['X','B','toggle'] }),
    board([
        '####..X#',
        '.#.#S###',
        '#######.',
        'Ob.#.###',
        'a#.#R###',
        '#G.###.#',
        '#######.',
    ], 'Backtrack', { O: ['O','A','open'], R: ['O','B','close'], X: ['X','B','toggle'] }),
    board([
        'S##T..O##',
        '........#',
        '#2a#b#1##',
        '#..#.....',
        'P.##.###.',
        '.#######.',
        '.#Z#.##cG',
        '.##.####.',
    ], 'Duet', { O: ['O','A','open'], P: ['O','B','open'], Z: ['X','C','toggle'] }),
    board([
        '##F.###P',
        '#XG#b###',
        '##.#.#..',
        '.##.##Oc',
        '##F##.##',
        '#.S###a#',
        '#######.',
    ], 'Full Circuit', { O: ['O','A','open'], X: ['X','B','toggle'], P: ['O','C','toggle'] }),
];

export function won(level: number, position: { x: number, y: number, z: number }) {
    const { x, z } = levels[level].goal;
    return position.y === 1 && position.x === x && position.z === z;
}

export function complete(cleared: number, level: number) {
    return level === cleared && level < levels.length ? cleared + 1 : cleared;
}

export function completeAll(cleared: number) {
    return levels.reduce((count, _, index) => complete(count, index), cleared);
}

export function levelStatus(index: number, cleared: number) {
    return index < cleared ? 'cleared' : index === cleared ? 'available' : 'locked';
}
