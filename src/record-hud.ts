import type { Phase } from './gameState';
import { count, fresh } from './records';

export function recordHud() {
    const counters = document.getElementById('counters')!;
    let run = fresh;
    function render() {
        counters.textContent = `Moves ${run.moves} · Attempts ${run.attempts}`;
    }
    render();
    return {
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
