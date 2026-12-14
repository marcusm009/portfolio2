import { expect, it } from 'vitest';
import { board, levels } from './levels';
import { start, step, finished, type Action } from './puzzle';

function solve(index: number, disable = '') {
    const level = levels[index];
    const grid = { ...level, at(x: number,z: number) {
        const tile = level.at(x,z);
        if (tile !== disable) return tile;
        // Remove glass entirely to prove a crossing is necessary.
        return tile === 'F' ? undefined : '#';
    }};
    const queue = [{ state: start(), path: '' }];
    const seen = new Set<string>();
    for (const {state,path} of queue) {
        if (finished(index,state)) return path;
        for (const key of ['w','a','s','d','swap'] as Action[]) {
            if (key === disable) continue;
            const next = step(grid,state,key);
            const id = JSON.stringify(next.state);
            if (next.fall || seen.has(id)) continue;
            seen.add(id);
            queue.push({ state: next.state, path: path + (key === 'swap' ? ' ' : key) });
        }
    }
}

const minima = [3,8,6,4,8,9,10,10,13,17];
it.each(levels.map((level,i) => [i,level.name] as const))('minimum for %i %s', index => {
    const path = solve(index);
    process.stdout.write(`Level ${index+1}: ${path?.length} moves (${path})\n`);
    expect(path?.length).toBe(minima[index]);
    if (index >= 8) expect(solve(index,'swap')).toBeUndefined();
    for (const tile of ['O','X','T','F']) {
        if (levels[index].cells.some(c => c.tile === tile)) expect(solve(index,tile)).toBeUndefined();
    }
});

it('crosses cracks flat, breaks upright and starts fresh', () => {
    const flat = step(board(['SFFFG']),start(),'d');
    expect(flat.fall).toBeUndefined();
    const broken = step(board(['SFFFG']),flat.state,'d');
    expect(broken.state.broken).toEqual({x:0,y:1,z:-3});
    expect(broken.fall?.result.kind).toBe('miss');
    expect(start().broken).toBeUndefined();
});

it('distinguishes round and heavy pressure and reverses toggles', () => {
    const grid = board(['SO#XG']);
    const flat = step(grid,start(),'d').state;
    expect(flat.closed).toBe(true);
    expect(step(grid,flat,'d').state.closed).toBe(false);
    expect(step(board(['SX##G']),start(),'d').state.closed).toBe(false);
});

it('checks bridge support before and after operation', () => {
    const closed = {...start(), closed:true};
    expect(step(board(['SBBG']),start(),'d').fall?.result.kind).toBe('miss');
    expect(step(board(['SOBG'],'','close'),closed,'d').fall).toBeUndefined();
    expect(step(board(['SOBG'],'','open'),closed,'d').fall?.result.kind).toBe('overhang');
    const cubes = { ...closed, pieces: [0,-3].map(z => ({x:0,y:.5,z})) };
    expect(step(board(['SO#BG']),cubes,'d').fall?.index).toBe(1);
    expect(step(board(['SX#BG']),cubes,'d').state.closed).toBe(true);
});

it('teleports, swaps, merges along a row and only wins upright', () => {
    const grid = levels[5];
    let state = start();
    for (const key of ['d','d','swap'] as const) state = step(grid,state,key).state;
    expect(state.active).toBe(1);
    expect(state.pieces).toHaveLength(2);
    for (const key of ['d','a','swap','d','d','s','s','s','a'] as const) state = step(grid,state,key).state;
    expect(state.pieces).toHaveLength(1);
    expect(finished(5,state)).toBe(false);
    expect(finished(5,step(grid,state,'d').state)).toBe(true);
    expect(finished(5,{ ...state, pieces: [{...grid.goal,y:.5},{x:0,y:.5,z:0}] })).toBe(false);
});

it('signals pressure separately from actual bridge changes', () => {
    const grid = board(['SO#XG']);
    const flat = step(grid, start(), 'd');
    expect(flat.cues).toEqual(['light', 'extend']);
    expect(step(grid, flat.state, 'd').cues).toEqual(['heavy', 'retract']);
    expect(step(board(['SO#G'], '', 'close'), {...start(), closed: true}, 'd').cues).toEqual(['light']);
});
