import type { Phase } from './gameState';
import { count, fresh, records } from './records';

export function recordHud() {
    const scores = records(() => window.localStorage);
    const note = document.getElementById('result')!;
    const counters = document.getElementById('counters')!;
    let run = fresh;
    function render() {
        note.textContent = '';
        counters.textContent = `Moves ${run.moves} · Attempts ${run.attempts}`;
    }
    render();
    return {
        clear: scores.clear,
        best: scores.best,
        finish(level: number) {
            const moves = run.moves;
            const improved = scores.finish(level, moves);
            note.textContent = improved ? `New best! ${moves} moves`
                : `Cleared in ${moves} moves (best ${scores.best(level)})`;
            return improved;
        },
        start() {
            run = fresh;
            render();
        },
        update(phase: Phase) {
            const previous = run;
            run = count(run, phase);
            if (previous.moves !== run.moves || previous.attempts !== run.attempts) render();
        },
    };
}
