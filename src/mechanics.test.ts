import { expect, it } from 'vitest';
import { Matrix, Quaternion, Vector3, Viewport } from '@babylonjs/core';
import { applyRoll, hasSupport, planRoll, type Direction } from './Utilities';
import { hardwareScale } from './viewport';
import { cssMatrix } from './shapes/faces/HtmlFace';

it.each([[1, 1], [1.5, 2 / 3], [3, 0.5]])('bounds render scaling at DPR %s', (ratio, expected) => {
    expect(hardwareScale(ratio)).toBe(expected);
});

it.each([0.5, 1])('keeps small homogeneous w=%s unchanged', w => {
    const clip = Matrix.Identity();
    clip.setRowFromFloats(3, 0, 0, 0, w);
    const transform = cssMatrix(clip, 1, 2, 2);
    const values = transform.split('matrix3d(')[1].slice(0, -1).split(',').map(Number);
    expect(values[15]).toBe(w);
    expect(values[0]).toBe(1);
});

it.each([[390, 844, -4], [1440, 900, -4], [390, 844, -120]])('projects rotated face corners at %s × %s CSS pixels from z=%s', (w, h, z) => {
    const world = Matrix.Compose(Vector3.One(), Quaternion.RotationYawPitchRoll(.4, .2, -.3),
        new Vector3(.5, 1, 0));
    const view = Matrix.LookAtLH(new Vector3(-2, 3, z), Vector3.Up(), Vector3.Up());
    const vp = view.multiply(Matrix.PerspectiveFovLH(.8, w / h, .1, 1000, h <= w));
    const scale = .95 / 480;
    const transform = cssMatrix(world.multiply(vp), scale, w, h);
    const m = transform.split('matrix3d(')[1].slice(0, -1).split(',').map(Number);
    expect(m[15]).toBeCloseTo(8);
    for (const x of [-240, 240]) {
        for (const y of [-.975 / scale, .975 / scale]) {
            const projected = Vector3.Project(new Vector3(x * scale, -y * scale, 0), world, vp,
                new Viewport(0, 0, w, h));
            const component = (i: number) => m[i] * x + m[i + 4] * y + m[i + 12];
            expect(w / 2 + component(0) / component(3)).toBeCloseTo(projected.x, 3);
            expect(h / 2 + component(1) / component(3)).toBeCloseTo(projected.y, 3);
        }
    }
});

const size = new Vector3(1, 2, 1);
it('rolls around a stationary edge independently of intermediate frames', () => {
    const p = Vector3.Up(), q = Quaternion.Identity();
    const roll = planRoll(p, q, size, 'w');
    for (const t of [.1, .25, .5, .9, 1]) {
        applyRoll(roll, t, p, q);
        expect(Vector3.Distance(p, roll.pivot)).toBeCloseTo(Math.hypot(.5, 1));
    }
    expect(p.asArray()).toEqual([1.5, .5, 0]);
    applyRoll(roll, 1, p, q);
    expect(p.asArray()).toEqual([1.5, .5, 0]);
});

it('keeps the lowest corner on the ground through mixed rolls and their inverses', () => {
    const p = Vector3.Up(), q = Quaternion.Identity();
    const moves: Direction[] = ['w', 'a', 'w', 'd', 's', 'a', 'a', 'w'];
    const inverse = { w: 's', a: 'd', s: 'w', d: 'a' } as const;
    for (const key of [...moves, ...moves.reverse().map(k => inverse[k])]) {
        applyRoll(planRoll(p, q, size, key), 1, p, q);
        const m = Matrix.Compose(size, q, p).m;
        expect(p.y - (Math.abs(m[1]) + Math.abs(m[5]) + Math.abs(m[9])) / 2).toBeCloseTo(0);
    }
    expect(p.equalsWithEpsilon(Vector3.Up())).toBe(true);
    expect(Math.abs(q.w)).toBeCloseTo(1);
});

it('requires both ends to land on tiles across holes and negative boundaries', () => {
    const grid = {
        hasTile: (x: number, z: number) => Math.abs(x) <= 2 && Math.abs(z) <= 2 && !(x === 1 && z === 1),
    };
    expect(hasSupport(Vector3.Up(), grid)).toBe(true);
    expect(hasSupport(new Vector3(-1.5, .5, 0), grid)).toBe(true);
    expect(hasSupport(new Vector3(-2.5, .5, 0), grid)).toBe(false);
    expect(hasSupport(new Vector3(1, .5, .5), grid)).toBe(false);
    expect(hasSupport(new Vector3(1, .5, 1.5), grid)).toBe(false);
    expect(hasSupport(new Vector3(1, 1, 1), grid)).toBe(false);
});
