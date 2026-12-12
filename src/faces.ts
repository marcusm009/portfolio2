export const faces = ['about', 'resume', 'contact', 'projects'] as const;
const aliases = new Map<string, typeof faces[number]>([
    ['#babylon-js', 'about'],
    ['#new-horizons', 'resume'],
    ['#form', 'contact'],
    ['#video', 'projects'],
]);

export function parseFace(hash: string) {
    const target = aliases.get(hash) ?? (hash.startsWith('#') ? hash.slice(1) : undefined);
    const index = faces.findIndex(slug => slug === target);
    return index < 0 ? undefined : index;
}

export function nextHash(index: number, current: string) {
    const slug = faces[index];
    if (slug && current !== "#" + slug) return '#' + slug;
}

// Count a face within about 30 degrees of its outward normal.
export function explore(visited: number, index: number, camera: { x: number, y: number, z: number }) {
    const { x, y, z } = camera;
    return faces[index] && z < 0 && 3 * (x*x + y*y) <= z*z ? visited | (1 << index) : visited;
}

export function plainPath(index?: number) {
    const slug = faces[index ?? 0] ?? 'about';
    return slug === 'resume' ? 'about/#resume' : slug + '/';
}

export function syncFace(index: number | undefined, current = location.hash, target: Pick<History, 'state' | 'replaceState'> = history) {
    if (index === undefined) return;
    const hash = nextHash(index, current);
    if (hash) target.replaceState(target.state, '', hash);
}
