export const faces = ['babylon-js', 'new-horizons', 'form', 'video'] as const;

export function parseFace(hash: string) {
    const index = faces.findIndex(slug => hash === '#' + slug);
    return index < 0 ? undefined : index;
}

export function nextHash(index: number, current: string) {
    const slug = faces[index];
    if (slug && parseFace(current) !== index) return '#' + slug;
}
