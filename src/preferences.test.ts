import { expect, it } from 'vitest';
import { preferences } from './preferences';

it('defaults to colors alone and remembers both color blind settings', () => {
    const values = new Map<string, string>();
    const open = () => preferences(() => ({
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
    }));
    expect(open().colorBlind).toBe(false);
    open().saveColorBlind(true);
    expect(values.get('portfolio-color-blind-v1')).toBe('true');
    expect(open().colorBlind).toBe(true);
    open().saveColorBlind(false);
    expect(open().colorBlind).toBe(false);
});
