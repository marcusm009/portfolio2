export function hardwareScale(dpr: number) {
    return 1 / Math.min(2, Math.max(1, dpr));
}
