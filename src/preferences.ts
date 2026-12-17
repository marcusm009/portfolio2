import { levels } from './levels';

export type Channel = 'music' | 'sfx';

function volume(value: string | null) {
    if (!value || !/^-?\d+$/.test(value)) return 100;
    return Math.max(0, Math.min(100, Number(value)));
}

type Store = () => Pick<Storage, 'getItem' | 'setItem'>;

export function preferences(storage: Store) {
    function read(key: string) {
        try { return storage().getItem(key); } catch { return null; }
    }
    function save(key: string, value: number | boolean) {
        try { storage().setItem(key, String(value)); } catch { /* Session state still works. */ }
    }
    const progress = 'portfolio-levels-v1';
    const swipe = 'portfolio-swipe-v1';
    const colorBlind = 'portfolio-color-blind-v1';
    const sound = 'portfolio-sound-v1';
    const value = read(progress);
    return {
        cleared: value && /^[1-9]\d*$/.test(value) && Number(value) <= levels.length ? Number(value) : 0,
        colorBlind: read(colorBlind) === 'true',
        saveColorBlind: (enabled: boolean) => save(colorBlind, enabled),
        swipe: read(swipe) === 'true',
        saveSwipe: (enabled: boolean) => save(swipe, enabled),
        volume: (channel: Channel) => volume(read(`portfolio-${channel}-volume-v1`)),
        saveVolume: (channel: Channel, percent: number) => save(`portfolio-${channel}-volume-v1`, volume(String(percent))),
        enabled: read(sound) === 'true',
        saveProgress: (count: number) => save(progress, count),
        saveSound: (enabled: boolean) => save(sound, enabled),
    };
}
