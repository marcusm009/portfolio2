export function hardwareScale(dpr: number, lowPower = false) {
    return 1 / Math.min(lowPower ? 1 : 2, Math.max(1, dpr));
}

// Keep the board in view during a fall and frame the shorter viewport axis.
export function frame(aspect: number) {
    return { horizontal: aspect < 1, fov: aspect < 1 ? 0.94 : 0.84 };
}

export function follow(current: number, goal: number, dtMs: number, reducedMotion = false) {
    const weight = reducedMotion ? 1 : -Math.expm1(-Math.max(0, dtMs) / 90);
    return current + (goal - current) * weight;
}
