import type { Phase } from './gameState';
import { levels } from './levels';

export const fresh = { moves: 0, attempts: 1, rolling: false };

export function count(run: typeof fresh, phase: Phase) {
    if (phase === 'falling' || phase === 'reset') return { ...fresh, attempts: run.attempts + 1 };
    if (phase === 'rolling') return { ...run, rolling: true };
    // Swap also emits ready. Only a supported landing ends a roll this way.
    if (phase === 'ready' && run.rolling) return { ...run, rolling: false, moves: run.moves + 1 };
    return run;
}

const key = 'portfolio-records-v1';
type Store = () => Pick<Storage, 'getItem' | 'setItem'>;

export function records(storage: Store) {
    const scores = new Map<number, number>();
    try {
        const data = JSON.parse(storage().getItem(key) ?? '{}');
        if (data && typeof data === 'object' && !Array.isArray(data)) {
            levels.forEach((_, index) => {
                const moves = data[index];
                if (Number.isSafeInteger(moves) && moves > 0) scores.set(index, moves);
            });
        }
    } catch { /* Invalid JSON or unavailable storage. */ }

    function save() {
        try { storage().setItem(key, JSON.stringify(Object.fromEntries(scores))); }
        catch { /* Keep session scores. */ }
    }
    return {
        best: (index: number) => scores.get(index),
        finish(index: number, moves: number) {
            if (!Number.isInteger(index) || !levels[index] || !Number.isSafeInteger(moves) || moves <= 0 ||
                moves >= (scores.get(index) ?? Infinity)) return false;
            scores.set(index, moves);
            save();
            return true;
        },
        clear() {
            scores.clear();
            save();
        },
    };
}
