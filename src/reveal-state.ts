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
export function visit(state: Reveal, face: number, autoPlay = true): Reveal {
    const visited = state.visited | (faces[face] ? 1 << face : 0);
    const next = { ...state, face, visited, playing: false };
    // Only the visit that completes the set can open Play.
    return autoPlay && visited !== state.visited && !state.unlocked && visited === (1 << faces.length) - 1
        ? unlock(next) : next;
}

export function framing(aspect: number, cap: boolean, fov: number, horizontal: boolean, contain = false) {
    // Fit the full upright panel in landscape. Keep the portrait cover framing.
    const height = cap ? .95 : 1.95;
    const span = contain ? Math.max(.95 / aspect, height) * 1.04
        : aspect > 1 ? height * 1.04 : .99 * Math.min(.95 / aspect, height);
    const distance = span * (horizontal ? aspect : 1) / (2 * Math.tan(fov / 2));
    return { radius: (cap ? 1 : .5) + distance };
}

export const flightMs = 780;

// A board trip uses one docking interval. Face-to-face travel uses both.
// Keep the lens normal to the surface throughout each interval.
export function handoff(ms: number, leaving: boolean, entering: boolean, reduced: boolean) {
    const ease = (value: number) => {
        const t = Math.max(0, Math.min(1, value));
        return t*t*(3-2*t);
    };
    if (reduced) {
        const flight = Number(ms >= 80);
        return { flight, dock: Number(flight ? entering : leaving),
            opacity: ease(Math.abs(ms - 80) / 80), done: ms >= 160 };
    }
    const edge = 320;
    const start = leaving ? edge : 0;
    const end = start + flightMs;
    const flight = Math.max(0, Math.min(1, (ms - start) / (end - start)));
    const dock = ms < start ? ease(1 - ms / edge) : entering ? ease((ms - end) / edge) : 0;
    return { flight, dock, opacity: 1, done: ms >= end + (entering ? edge : 0) };
}
