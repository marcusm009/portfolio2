import { expect, it } from 'vitest';
import { faceSelection, faceView, home, maxBeta, navigatorFor } from './navigation';

it('frames outward normals within orbit limits', () => {
    expect(faceView({x:0,y:0,z:-1}, 1)).toEqual({alpha:-Math.PI/2,beta:maxBeta,radius:3.3});
    expect(faceView({x:1,y:0,z:0}, 1)?.alpha).toBe(0);
    expect(faceView({x:0,y:1,z:0}, 2)).toMatchObject({alpha:2,beta:.05});
    expect(faceView({x:0,y:-1,z:0}, 1)).toBeNull();
});

it('takes the short arc independently of frame rate', () => {
    const run = (count: number) => {
        const view = {...home, alpha:3};
        const nav = navigatorFor(view);
        nav.focus({...home, alpha:-3});
        for (let i=0; i<count; i++) nav.advance(100/count, false);
        return view.alpha;
    };
    expect(run(1)).toBeGreaterThan(3);
    expect(run(1)).toBeCloseTo(run(10), 10);
});

it('yields to manual orbit and snaps under reduced motion', () => {
    const view = {...home, radius:8};
    const nav = navigatorFor(view);
    nav.focus(home);
    nav.advance(16, false);
    expect(view.radius).toBeGreaterThan(4);
    nav.cancel();
    view.alpha = 2;
    const manual = {...view};
    nav.advance(500, false);
    expect(view).toEqual(manual);
    nav.focus(home);
    nav.advance(16, true);
    expect(view).toEqual(home);
});

it('waits for landing, focuses the latest pick and allows repeats', () => {
    const focused: number[] = [];
    const selection = faceSelection(i => ({ ...home, alpha: i }), () => { throw Error('unexpected reset'); },
        view => focused.push(view.alpha));
    selection.setMoving(true);
    selection.pick(1);
    selection.pick(3);
    expect(focused).toEqual([]);
    selection.setMoving(false);
    selection.pick(3);
    expect(focused).toEqual([3, 3]);
});

it('recomputes an underside once after a synchronous reset', () => {
    let resets = 0;
    const focused: unknown[] = [];
    const selection = faceSelection(() => resets ? home : null, () => {
        resets++;
        selection.setMoving(false);
    }, view => focused.push(view));
    selection.pick(0);
    expect(resets).toBe(1);
    expect(focused).toEqual([home]);
});
