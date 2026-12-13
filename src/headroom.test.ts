import { expect, it } from 'vitest';
import { headroom } from './headroom';

function trace(...positions: number[]) {
    let state = { hidden: false, anchor: 0 };
    return positions.map(top => (state = headroom(state, top, 180)).hidden);
}

it('keeps the header until content fills the viewport', () => {
    expect(trace(-30, 0, 180, 203, 204)).toEqual([false, false, false, false, true]);
});

it('accumulates small upward steps from the peak and ignores jitter', () => {
    expect(trace(250, 300, 296, 298, 293, 292)).toEqual([true, true, true, true, true, false]);
});

it('requires fresh downward travel after revealing and resets on Home', () => {
    expect(trace(400, 390, 380, 403, 404, 0)).toEqual([true, false, false, false, true, false]);
});

it('uses the compact divider height for both thresholds', () => {
    const start = { hidden: false, anchor: 0 };
    expect(headroom(start, 155, 132).hidden).toBe(false);
    const hidden = headroom(start, 156, 132);
    expect(hidden.hidden).toBe(true);
    expect(headroom(hidden, 148, 132).hidden).toBe(false);
});
