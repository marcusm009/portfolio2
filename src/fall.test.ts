import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import HavokPhysics from '@babylonjs/havok';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { HavokPlugin, Scene, Vector3 } from './babylon';
import { landing } from './Utilities';
import { TileGrid } from './ground/TileGrid';
import { finished } from './puzzle';
import { levels } from './levels';
import { Chest } from './shapes/Chest';

it.each([[1, 0], [-1, 0], [0, 1], [0, -1]])('tips toward the missing cell (%i, %i)', (x, z) => {
    const grid = { hasTile: (i: number, j: number) => i !== x || j !== z };
    expect(landing(new Vector3(x / 2, .5, z / 2), grid)).toEqual({
        kind: 'overhang', direction: new Vector3(x, 0, z),
    });
    expect(landing(new Vector3(x, 1, z), grid).kind).toBe('miss');
    expect(landing(Vector3.Up(), grid).kind).toBe('supported');
});

it('drops a half-supported block as quickly as a full miss and honors reduced motion', async () => {
    const havok = await HavokPhysics({
        wasmBinary: readFileSync('node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm'),
    });
    const motion = { matches: false };
    vi.stubGlobal('matchMedia', () => motion);
    const engine = new NullEngine();
    const scene = new Scene(engine);
    try {
        scene.enablePhysics(new Vector3(0, -9.81, 0), new HavokPlugin(true, havok));
        const grid = new TileGrid(scene);
        grid.build(levels[0]);
        const change = vi.fn();
        const block = new Chest(scene, grid, change, vi.fn());
        expect(block.mesh.getChildMeshes().filter(m => m.name === 'envelope').map(m => m.position.y))
            .toEqual([-.982,.982]);
        expect(scene.getMaterialByName('scarlet')).toBeNull();
        const dt = 1000 / 60;
        vi.spyOn(engine, 'getDeltaTime').mockReturnValue(dt);
        function tick() {
            scene.onBeforeAnimationsObservable.notifyObservers(scene);
            scene.getPhysicsEngine()!._step(dt / 1000);
        }
        function fall(key: 's' | 'a') {
            change.mockClear();
            block.move(key);
            for (let i = 0; i < 15 && change.mock.calls.length === 1; i++) tick();
            expect(change).toHaveBeenLastCalledWith('falling');
            let frames = 0;
            while (change.mock.calls.length === 2 && frames < 90) {
                tick();
                frames++;
                if (frames === 10 && key === 'a') expect(block.mesh.position.z).toBeGreaterThan(1.5);
            }
            expect(change).toHaveBeenLastCalledWith('recovered');
            expect(block.mesh.position.asArray()).toEqual([0, 1, 0]);
            return frames * dt;
        }
        const full = fall('s');
        expect(full).toBeLessThan(1100);
        expect(Math.abs(fall('a') - full)).toBeLessThan(250);
        motion.matches = true;
        expect(fall('a')).toBe(dt);
        block.drop();
        expect(block.mesh.isEnabled()).toBe(false);
        block.reset();
        expect(block.mesh.isEnabled()).toBe(true);
    } finally {
        engine.dispose();
        vi.unstubAllGlobals();
    }
});

it('opens the Level 1 inbox for the upright chest and closes it before advancing', async () => {
    const havok = await HavokPhysics({
        wasmBinary: readFileSync('node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm'),
    });
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    const engine = new NullEngine();
    const scene = new Scene(engine);
    try {
        scene.enablePhysics(new Vector3(0, -9.81, 0), new HavokPlugin(true, havok));
        const grid = new TileGrid(scene);
        grid.build(levels[0]);
        let now = 0;
        const change = vi.fn();
        const chest = new Chest(scene, grid, change, vi.fn(), () => now);
        const flap = scene.getMeshByName('inbox flap')!;
        const tick = () => scene.onBeforeAnimationsObservable.notifyObservers(scene);
        vi.spyOn(engine, 'getDeltaTime').mockReturnValue(50);
        for (const direction of ['d','w','d'] as const) {
            expect(finished(0,chest.state)).toBe(false);
            chest.move(direction);
            for (let frame = 0; frame < 4; frame++) tick();
        }
        expect(finished(0,chest.state)).toBe(true);
        chest.drop();
        now = 350;
        tick();
        expect(flap.isEnabled()).toBe(false);
        expect(chest.mesh.position.y).toBeCloseTo(.4875);
        now = 700;
        tick();
        expect(chest.mesh.isEnabled()).toBe(false);
        expect(flap.isEnabled()).toBe(true);
        expect(change).toHaveBeenLastCalledWith('dropping');
        now = 1600;
        tick();
        expect(change).toHaveBeenLastCalledWith('complete');
    } finally {
        engine.dispose();
        vi.unstubAllGlobals();
    }
});
