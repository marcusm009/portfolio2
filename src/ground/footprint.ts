// Settled centers lie on a tile or midway between two adjacent tiles.
export function footprint({ x, z }: { x: number, z: number }) {
    const first = { x: Math.floor(x), z: Math.floor(z) };
    return x === first.x && z === first.z ? [first] : [first, { x: Math.ceil(x), z: Math.ceil(z) }];
}
