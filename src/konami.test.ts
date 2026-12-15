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

it('requires two actual resets after the directions for the screen alternative', () => {
    const directions = [up, up, ...tail.slice(0, 6)];
    expect(run([...directions, 'reset', 'reset']).matched).toBe(true);
    for (const suffix of [['b','b'], ['reset','a'], ['b','reset'], ['reset']]) {
        expect(run([...directions, ...suffix]).matched).toBe(false);
    }
    expect(run(['reset','reset']).matched).toBe(false);
});
