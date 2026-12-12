export const home = { alpha: Math.PI, beta: .48, radius: 8 };
type View = typeof home;
export const maxBeta = Math.PI / 2 - .05;

// ArcRotate measures azimuth from +X towards +Z and inclination from +Y.
export function faceView({ x, y, z }: { x: number, y: number, z: number }, alpha: number) {
    if (y < -.99) return null; // Against the floor
    return {
        alpha: y > .99 ? alpha : Math.atan2(z, x),
        beta: Math.min(maxBeta, Math.max(.05, Math.acos(Math.min(1, y)))),
        radius: 3.3,
    };
}

export function navigatorFor(view: View) {
    let goal: View | undefined;
    return {
        focus(target: View) {
            const diff = target.alpha - view.alpha;
            goal = { ...target, alpha: view.alpha + Math.atan2(Math.sin(diff), Math.cos(diff)) };
        },
        cancel() { goal = undefined; },
        advance(ms: number, reduced: boolean) {
            if (!goal) return;
            const weight = reduced ? 1 : -Math.expm1(-Math.max(0, ms) / 135);
            let done = true;
            for (const key of ['alpha', 'beta', 'radius'] as const) {
                view[key] += (goal[key] - view[key]) * weight;
                if (Math.abs(goal[key] - view[key]) > .0005) done = false;
            }
            if (done) {
                Object.assign(view, goal);
                goal = undefined;
            }
        },
    };
}

// Resolve normals only after landing. Reset can synchronously signal another landing.
export function faceSelection(goal: (index: number) => View | null, reset: () => void, focus: (view: View) => void) {
    let pending: number | undefined;
    let moving = false;
    function apply() {
        if (moving || pending === undefined) return;
        const index = pending;
        pending = undefined;
        let view = goal(index);
        if (!view) {
            reset();
            view = goal(index);
        }
        if (view) focus(view);
    }
    return {
        pick(index: number) { pending = index; apply(); },
        setMoving(value: boolean) { moving = value; apply(); },
    };
}
