import { expect, it } from 'vitest';
import { handoff, framing, initial, modeFor, neighbor, net, route, unlock, visit } from './reveal-state';
import { faces } from './faces';

it('maps physical faces and aliases to a sideways capital T', () => {
    expect(net.map(([slug,label,x,y], i) => {
        expect(route('#' + slug)).toBe(i);
        expect(slug).toBe([...faces,'top','bottom'][i]);
        expect(label).toBeTruthy();
        return x * 10 + y;
    })).toEqual([12,22,32,42,11,13]);
    expect(route('#video')).toBe(1);
    expect(route('#missing')).toBe(-1);
});
it('moves focus along the net without jumping empty cells', () => {
    expect(neighbor(0, 'ArrowUp')).toBe(4);
    expect(neighbor(4, 'ArrowDown')).toBe(0);
    expect(neighbor(0, 'ArrowLeft')).toBe(-1);
    expect(neighbor(1, 'ArrowRight')).toBe(2);
    expect(neighbor(5, 'ArrowLeft')).toBe(-1);
});

it('counts main pages once and allows reader navigation to stay on the fourth page', () => {
    const state = [4,5,0,0,3,1].reduce((state, face) => visit(state, face), initial);
    const reading = visit(state, 2, false);
    expect(reading).toMatchObject({ playing: false, visited: 15 });
    expect(visit(reading, 0).playing).toBe(false);
    expect(state.playing).toBe(false);
    expect(state.visited).toBe(11);
    const done = visit(state,2);
    expect(done.playing).toBe(true);
    expect(visit(done,0)).toMatchObject({playing:false, unlocked:true, visited:15});
    expect(unlock(initial)).toMatchObject({playing:true, unlocked:true, visited:0});
});
it('prefers valid URL then saved mode then build then camera', () => {
    expect(modeFor('?transition=camera','roll')).toBe('camera');
    expect(modeFor('?transition=roll',null)).toBe('roll');
    expect(modeFor('?transition=bad','roll')).toBe('roll');
    expect(modeFor('', null)).toBe('camera');
    expect(modeFor('', null, 'roll')).toBe('roll');
    expect(modeFor('', 'camera', 'roll')).toBe('camera');
    expect(modeFor('?transition=no', 'bad', 'roll')).toBe('roll');
    expect(modeFor('', 'bad', 'ROLL')).toBe('camera');
});
it('covers portrait and fits the upright panel in landscape', () => {
    for (const aspect of [.3,.8,1,1.5,3]) for (const cap of [true,false]) {
        const {radius} = framing(aspect,cap,.84,aspect < 1);
        const h = 2 * (radius - (cap ? 1 : .5)) * Math.tan(.42) / Math.min(1,aspect);
        const height = cap ? .95 : 1.95;
        if (aspect > 1) {
            expect(h).toBeGreaterThan(height);
            expect(h * aspect).toBeGreaterThan(.95);
        } else {
            expect(h).toBeLessThan(height);
            expect(h * aspect).toBeLessThan(.95);
        }
    }
});
it('reverses the same docking curve with the lens stationary', () => {
    for (let ms = 0; ms <= 1100; ms += 10) {
        const incoming = handoff(ms,false,true,false);
        const outgoing = handoff(1100-ms,true,false,false);
        expect(incoming.dock).toBeCloseTo(outgoing.dock);
        expect(incoming.flight).toBeCloseTo(1-outgoing.flight);
        if (incoming.dock) expect(incoming.flight).toBe(1);
    }
    expect(handoff(710,true,true,false)).toMatchObject({ flight:.5, dock:0, done:false });
    expect(handoff(1420,true,true,false)).toMatchObject({ flight:1, dock:1, done:true });
});

it('only switches poses behind the reduced motion fade', () => {
    expect(handoff(0,false,true,true)).toMatchObject({ opacity:1, flight:0, dock:0 });
    expect(handoff(80,false,true,true)).toMatchObject({ opacity:0, flight:1, dock:1 });
    expect(handoff(160,true,false,true)).toMatchObject({ opacity:1, flight:1, dock:0, done:true });
});
