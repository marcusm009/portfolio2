import type { levels, Network } from './levels';

export const bridgeColors = {
    A: { name: 'teal', hex: '#32D5BA' },
    B: { name: 'amber', hex: '#FFCE42' },
    C: { name: 'violet', hex: '#B389FF' },
} as const satisfies Record<Network, { name: string, hex: string }>;

export function bridgeStatus(id: Network, open: boolean) {
    const { name } = bridgeColors[id];
    return name[0].toUpperCase() + name.slice(1) + ' bridge ' + (open ? 'opened' : 'retracted');
}

// Mark the first cell of each horizontal or vertical run.
export function letterAt(level: typeof levels[number], x: number, z: number) {
    const cell = level.cellAt(x, z);
    if (cell?.tile === 'B') {
        const continues = [level.cellAt(x + 1, z), level.cellAt(x, z + 1)]
            .some(other => other?.tile === 'B' && other.network === cell.network);
        if (continues) return;
    }
    return cell?.network;
}
