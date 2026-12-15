import { expect, it } from 'vitest';
import { board, levels } from './levels';
import { start, step, finished, type Action } from './puzzle';

function solve(index: number, disable = '', freeSwap = false) {
    const level = levels[index];
    const grid = { ...level, cellAt(x: number,z: number) {
        const cell = level.cellAt(x,z);
        if (!cell) return;
        if (cell.tile === 'B') return cell.network === disable ? undefined : cell;
        if (cell.tile !== disable) return cell;
        // Remove glass entirely to prove a crossing is necessary.
        return cell.tile === 'F' ? undefined : { ...cell, tile: '#', action: undefined };
    }};
    const queue = [{ state: start(), path: '' }];
    const seen = new Set<string>();
    for (const {state,path} of queue) {
        if (finished(index,state)) return path;
        // Personal records count only rolls. Expand both active pieces at the same depth.
        const choices = [{ state, path }];
        if (freeSwap && state.pieces.length === 2) {
            choices.push({ state: step(grid,state,'swap').state, path: path + ' ' });
        }
        for (const choice of choices) {
            for (const key of ['w','a','s','d','swap'] as Action[]) {
                if (key === disable || (freeSwap && key === 'swap')) continue;
                const next = step(grid,choice.state,key);
                const id = JSON.stringify(next.state);
                if (next.fall || seen.has(id)) continue;
                seen.add(id);
                queue.push({ state: next.state, path: choice.path + (key === 'swap' ? ' ' : key) });
            }
        }
    }
}

const solutions = ['dwd', 'dwwdwwdd', 'dwddsd', 'dddd', 'ddwwssdd', 'ddddsssad',
    'wwssddddww', 'ddwwddssss', 'ddddaas d ssd', 'ddddaas ddd ssddd',
    'dddaww', 'aaddwwssdd', 'ddddwaaasaaww', 'ddddswaaw ddd wwddd', 'aaddwwssddwwssaaaassdddd'];
const minima = [3,8,6,4,8,9,10,10,13,17,6,10,13,19,24];
it.each(levels.map((level,i) => [i,level.name] as const))('minimum for %i %s', index => {
    const path = solve(index);
    process.stdout.write(`Level ${index+1}: ${path?.length} moves (${path})\n`);
    expect(path?.length).toBe(minima[index]);
    const solution = solutions[index];
    expect(solution.length).toBe(minima[index]);
    expect(solve(index,'',true)?.replace(/ /g, '').length).toBe(solution.replace(/ /g, '').length);
    let state = start();
    for (const key of solution) {
        const result = step(levels[index],state,key === ' ' ? 'swap' : key as Action);
        expect(result.fall).toBeUndefined();
        state = result.state;
    }
    expect(finished(index,state)).toBe(true);
    for (const id of new Set(levels[index].cells.filter(c => c.tile === 'B').map(c => c.network))) {
        expect(id).toBeDefined();
        expect(solve(index,id), 'Required bridge ' + id).toBeUndefined();
    }
    if (index === 8 || index === 9 || index === 13) expect(solve(index,'swap')).toBeUndefined();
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
