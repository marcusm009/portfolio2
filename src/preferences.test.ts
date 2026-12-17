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

it('stores channels independently and validates whole percentages', () => {
    const values = new Map<string, string>();
    const prefs = preferences(() => ({
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
    }));
    expect(prefs.volume('music')).toBe(100);
    prefs.saveVolume('music', 0);
    prefs.saveVolume('sfx', 63);
    expect(prefs.volume('music')).toBe(0);
    expect(prefs.volume('sfx')).toBe(63);
    for (const value of ['', ' ', 'NaN', '50%', '999', '1.2']) {
        values.set('portfolio-music-volume-v1', value);
        expect(prefs.volume('music')).toBe(100);
    }
    values.set('portfolio-music-volume-v1', '-5');
    expect(prefs.volume('music')).toBe(0);
    const blocked = preferences(() => { throw new Error('blocked'); });
    blocked.saveVolume('sfx', 20);
    expect(blocked.volume('sfx')).toBe(100);
});
