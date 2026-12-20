export const titles = ['About', 'Projects', 'Résumé', 'Contact'];
export const fov = 0.68;

export function slot(index: number, compact: boolean) {
    const rear = compact && index < 2;
    return {
        x: compact ? (index % 2 - .5) * 1.91 : (index - 1.5) * 1.91 - 1.65,
        y: 1.5 + (compact ? 1.65 : 0) + (rear ? 2.48 : 0),
        z: rear ? 2.65 : compact ? 1.25 : .55,
    };
}

export function framing(aspect: number, reading: boolean) {
    const compact = aspect < 1;
    const width = reading ? 2.12 : compact ? 8.04 : 14.6;
    const height = reading ? 3.1 : compact ? 12 : 6.6;
    return {
        compact,
        distance: Math.max(height, width / aspect) / (2 * Math.tan(fov / 2)),
        elevation: reading ? 0 : compact ? .47 : .36,
        y: reading ? 2 : compact ? 2.95 : 1.35,
        z: reading ? -4.4 : 0,
    };
}

export function selection(key: string, current: number | null) {
    if (key === 'Escape') return null;
    return /^[1-4]$/.test(key) ? Number(key) - 1 : current;
}

export function glide(index: number, compact: boolean, progress: number) {
    const home = slot(index, compact);
    const t = progress * progress * (3 - 2 * progress);
    // Lift out of the slot before crossing the sorter and parcel.
    const travel = Math.max(0, (t - .14) / .86);
    return {
        x: home.x * (1 - travel * travel),
        y: home.y + (2 - home.y) * t + Math.sin(Math.PI * t) * (compact ? 2.25 : 1.44),
        z: home.z + (-4.4 - home.z) * travel,
    };
}
