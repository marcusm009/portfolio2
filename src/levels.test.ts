import { it, expect } from 'vitest';
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { applyRoll, hasSupport, planRoll, type Direction } from './Utilities';
import { levels, won, complete, completeAll, levelStatus } from './levels';
import { preferences } from './preferences';

it.each([[0, 'dwd'], [1, 'dwwdwwdd']] as const)('can solve board %i with %s', (level, moves) => {
    const grid = levels[level];
    const position = Vector3.Up(), rotation = Quaternion.Identity();
    expect(grid.hasTile(0, 0)).toBe(true);
    expect(grid.cells.filter(c => c.tile === 'G')).toHaveLength(1);
    expect(grid.cells.filter(c => c.tile === 'S')).toHaveLength(1);
    expect(hasSupport(new Vector3(-1.5, .5, 0), grid)).toBe(false);
    expect(won(level, { ...grid.goal, y: .5 })).toBe(false);
    [...moves].forEach((key, i) => {
        applyRoll(planRoll(position, rotation, new Vector3(1,2,1), key as Direction), 1, position, rotation);
        expect(hasSupport(position, grid)).toBe(true);
        expect(won(level, position)).toBe(i === moves.length - 1);
    });
});

it('requires sequential wins and preserves progress on replay', () => {
    expect(complete(0,1)).toBe(0);
    expect(complete(0,0)).toBe(1);
    expect(complete(1,1)).toBe(2);
    expect(complete(2,0)).toBe(2);
});

it('persists sound, progress and swipe controls independently', () => {
    const data = new Map<string,string>();
    const load = () => preferences(() => ({
        getItem: key => data.get(key) ?? null,
        setItem: (key,value) => data.set(key,value),
    }));
    expect(load()).toMatchObject({ cleared: 0, enabled: false, swipe: false });
    load().saveSwipe(true);
    load().saveProgress(1);
    load().saveSound(true);
    expect(load()).toMatchObject({ cleared: 1, enabled: true, swipe: true });
    load().saveSwipe(false);
    expect(load().swipe).toBe(false);
    load().saveProgress(2);
    load().saveSound(false);
    expect(load()).toMatchObject({ cleared: 2, enabled: false });
    load().saveProgress(levels.length);
    expect(load().cleared).toBe(levels.length);
    load().saveProgress(0);
    expect(load().cleared).toBe(0);
    for (const key of data.keys()) data.set(key, '2oops');
    expect(load()).toMatchObject({ cleared: 0, enabled: false, swipe: false });
    const blocked = preferences(() => { throw Error(); });
    blocked.saveProgress(2);
    blocked.saveSound(true);
    blocked.saveSwipe(true);
    expect(blocked).toMatchObject({ cleared: 0, enabled: false, swipe: false });
});

it('unlocks the same levels as consecutive wins from any saved progress', () => {
    const wins = levels.reduce((n, _, i) => complete(n,i), 0);
    for (const count of [0, 1, 2, wins]) {
        expect(completeAll(count)).toBe(wins);
        expect(completeAll(completeAll(count))).toBe(levels.length);
    }
});

it('names all fifteen stages and marks the progress boundary', () => {
    expect(new Set(levels.map(level => level.name.trim()).filter(Boolean)).size).toBe(15);
    expect([0,1,2].map(i => levelStatus(i,1))).toEqual(['cleared','available','locked']);
    expect(levels.every((_,i) => levelStatus(i,15) === 'cleared')).toBe(true);
});
