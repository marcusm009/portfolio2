import { net } from './reveal-state';

const order = ['top', 'projects', 'about', 'resume', 'contact', 'bottom']
    .map(slug => net.findIndex(([name]) => name === slug));

export function adjacent(face: number, direction: -1 | 1, available: (index: number) => boolean) {
    const pages = order.filter(available);
    const i = pages.indexOf(face);
    return i < 0 ? undefined : pages[(i + direction + pages.length) % pages.length];
}

export function swipe(dx: number, dy: number, milliseconds: number) {
    if (milliseconds > 500 || Math.abs(dx) < 60 || Math.abs(dx) <= 1.75 * Math.abs(dy)) return 0;
    return dx < 0 ? 1 : -1;
}
