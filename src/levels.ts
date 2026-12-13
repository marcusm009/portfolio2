// Rows run north (+X) to south. Columns run west to east (-Z) at the home camera.
function board(rows: string[]) {
    const start = rows.findIndex(row => row.includes('S'));
    const left = rows[start].indexOf('S');
    const cells = rows.flatMap((row, i) => [...row].flatMap((tile, j) =>
        tile === '.' ? [] : [{ x: start - i, z: left - j, tile }]));
    const goal = cells.find(cell => cell.tile === 'G')!;
    return {
        cells, goal,
        center: { x: start - (rows.length - 1) / 2, z: left - (rows[0].length - 1) / 2 },
        hasTile: (x: number, z: number) => cells.some(cell => cell.x === x && cell.z === z),
    };
}

export const levels = [
    board([
        '..###',
        '####G',
        '#S###',
    ]),
    board([
        '...###G',
        '...####',
        '..##...',
        '.###...',
        '####...',
        'S##....',
    ]),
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
