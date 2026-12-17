// Alternate two sets of three slabs so edge neighbors always differ.
export function stoneCut(x: number, z: number) {
    let hash = Math.imul(x, 73856093) + Math.imul(z, 19349663) + 60;
    hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
    hash ^= hash >>> 16;
    return { variant: ((x + z) & 1) * 3 + (hash >>> 2) % 3, turns: hash & 3 };
}
