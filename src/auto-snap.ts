import type { home } from './navigation';

type View = typeof home;
const idleMs = 3000;
const duration = 650;

export function autoSnap(view: View, defaults: () => View, now: () => number) {
    let due: number | undefined;
    let ease: { start: number; from: View; to: View } | undefined;
    function clear() {
        due = undefined;
        ease = undefined;
    }
    return {
        get phase() { return ease ? 'returning' : due === undefined ? 'idle' : 'waiting'; },
        get due() { return due; },
        clear,
        interact() {
            ease = undefined;
            due = now() + idleMs;
        },
        advance(reduced: boolean, stopInertia?: () => void) {
            if (due === undefined) return;
            const time = now();
            if (time < due) return;
            if (!ease) {
                stopInertia?.();
                const { alpha, beta, radius } = view;
                const to = defaults();
                const diff = to.alpha - alpha;
                const turn = Math.atan2(Math.sin(diff), Math.cos(diff));
                if (Math.abs(turn) < .0005 && Math.abs(to.beta-beta) < .0005 && Math.abs(to.radius-radius) < .0005) {
                    clear();
                    return;
                }
                ease = { start: time, from: { alpha, beta, radius }, to: { ...to, alpha: alpha + turn } };
            }
            const t = reduced ? 1 : Math.min(1, (time - ease.start) / duration);
            const weight = t*t*(3-2*t);
            for (const key of ['alpha', 'beta', 'radius'] as const) {
                view[key] = ease.from[key] + (ease.to[key] - ease.from[key]) * weight;
            }
            if (t === 1) clear();
        },
    };
}
