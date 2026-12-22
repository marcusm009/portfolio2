import { attachCase } from './shapes/case';
import { workshop } from './retro-tv/workshop';
import { boardScene } from './board';
import { solve } from './solver';
import type { Direction } from './Utilities';
import { readFileSync } from 'node:fs';
import { expect, it, vi } from 'vitest';
import HavokPhysics from '@babylonjs/havok';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { HavokPlugin, Scene, Vector3 } from './babylon';
import { landing } from './Utilities';
import { TileGrid } from './ground/TileGrid';
import { levels } from './levels';
import { HtmlRectangularPrism } from './shapes/HtmlRectangularPrism';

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
        const block = new HtmlRectangularPrism(scene, [], grid, change, vi.fn());
        expect(block.mesh.getChildMeshes()).toHaveLength(0);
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
        const cover = scene.getMeshByName('tile_1,-3')!;
        block.drop();
        expect(block.mesh.isEnabled()).toBe(true);
        expect(cover.isVisible).toBe(true);
        expect(grid.accepts({ ...block.state, pieces: [{ x: 1, z: -2.5, y: .5 }] })).toBe(false);
        expect(grid.accepts({ ...block.state, pieces: [{ x: 1, z: -3, y: .5 }, { x: 0, z: 0, y: .5 }] })).toBe(false);
        for (const key of ['d','w','d'] as const) {
            block.move(key);
            tick();
        }
        block.drop();
        block.drop();
        expect(change.mock.calls.filter(([phase]) => phase === 'dropping')).toHaveLength(1);
        expect(cover.isVisible).toBe(false);
        expect(block.mesh.isEnabled()).toBe(false);
        block.reset();
        expect(cover.isVisible).toBe(true);
        expect(block.mesh.isEnabled()).toBe(true);
    } finally {
        engine.dispose();
        vi.unstubAllGlobals();
    }
});

it('replays the campaign with the sealed case and awards one drop per board', async () => {
    const havok = await HavokPhysics({
        wasmBinary: readFileSync('node_modules/@babylonjs/havok/lib/esm/HavokPhysics.wasm'),
    });
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    const engine = new NullEngine();
    vi.spyOn(engine, 'createCanvas').mockImplementation((width,height) => {
        const context = { canvas: {width,height}, fillRect() {}, fillText() {} };
        return { width,height,getContext: () => context } as unknown as ReturnType<typeof engine.createCanvas>;
    });
    try {
        const scene = new Scene(engine);
        scene.enablePhysics(new Vector3(0,-9.81,0), new HavokPlugin(true,havok));
        const { tileGrid, createPiece } = boardScene(scene);
        tileGrid.build(levels[0]);
        let now = 0, deliveries = 0;
        const box = createPiece(attachCase.bind(null, workshop(scene)), phase => {
            if (phase === 'ready' && tileGrid.accepts(box.state)) box.drop();
            if (phase === 'complete') deliveries++;
            expect(phase).not.toBe('falling');
        }, vi.fn(), () => now);
        const tick = () => scene.onBeforeAnimationsObservable.notifyObservers(scene);
        const {min,max} = box.mesh.getHierarchyBoundingVectors();
        expect(max.y-min.y).toBeCloseTo(2,4);
        expect(max.x-min.x).toBeCloseTo(1,4);
        expect(max.z-min.z).toBeCloseTo(1,4);
        for (const [index,level] of levels.entries()) {
            tileGrid.build(level);
            box.reset();
            for (const key of solve(index)!) {
                if (key === ' ') box.swap();
                else box.move(key as Direction);
                tick();
            }
            expect(box.mesh.isEnabled()).toBe(false);
            now += 1600;
            tick();
            tick();
            expect(deliveries).toBe(index+1);
        }
    } finally {
        engine.dispose();
        vi.unstubAllGlobals();
    }
});
