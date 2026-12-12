export const faces = ['babylon-js', 'new-horizons', 'form', 'video'] as const;

export function parseFace(hash: string) {
    const index = faces.findIndex(slug => hash === '#' + slug);
    return index < 0 ? undefined : index;
}

export function nextHash(index: number, current: string) {
    const slug = faces[index];
    if (slug && parseFace(current) !== index) return '#' + slug;
}

// Count a face within about 30 degrees of its outward normal.
export function explore(visited: number, index: number, camera: { x: number, y: number, z: number }) {
    const { x, y, z } = camera;
    return faces[index] && z < 0 && 3 * (x*x + y*y) <= z*z ? visited | (1 << index) : visited;
}
