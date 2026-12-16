import { preferences } from './preferences';
import { expect, it } from 'vitest';
import { count, fresh, records } from './records';

function store(value: string | null = null) {
    return () => records(() => ({
        getItem: () => value,
        setItem: (_, next) => { value = next; },
    }));
}

it('round trips only improvements per level and clears every score', () => {
    const load = store();
    const scores = load();
    expect(scores.finish(0, 7)).toBe(true);
    expect(scores.finish(1, 8)).toBe(true);
    expect(scores.finish(0, 3)).toBe(true);
    expect(scores.finish(0, 3)).toBe(false);
    expect(scores.finish(0, 5)).toBe(false);
    expect(load().best(0)).toBe(3);
    expect(load().best(1)).toBe(8);
    scores.clear();
    expect(scores.best(0)).toBeUndefined();
    expect(load().best(1)).toBeUndefined();
});

it('keeps valid entries only', () => {
    for (const raw of ['{', 'null', '[3]', 'true', '"3"']) expect(store(raw)().best(0)).toBeUndefined();
    const scores = store('{"0":3,"1":-1,"2":0,"3":2.5,"4":"6","5":1e30,"-1":2,"15":3,"1.2":4}')();
    expect(scores.best(0)).toBe(3);
    for (const index of [1,2,3,4,5,-1,15,1.2]) expect(scores.best(index)).toBeUndefined();
});

it('keeps scores in memory when storage throws', () => {
    const scores = records(() => { throw Error(); });
    expect(scores.finish(0, 3)).toBe(true);
    expect(scores.best(0)).toBe(3);
    scores.clear();
    expect(scores.best(0)).toBeUndefined();
});

it('counts landings once, ignores swaps and blocked input, and scores only the winning attempt', () => {
    const rolling = count(fresh, 'rolling');
    expect(rolling.moves).toBe(0);
    const landed = count(rolling, 'ready');
    expect(landed.moves).toBe(1);
    expect(count(landed, 'ready')).toBe(landed);
    const fall = count(count(landed, 'rolling'), 'falling');
    expect(count(fall, 'recovered')).toEqual({ ...fresh, attempts: 2 });
    const reset = count(count(fall, 'rolling'), 'reset');
    expect(reset).toEqual({ ...fresh, attempts: 3 });
    const win = count(count(count(reset, 'rolling'), 'ready'), 'dropping');
    expect(count(win, 'complete')).toEqual({ moves: 1, attempts: 3, rolling: false });
});

it('ignores previous campaign scores while keeping unlocked levels', () => {
    const data = new Map([['portfolio-records-v1', '{"2":6}'], ['portfolio-levels-v1', '10']]);
    const storage = () => ({
        getItem: (key: string) => data.get(key) ?? null,
        setItem: (key: string, value: string) => data.set(key,value),
    });
    expect(records(storage).best(2)).toBeUndefined();
    records(storage).finish(2,12);
    expect(records(storage).best(2)).toBe(12);
    expect(preferences(storage).cleared).toBe(10);
});
