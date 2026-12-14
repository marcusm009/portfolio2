import { levels } from './levels';

export function resumeState(cleared: number) {
    const count = Number.isInteger(cleared) ? Math.max(0, Math.min(cleared, levels.length)) : 0;
    const complete = count === levels.length;
    const index = Math.min(count, levels.length - 1);
    const label = count && !complete ? `Continue — Level ${index + 1} · ${levels[index].name}` : '';
    return { index, complete, label };
}
