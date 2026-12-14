export type Phase = 'ready' | 'rolling' | 'falling' | 'dropping' | 'complete' | 'reset' | 'recovered';

export function hud(phase: Phase) {
    const messages = {
        ready: '', dropping: '', complete: '', rolling: '', falling: 'Off the edge…',
        reset: 'Block reset', recovered: 'Off the edge · Block reset',
    };
    return { canRoll: phase === 'ready' || phase === 'reset' || phase === 'recovered', message: messages[phase] };
}

export function resetState(automatic: boolean) {
    return {
        phase: automatic ? 'recovered' : 'reset',
        position: [0, 1, 0],
        rotation: [0, 0, 0, 1],
    } as const;
}

export function shouldRecover(y: number, elapsedMs: number, reducedMotion: boolean) {
    return reducedMotion || y < -4 || elapsedMs >= 1500;
}

// The upright prism spans two units. Keep the feedback up for a short
// beat after the top passes the floor, including with reduced motion.
export function goalDrop(elapsedMs: number, reduced: boolean) {
    const t = reduced ? 1 : Math.min(1, elapsedMs / 700);
    return { y: 1 - 2.05 * t * t, visible: t < 1, complete: elapsedMs >= 1600 };
}
