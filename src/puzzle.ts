import { landing, type Direction } from './Utilities';
import { footprint } from './ground/footprint';
import { levels, won, type Network } from './levels';

type Pose = { x: number, y: number, z: number };
export type State = {
    pieces: Pose[];
    active: number;
    open: Record<Network, boolean>;
    broken?: Pose;
};
export type Action = Direction | 'swap';

export function start(): State {
    return { pieces: [{ x: 0, y: 1, z: 0 }], active: 0, open: { A: false, B: false, C: false } };
}

export function finished(index: number, state: State) {
    return state.pieces.length === 1 && won(index, state.pieces[0]);
}

function roll(p: Pose, key: Direction): Pose {
    const axis = key === 'w' || key === 's' ? 'x' : 'z';
    const height = Number.isInteger(p[axis]) ? .5 : 1;
    const sign = key === 'w' || key === 'a' ? 1 : -1;
    return { ...p, [axis]: p[axis] + sign * (height + p.y), y: height };
}

export type TileCue = 'swap' | 'split' | 'merge' | 'crack' | 'heavy' | 'light' | 'extend' | 'retract';

export function step(level: typeof levels[number], previous: State, key: Action) {
    const cues: TileCue[] = [];
    const fired: Network[] = [];
    const state = { ...previous, open: { ...previous.open }, pieces: previous.pieces.slice() };
    const pieces = state.pieces;
    const support = {
        hasTile(x: number, z: number) {
            const cell = level.cellAt(x,z);
            return !!cell && (cell.tile !== 'B' || !!cell.network && state.open[cell.network])
                && !(state.broken?.x === x && state.broken.z === z);
        },
    };
    function check() {
        for (const [index, pose] of pieces.entries()) {
            const result = landing(pose, support);
            if (result.kind !== 'supported') return { index, result };
        }
    }
    if (key === 'swap') {
        if (pieces.length === 2) state.active = 1 - state.active;
        if (pieces.length === 2) cues.push('swap');
        return { fired, state, cues };
    }
    const p = pieces[state.active] = roll(pieces[state.active], key);
    const fall = check();
    if (fall) return { fired, state, fall, cues };

    const cells = footprint(p).map(({ x,z }) => level.cellAt(x,z)!);
    if (p.y === 1 && cells.some(c => c.tile === 'F')) {
        state.broken = p;
        cues.push('crack');
    }
    for (const { tile, network, action } of cells) {
        if (!network || !action || (tile === 'X' && p.y !== 1)) continue;
        cues.push(tile === 'O' ? 'light' : 'heavy');
        const before = state.open[network];
        state.open[network] = action === 'toggle' ? !before : action === 'open';
        if (!fired.includes(network)) fired.push(network);
    }
    for (const id of fired) {
        if (previous.open[id] !== state.open[id]) cues.push(state.open[id] ? 'extend' : 'retract');
    }
    if (p.y === 1 && cells.some(c => c.tile === 'T')) {
        cues.push('split');
        pieces.splice(0,1,...['1','2'].map(id => {
            const { x,z } = level.cells.find(c => c.tile === id)!;
            return { x, y: .5, z };
        }));
    } else if (pieces.length === 2) {
        const [a,b] = pieces;
        if (Math.abs(a.x-b.x) + Math.abs(a.z-b.z) === 1) {
            cues.push('merge');
            pieces.splice(0,2,{ x: (a.x+b.x)/2, y: .5, z: (a.z+b.z)/2 });
            state.active = 0;
        }
    }
    return { fired, state, cues, fall: check() };
}
