export type Phase = 'ready' | 'rolling' | 'falling' | 'reset' | 'recovered';

export function hud(phase: Phase) {
    const messages = {
        ready: '', rolling: '', falling: 'Off the edge…',
        reset: 'Block reset', recovered: 'Off the edge · Block reset',
    };
    return { canRoll: phase !== 'rolling' && phase !== 'falling', message: messages[phase] };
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
