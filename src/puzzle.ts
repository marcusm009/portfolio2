import { landing, type Direction } from './Utilities';
import { footprint } from './ground/footprint';
import { levels, won } from './levels';

type Pose = { x: number, y: number, z: number };
export type State = {
    pieces: Pose[];
    active: number;
    closed: boolean;
    broken?: Pose;
};
export type Action = Direction | 'swap';

export function start(): State {
    return { pieces: [{ x: 0, y: 1, z: 0 }], active: 0, closed: false };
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

export function step(level: typeof levels[number], previous: State, key: Action) {
    const state = { ...previous, pieces: previous.pieces.slice() };
    const pieces = state.pieces;
    const support = {
        hasTile(x: number, z: number) {
            const tile = level.at(x,z);
            return !!tile && (tile !== 'B' || state.closed)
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
        return { state };
    }
    const p = pieces[state.active] = roll(pieces[state.active], key);
    const fall = check();
    if (fall) return { state, fall };

    const tiles = footprint(p).map(({ x,z }) => level.at(x,z));
    if (p.y === 1 && tiles.includes('F')) state.broken = p;
    if (tiles.includes('O') || (p.y === 1 && tiles.includes('X'))) {
        state.closed = level.action === 'toggle' ? !state.closed : level.action === 'close';
    }
    if (p.y === 1 && tiles.includes('T')) {
        pieces.splice(0,1,...['1','2'].map(id => {
            const { x,z } = level.cells.find(c => c.tile === id)!;
            return { x, y: .5, z };
        }));
    } else if (pieces.length === 2) {
        const [a,b] = pieces;
        if (Math.abs(a.x-b.x) + Math.abs(a.z-b.z) === 1) {
            pieces.splice(0,2,{ x: (a.x+b.x)/2, y: .5, z: (a.z+b.z)/2 });
            state.active = 0;
        }
    }
    return { state, fall: check() };
}
