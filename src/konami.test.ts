import { expect, it } from 'vitest';
import { advance, initial } from './konami';

const up = 'ArrowUp';
const tail = ['ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'B', 'a'];
function run(keys: string[], delay = 0) {
    return keys.reduce((state, key, i) => advance(state, key, i * 500 + (i >= 2 ? delay : 0)), initial);
}

it('accepts the code and consumes the match', () => {
    const result = run([up, up, ...tail]);
    expect(result.matched).toBe(true);
    expect(advance(result, 'a', 5000).matched).toBe(false);
});
it('rejects wrong directions', () => expect(run([up, up, 'ArrowRight', ...tail]).matched).toBe(false));
it('restarts from a partial match', () => expect(run([up, up, 'ArrowDown', up, up, ...tail]).matched).toBe(true));
it('retains repeated ups', () => expect(run([up, up, up, up, ...tail]).matched).toBe(true));
it('ignores unrelated keys', () => expect(run([up, 'Tab', up, ...tail]).matched).toBe(true));
it('expires after three seconds between inputs', () => {
    expect(run([up, up, ...tail], 2500).matched).toBe(true);
    expect(run([up, up, ...tail], 2501).matched).toBe(false);
});

it('arms only for the final two letters and resets on any wrong input', () => {
    const armed = run([up, up, ...tail.slice(0, 6)]);
    expect(armed.armed).toBe(true);
    const last = advance(armed, 'b', 4000);
    expect(last.armed).toBe(true);
    expect(advance(last, 'a', 7000)).toMatchObject({ matched: true, armed: false });
    expect(advance(last, 'a', 7001).matched).toBe(false);
    for (const key of ['a', 'reset', up, 'Tab', 'p']) expect(advance(armed, key, 4000)).toEqual(initial);
    expect(advance(last, 'b', 4500)).toEqual(initial);
});

it.each([0, 10, 20, 30])('accepts consecutive inputs %i ms apart', delay => {
    const result = [up, up, ...tail].reduce((state, key, i) => {
        const next = advance(state, key, i * delay);
        expect(next.armed).toBe(i === 7 || i === 8);
        return next;
    }, initial);
    expect(result.matched).toBe(true);
});
