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
        '.FF###.',
        'S##F##G',
        '.##....',
    ], 'Thin Ice'),
    board([
        '.##....',
        'S#Oaa#G',
        '.##....',
    ], 'Contact', { O: ['O','A','open'] }),
    board([
        '...X...',
        '...#...',
        '...#...',
        'S###aaG',
    ], 'Dead Weight'),
    board([
        '....1##',
        '......#',
        'S##T..#',
        '....2#G',
    ], 'Twins'),
    board([
        'O.....G',
        '#.....a',
        '#.....a',
        'S###FF#',
        '.###...',
    ], 'Pressure'),
    board([
        '...X###',
        '...#..F',
        '...#..F',
        'S###..#',
        '...#..a',
        '...#..a',
        '...F##G',
    ], 'Fork'),
    board([
        '....1#O',
        '....a..',
        'S##Ta..',
        '....2#G',
    ], 'Relay', { O: ['O','A','open'] }),
    board([
        '....1#O..',
        '....a....',
        'S##Ta....',
        '....2#F#G',
        '....###..',
    ], 'Reunion'),
    board([
        '...G##.',
        '...b...',
        '...b...',
        'S#OaP##',
        '.##.##.',
    ], 'Double Take', { O: ['O','A','open'], P: ['O','B','open'] }),
    board([
        '...X...',
        '...a...',
        '...a...',
        'O##SbbG',
        '.##....',
    ], 'Counterweight', { O: ['O','A','open'], X: ['X','B','toggle'] }),
    board([
        'G......',
        'b..####',
        'b..####',
        'S#Oa#RX',
        '.##.###',
    ], 'Backtrack', { O: ['O','A','open'], R: ['O','B','close'], X: ['X','B','toggle'] }),
    board([
        '....###..',
        '....2#P#G',
        'S##Tb....',
        '....a....',
        '....1##..',
        '......O..',
    ], 'Duet', { O: ['O','A','open'], P: ['O','B','open'] }),
    board([
        '...X..P',
        '...a..F',
        '...a..F',
        'O##Sbb#',
        'c...###',
        'c......',
        '#FF#FFG',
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
