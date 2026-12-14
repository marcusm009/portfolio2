import { expect, it } from 'vitest';
import { autoSnap } from './auto-snap';
import { home } from './navigation';

function setup(alpha = home.alpha + 1) {
    let time = 0;
    const view = { ...home, alpha };
    const snap = autoSnap(view, () => home, () => time);
    snap.interact();
    function at(ms: number, reduced = false) {
        time = ms;
        snap.advance(reduced);
        return view.alpha - home.alpha;
    }
    return { snap, at };
}

it('waits three seconds from the last input and eases for 650ms', () => {
    const { at, snap } = setup();
    expect(at(2000)).toBe(1);
    snap.interact();
    expect(at(4999)).toBe(1);
    expect(snap.phase).toBe('waiting');
    at(5000);
    expect(at(5325)).toBeCloseTo(.5);
    expect(at(5650)).toBe(0);
    expect(snap.phase).toBe('idle');
});

it('interrupts in place and discards pending work on navigation', () => {
    const { at, snap } = setup();
    at(3000);
    const mid = at(3300);
    snap.interact();
    expect(at(6299)).toBe(mid);
    snap.clear();
    expect(at(9000)).toBe(mid);
});

it('leaves equivalent angles alone', () => {
    const { at, snap } = setup(home.alpha + 2*Math.PI);
    expect(at(3000)).toBeCloseTo(2*Math.PI);
    expect(snap.phase).toBe('idle');
});

it('skips the ease for reduced motion', () => {
    const { at } = setup();
    expect(at(2999, true)).toBe(1);
    expect(at(3000, true)).toBe(0);
});
