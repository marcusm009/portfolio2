export const faces = ['about', 'projects', 'resume', 'contact'] as const;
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

export function syncFace(index: number | undefined, current = location.hash, target: Pick<History, 'state' | 'replaceState'> = history) {
    if (index === undefined) return;
    const hash = nextHash(index, current);
    if (hash) target.replaceState(target.state, '', hash);
}
