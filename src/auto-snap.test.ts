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

it('waits 1.5 seconds from the last input and eases for 650ms', () => {
    const { at, snap } = setup();
    expect(at(1000)).toBe(1);
    snap.interact();
    expect(at(2499)).toBe(1);
    expect(snap.phase).toBe('waiting');
    at(2500);
    expect(at(2825)).toBeCloseTo(.5);
    expect(at(3150)).toBe(0);
    expect(snap.phase).toBe('idle');
});

it('interrupts in place and discards pending work on navigation', () => {
    const { at, snap } = setup();
    at(1500);
    const mid = at(1800);
    snap.interact();
    expect(at(3299)).toBe(mid);
    snap.clear();
    expect(at(9000)).toBe(mid);
});

it('leaves equivalent angles alone', () => {
    const { at, snap } = setup(home.alpha + 2*Math.PI);
    expect(at(1500)).toBeCloseTo(2*Math.PI);
    expect(snap.phase).toBe('idle');
});

it('skips the ease for reduced motion', () => {
    const { at } = setup();
    expect(at(1499, true)).toBe(1);
    expect(at(1500, true)).toBe(0);
});
