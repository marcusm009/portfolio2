import { expect, it } from 'vitest';
import { board, levels } from './levels';
import { start, step, finished, type Action } from './puzzle';
import { solve, rolls } from './solver';

function without(index: number, disable: string) {
    const level = levels[index];
    const grid = { ...level, cellAt(x: number,z: number) {
        const cell = level.cellAt(x,z);
        if (!cell) return;
        if (cell.tile === 'B') return cell.network === disable ? undefined : cell;
        // Keep retraction traps in place when disabling helpful switches.
        if (cell.action === 'close' || cell.tile !== disable) return cell;
        // Remove glass entirely to prove a crossing is necessary.
        return cell.tile === 'F' ? undefined : { ...cell, tile: '#', action: undefined };
    }};
    return solve(index, grid);
}

function replay(index: number, path: string) {
    let state = start();
    for (const key of path) {
        const result = step(levels[index], state, key === ' ' ? 'swap' : key as Action);
        expect(result.fall).toBeUndefined();
        state = result.state;
    }
    return state;
}

// Windows are in scored rolls. Swapping the active cube costs nothing.
const windows = [
    [3,3], [8,8], [12,13], [15,16], [16,18],
    [18,20], [21,23], [26,28], [26,29], [32,35],
    [32,35], [38,40], [41,44], [46,50], [53,60],
];
it.each(levels.map((level,i) => [i,level.name] as const))('minimum for %i %s', index => {
    const path = solve(index);
    expect(path).toBeDefined();
    const [min,max] = windows[index];
    const count = rolls(path!);
    expect(count).toBeGreaterThanOrEqual(min);
    expect(count).toBeLessThanOrEqual(max);
    if (index >= 2) expect(count).toBeGreaterThanOrEqual(10);
    expect(finished(index, replay(index, path!))).toBe(true);
    const level = levels[index];
    for (const id of new Set(level.cells.filter(c => c.tile === 'B').map(c => c.network))) {
        expect(id).toBeDefined();
        expect(without(index,id!), 'Required bridge ' + id).toBeUndefined();
    }
    if (level.cells.some(c => c.tile === 'T')) expect(solve(index,level,start(),false)).toBeUndefined();
    for (const tile of ['O','X','T','F']) {
        if (level.cells.some(c => c.tile === tile)) expect(without(index,tile)).toBeUndefined();
    }
});

it('taking the short return lane on Backtrack closes B and costs 18 extra rolls', () => {
    const shortcut = 'dsssasdwdwawdwsasdsasaw';
    expect(replay(12, shortcut.slice(0,-1)).open.B).toBe(true);
    const state = replay(12, shortcut);
    expect(state.open.B).toBe(false);
    const remaining = solve(12, levels[12], state);
    expect(rolls(shortcut) + rolls(remaining!) - rolls(solve(12)!)).toBe(18);
});

it.each([[5,'dda'], [8,'ddawa wwsds'], [9,'dd dwwddwwdddsssdw ssdddwwdddss']] as const)(
    'an early merge on board %i leaves a supported but stranded block', (index,path) => {
        const state = replay(index,path);
        expect(state.pieces).toHaveLength(1);
        expect(solve(index,levels[index],state)).toBeUndefined();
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
    expect(flat.open.A).toBe(true);
    expect(step(grid,flat,'d').state.open.A).toBe(false);
    expect(step(board(['SX##G']),start(),'d').state.open.A).toBe(false);
});

it('checks bridge support before and after operation', () => {
    const connected = {...start(), open: { ...start().open, A: true }};
    expect(step(board(['SaaG']),start(),'d').fall?.result.kind).toBe('miss');
    expect(step(board(['SOaG'],'',{O:['O','A','open']}),connected,'d').fall).toBeUndefined();
    expect(step(board(['SOaG'],'',{O:['O','A','close']}),connected,'d').fall?.result.kind).toBe('overhang');
    const cubes = { ...connected, pieces: [0,-3].map(z => ({x:0,y:.5,z})) };
    expect(step(board(['SO#aG']),cubes,'d').fall?.index).toBe(1);
    expect(step(board(['SX#aG']),cubes,'d').state.open.A).toBe(true);
});

it('teleports, swaps, merges along a row and only wins upright', () => {
    const grid = levels[5];
    let state = start();
    for (const key of ['d','d','swap'] as const) state = step(grid,state,key).state;
    expect(state.active).toBe(1);
    expect(state.pieces).toHaveLength(2);
    state = replay(5, 'dda');
    expect(state.pieces).toHaveLength(1);
    expect(state.pieces[0].z).toBe(-1.5);
    expect(finished(5,state)).toBe(false);
    expect(finished(5,replay(5,solve(5)!))).toBe(true);
    expect(finished(5,{ ...state, pieces: [{...grid.goal,y:.5},{x:0,y:.5,z:0}] })).toBe(false);
});

it('signals pressure separately from actual bridge changes', () => {
    const grid = board(['SO#XG']);
    const flat = step(grid, start(), 'd');
    expect(flat.cues).toEqual(['light', 'extend']);
    expect(step(grid, flat.state, 'd').cues).toEqual(['heavy', 'retract']);
    expect(step(board(['SO#G'], '', {O:['O','A','open']}), {...start(), open: { ...start().open, A: true }}, 'd').cues).toEqual(['light']);
});

it('fires both contacted circles, then retracts only the targeted span', () => {
    const grid = board(['SOPXabG'], '', {
        O: ['O','A','open'], P: ['O','B','open'], X: ['X','B','close'],
    });
    const initial = start();
    const both = step(grid, initial, 'd');
    expect(initial.open).toEqual({ A: false, B: false, C: false });
    expect(both.state.open).toEqual({ A: true, B: true, C: false });
    expect(both.cues).toEqual(['light','light','extend','extend']);
    const single = step(grid, both.state, 'd');
    expect(single.fired).toEqual(['B']);
    expect(single.cues).toEqual(['heavy','retract']);
    expect(single.state.open).toEqual({ A: true, B: false, C: false });
    expect(step(grid, single.state, 'd').fall?.result.kind).toBe('overhang');
    expect(step(grid, single.state, 'a').cues).toEqual(['light','light','extend']);
});

it('rejects uneven rows and undeclared switch glyphs', () => {
    expect(() => board(['S#','G'])).toThrow('Uneven board');
    expect(() => board(['SPbG'])).toThrow('Unknown tile');
});
