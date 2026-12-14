import { expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from './babylon';
import { TileGrid } from './ground/TileGrid';
import { HtmlRectangularPrism } from './shapes/HtmlRectangularPrism';
import { goalDrop, hud, resetState, shouldRecover } from './gameState';
import { follow, frame } from './viewport';

it('blocks rolls during motion and distinguishes manual and automatic resets', () => {
    expect(hud('rolling').canRoll).toBe(false);
    expect(hud('falling')).toEqual({ canRoll: false, message: 'Off the edge…' });
    expect(hud(resetState(false).phase)).toEqual({ canRoll: true, message: 'Block reset' });
    expect(hud(resetState(true).phase)).toEqual({ canRoll: true, message: 'Off the edge · Block reset' });
});

it('cancels an unfinished roll and accepts a new move after reset', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const engine = new NullEngine();
    const scene = new Scene(engine);
    try {
        const change = vi.fn();
        const block = new HtmlRectangularPrism(scene, [], new TileGrid(scene), change, vi.fn(), vi.fn());
        vi.spyOn(engine, 'getDeltaTime').mockReturnValue(50);
        block.move('w');
        scene.onBeforeAnimationsObservable.notifyObservers(scene);
        expect(block.mesh.position.x).toBeGreaterThan(0);
        block.reset();
        scene.onBeforeAnimationsObservable.notifyObservers(scene);
        expect(block.mesh.position.asArray()).toEqual([0, 1, 0]);
        expect(block.mesh.rotationQuaternion!.asArray()).toEqual([0, 0, 0, 1]);
        block.move('d');
        expect(change.mock.calls.flat()).toEqual(['rolling', 'reset', 'rolling']);
    } finally {
        engine.dispose();
        vi.unstubAllGlobals();
    }
});

it('recovers after dropping, timing out, or requesting reduced motion', () => {
    expect(shouldRecover(-4, 1499, false)).toBe(false);
    expect(shouldRecover(-4.01, 500, false)).toBe(true);
    expect(shouldRecover(0, 1500, false)).toBe(true);
    expect(shouldRecover(1, 0, true)).toBe(true);
});

it('damps equally over the same elapsed time at 30 and 120 fps', () => {
    const advance = (fps: number) => {
        let x = 3;
        for (let i = 0; i < fps / 10; i++) x = follow(x, 0, 1000 / fps);
        return x;
    };
    expect(advance(30)).toBeCloseTo(advance(120), 10);
    expect(advance(30)).toBeGreaterThan(0);
    expect(advance(30)).toBeLessThan(3);
    expect(follow(3, 0, 0)).toBe(3);
    expect(follow(3, 0, 16, true)).toBe(0);
});

it('fixes the shorter axis and widens the portrait field of view', () => {
    const phone = frame(390 / 844);
    const desktop = frame(1440 / 900);
    expect(phone.horizontal).toBe(true);
    expect(desktop.horizontal).toBe(false);
    expect(phone.fov).toBeGreaterThan(desktop.fov);
});

it('sinks through the floor before advancing, with identical timing for reduced motion', () => {
    expect(hud('dropping').canRoll).toBe(false);
    expect(hud('complete').canRoll).toBe(false);
    expect(goalDrop(0, false)).toEqual({ y: 1, visible: true, complete: false });
    expect(goalDrop(350, false).y).toBeCloseTo(.4875);
    expect(goalDrop(700, false).y).toBeLessThan(-1);
    expect(goalDrop(700, false).visible).toBe(false);
    expect(goalDrop(0, true)).toEqual(goalDrop(700, false));
    for (const reduced of [true, false]) {
        expect(goalDrop(1599, reduced).complete).toBe(false);
        expect(goalDrop(1600, reduced).complete).toBe(true);
    }
});
