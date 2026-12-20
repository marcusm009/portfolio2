import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Scene, Vector3 } from './babylon';
import { aimCamera, advance } from './studio-camera';
import { fov, glide, slot } from './studio-layout';

it.each([[1440, 900], [390, 844]])('renders the glide and return at %ix%i', (width, height) => {
    const engine = new NullEngine({ renderWidth: width, renderHeight: height, textureSize: 512,
        deterministicLockstep: false, lockstepMaxSteps: 4 });
    try {
        const scene = new Scene(engine);
        const camera = new FreeCamera('desk', Vector3.Zero(), scene);
        camera.fov = fov;
        camera.minZ = .1;
        const aspect = width / height;
        const compact = aspect < 1;
        const project = (x: number, y: number, z: number) =>
            Vector3.TransformCoordinates(new Vector3(x, y, z), scene.getTransformMatrix());
        for (let i = 0; i < 4; i++) {
            let progress = 0;
            function frame(opening: boolean, ms: number) {
                progress = advance(progress, opening, ms, false);
                const { x, y, z } = glide(i, compact, progress);
                aimCamera(camera, aspect, progress, new Vector3(x, y, z), 0, 0);
                scene.render();
                return project(x + .89, y + 1.275, z - .075).x - project(x - .89, y, z - .075).x;
            }
            const wide = frame(true, 0);
            if (compact && i === 2) {
                const home = slot(i, true);
                // Upper rear edge of the open lid, including thickness.
                expect(project(-1, 2.42, -.89).y).toBeLessThan(project(-1, home.y - 1.28, home.z - .075).y);
            }
            const midway = frame(true, 360);
            expect(midway).toBeGreaterThan(wide);
            const close = frame(true, 360);
            expect(close).toBeGreaterThan(midway);
            expect(close).toBeGreaterThan(compact ? 1.6 : .7);
            expect(close).toBeLessThan(2);
            const center = project(0, 2, -4.4);
            expect(center.x).toBeCloseTo(0);
            expect(center.y).toBeCloseTo(0);
            expect(frame(false, 720)).toBeCloseTo(wide);
        }
    } finally {
        engine.dispose();
    }
});
