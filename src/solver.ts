import { levels } from './levels';
import { finished, start, step, type State } from './puzzle';

// Each BFS edge costs one scored roll. A space switches cubes for free
// immediately before that roll. Two consecutive swaps cancel each other.
export function solve(index: number, grid = levels[index], initial: State = start(), allowSwap = true) {
    const queue = [{ state: initial, path: '' }];
    const seen = new Set([JSON.stringify(initial)]);
    for (const { state, path } of queue) {
        if (finished(index, state)) return path;
        const choices = [{ state, path }];
        if (allowSwap && state.pieces.length === 2) {
            choices.push({ state: step(grid, state, 'swap').state, path: path + ' ' });
        }
        for (const choice of choices) {
            for (const key of ['w','a','s','d'] as const) {
                const next = step(grid, choice.state, key);
                if (next.fall) continue;
                const id = JSON.stringify(next.state);
                if (seen.has(id)) continue;
                seen.add(id);
                queue.push({ state: next.state, path: choice.path + key });
            }
        }
    }
}

export function rolls(path: string) {
    return path.replace(/ /g, '').length;
}
