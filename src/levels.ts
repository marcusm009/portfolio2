// Rows run north (+X) to south. Columns run west to east (-Z) at the home camera.
export function board(rows: string[], name = '', action: 'toggle' | 'open' | 'close' = 'toggle') {
    const start = rows.findIndex(row => row.includes('S'));
    const left = rows[start].indexOf('S');
    const cells = rows.flatMap((row, i) => [...row].flatMap((tile, j) =>
        tile === '.' ? [] : [{ x: start - i, z: left - j, tile }]));
    const goal = cells.find(cell => cell.tile === 'G')!;
    return {
        cells, goal, name, action,
        radius: Math.max(7.5, rows[0].length * 1.4, rows.length * 1.5),
        at: (x: number, z: number) => cells.find(c => c.x === x && c.z === z)?.tile,
        center: { x: start - (rows.length - 1) / 2, z: left - (rows[0].length - 1) / 2 },
        hasTile: (x: number, z: number) => cells.some(cell => cell.x === x && cell.z === z),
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
        'S#OBB#G',
        '.##....',
    ], 'Contact', 'close'),
    board([
        '...X...',
        '...#...',
        '...#...',
        'S###BBG',
    ], 'Dead Weight'),
    board([
        '....1##',
        '......#',
        'S##T..#',
        '....2#G',
    ], 'Twins'),
    board([
        'O.....G',
        '#.....B',
        '#.....B',
        'S###FF#',
        '.###...',
    ], 'Pressure'),
    board([
        '...X###',
        '...#..F',
        '...#..F',
        'S###..#',
        '...#..B',
        '...#..B',
        '...F##G',
    ], 'Fork'),
    board([
        '....1#O',
        '....B..',
        'S##TB..',
        '....2#G',
    ], 'Relay', 'close'),
    board([
        '....1#O..',
        '....B....',
        'S##TB....',
        '....2#F#G',
        '....###..',
    ], 'Reunion'),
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
