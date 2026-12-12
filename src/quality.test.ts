import { expect, it } from 'vitest';
import { qualityPreference } from './quality';
import { hardwareScale } from './viewport';

it('persists both modes across sessions and limits pixel density', () => {
    const values = new Map<string, string>();
    const open = () => qualityPreference(() => ({
        getItem: key => values.get(key) ?? null,
        setItem: (key, value) => values.set(key, value),
    }));
    expect(open().lowPower()).toBe(false);
    open().save(true);
    expect(open().lowPower()).toBe(true);
    expect(hardwareScale(3, open().lowPower())).toBe(1);
    open().save(false);
    expect(open().lowPower()).toBe(false);
    expect(hardwareScale(3, open().lowPower())).toBe(.5);
});

it('allows unavailable storage', () => {
    const setting = qualityPreference(() => { throw new Error('blocked'); });
    expect(setting.lowPower()).toBe(false);
    expect(() => setting.save(true)).not.toThrow();
});
