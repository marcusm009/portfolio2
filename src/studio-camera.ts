import { Vector3 } from './babylon';
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { framing } from './studio-layout';

export function advance(progress: number, opening: boolean, elapsedMs: number, reduced: boolean) {
    const step = reduced ? 1 : elapsedMs / 720;
    return Math.min(1, Math.max(0, progress + (opening ? step : -step)));
}

export function aimCamera(camera: FreeCamera, aspect: number, progress: number, card: Vector3,
    yaw: number, tilt: number) {
    const wide = framing(aspect, false);
    const close = framing(aspect, true);
    const t = progress * progress * (3 - 2 * progress);
    const mix = (a: number, b: number) => a + (b - a) * t;
    const target = new Vector3(mix(0, card.x), mix(wide.y, card.y), mix(wide.z, card.z));
    const elevation = mix(wide.elevation + tilt, close.elevation);
    const angle = yaw * (1 - t);
    const distance = mix(wide.distance, close.distance);
    const radius = distance * Math.cos(elevation);
    camera.position.set(radius * Math.sin(angle), target.y + distance * Math.sin(elevation),
        target.z - radius * Math.cos(angle));
    camera.setTarget(target);
}
