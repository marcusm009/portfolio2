import { footprint } from './ground/footprint';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';

export type Direction = 'w' | 'a' | 's' | 'd';

// A settled prism is axis aligned. Project its local dimensions onto the roll axis.
export function planRoll(position: Vector3, rotation: Quaternion, size: Vector3, key: Direction) {
    const alongX = key === 'w' || key === 's';
    const sign = key === 'w' || key === 'a' ? 1 : -1;
    const matrix = Matrix.Identity();
    rotation.toRotationMatrix(matrix);
    const i = alongX ? 0 : 2;
    const span = Math.abs(Math.round(matrix.m[i])) * size.x
        + Math.abs(Math.round(matrix.m[i + 4])) * size.y
        + Math.abs(Math.round(matrix.m[i + 8])) * size.z;
    const pivot = position.clone();
    pivot.y = 0;
    pivot[alongX ? 'x' : 'z'] += sign * span / 2;
    return {
        pivot,
        offset: position.subtract(pivot),
        axis: alongX ? new Vector3(0, 0, -sign) : new Vector3(sign, 0, 0),
        start: rotation.clone(),
    };
}

export function applyRoll(roll: ReturnType<typeof planRoll>, progress: number,
    position: Vector3, rotation: Quaternion) {
    Quaternion.RotationAxisToRef(roll.axis, progress * Math.PI / 2, rotation);
    roll.offset.rotateByQuaternionToRef(rotation, position);
    position.addInPlace(roll.pivot);
    rotation.multiplyInPlace(roll.start).normalize();
    if (progress === 1) {
        // The 1 × 2 × 1 block always lands on half-cell coordinates.
        position.set(Math.round(position.x * 2) / 2, Math.round(position.y * 2) / 2,
            Math.round(position.z * 2) / 2);
    }
}

// A settled 1 × 2 × 1 footprint spans at most two cells along a single axis.
type Grid = { hasTile(x: number, z: number): boolean };

export function landing(position: { x: number, z: number }, grid: Grid) {
    const cells = footprint(position);
    const missing = cells.filter(cell => !grid.hasTile(cell.x, cell.z));
    if (!missing.length) return { kind: 'supported' } as const;
    if (missing.length === cells.length) return { kind: 'miss' } as const;
    const { x, z } = missing[0];
    return { kind: 'overhang', direction: new Vector3(x - position.x, 0, z - position.z).scale(2) } as const;
}

export function hasSupport(position: Vector3, grid: Grid) {
    return landing(position, grid).kind === 'supported';
}
