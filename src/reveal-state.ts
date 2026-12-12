import { faces, parseFace } from './faces';

export const net = [
    ['about', 'About', 2, 2], ['resume', 'Résumé', 3, 2],
    ['contact', 'Contact', 4, 2], ['projects', 'Projects', 1, 2],
    ['top', 'Top', 2, 1], ['bottom', 'Bottom', 2, 3],
] as const;
export function neighbor(index: number, key: string) {
    const [,,x,y] = net[index];
    const dx = Number(key === 'ArrowRight') - Number(key === 'ArrowLeft');
    const dy = Number(key === 'ArrowDown') - Number(key === 'ArrowUp');
    return net.findIndex(([, , col, row]) => col === x + dx && row === y + dy);
}

export type Mode = 'camera' | 'roll';
export function modeFor(search: string, saved: string | null, build?: string): Mode {
    for (const value of [new URLSearchParams(search).get('transition'), saved, build])
        if (value === 'roll' || value === 'camera') return value;
    return 'camera';
}
export function route(hash: string) {
    return parseFace(hash) ?? net.findIndex(([slug]) => '#' + slug === hash);
}
export const order = ['about', 'projects', 'resume', 'contact'].map(slug => faces.findIndex(f => f === slug));
export function adjacent(face: number, direction: number) {
    const i = order.indexOf(face);
    return i < 0 ? undefined : order[i + direction];
}

export interface Reveal {
    face: number;
    visited: number;
    unlocked: boolean;
    playing: boolean;
}
export const initial: Reveal = { face: 0, visited: 0, unlocked: false, playing: false };
export function unlock(state: Reveal) {
    return { ...state, unlocked: true, playing: true };
}
export function visit(state: Reveal, face: number): Reveal {
    const visited = state.visited | (order.includes(face) ? 1 << face : 0);
    const next = { ...state, face, visited, playing: false };
    return !state.unlocked && visited === (1 << faces.length) - 1 ? unlock(next) : next;
}

export function framing(aspect: number, cap: boolean, fov: number, horizontal: boolean) {
    const wide = aspect > 1;
    const width = !cap && wide ? 1.95 : .95;
    const height = !cap && !wide ? 1.95 : .95;
    // Cover the viewport inside the posts, with a small rounding margin.
    const span = Math.min(width / aspect, height) * (horizontal ? aspect : 1);
    return { wide, radius: (cap ? 1 : .5) + .99 * span / (2 * Math.tan(fov / 2)) };
}

export function intent() {
    let last = -Infinity, total = 0, blocked = -Infinity;
    return {
        pause(now: number) {
            blocked = now + 900;
            total = 0;
        },
        push(now: number, delta: number, edge: boolean) {
            const gap = now - last;
            last = now;
            if (!edge || gap > 200 || Math.sign(total) !== Math.sign(delta)) total = 0;
            if (!edge) return 0;
            if (now < blocked || (blocked > -Infinity && gap <= 200)) return 0;
            blocked = -Infinity;
            total += delta;
            if (Math.abs(total) < 64) return 0;
            this.pause(now);
            return Math.sign(delta);
        },
    };
}
