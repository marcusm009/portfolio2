import { Engine, Scene, Vector3 } from './babylon';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { buildStudio } from './studio';
import { fov, framing, glide, selection } from './studio-layout';

const canvas = document.querySelector('canvas')!;
const engine = new Engine(canvas, true);
engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const events = new AbortController();
const options = { signal: events.signal };
const aspect = () => canvas.clientWidth / canvas.clientHeight;
let selected: number | null = null;
let active: number | null = null;
let progress = 0;
let yaw = 0;
let tilt = 0;
let targetYaw = 0;
let targetTilt = 0;

function setup() {
    const scene = new Scene(engine);
    const camera = new FreeCamera('desk view', new Vector3(0, 5, -12), scene);
    camera.minZ = .1;
    camera.fov = fov;
    const { compact } = framing(aspect(), false);
    const cards = buildStudio(scene, compact);
    scene.skipPointerMovePicking = true;
    return { scene, camera, compact, cards };
}
let studio = setup();
window.addEventListener('resize', () => {
    engine.resize();
    if (studio.compact !== framing(aspect(), false).compact) {
        studio.scene.dispose();
        studio = setup();
    }
}, options);

window.addEventListener('keydown', event => {
    if (!event.metaKey && !event.ctrlKey && !event.altKey)
        selected = selection(event.key, selected);
}, options);

let drag: { id: number; x: number; y: number; moved: boolean } | undefined;
canvas.addEventListener('pointerdown', event => {
    if (drag || event.button !== 0) return;
    canvas.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
}, options);
canvas.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (active !== null) return;
    const limit = studio.compact ? .21 : .32;
    targetYaw = Math.max(-limit, Math.min(limit, targetYaw - dx * .004));
    targetTilt = Math.max(-.13, Math.min(.22, targetTilt + dy * .003));
}, options);
canvas.addEventListener('pointerup', event => {
    if (drag?.id !== event.pointerId) return;
    if (!drag.moved) {
        const mesh = studio.scene.pick(event.clientX, event.clientY)?.pickedMesh;
        const index = mesh?.metadata?.card ?? null;
        selected = selected === null || index === selected ? index : null;
    }
    drag = undefined;
}, options);
canvas.addEventListener('lostpointercapture', event => {
    if (drag?.id === event.pointerId) drag = undefined;
}, options);

engine.runRenderLoop(() => {
    const dt = Math.min(engine.getDeltaTime() / 1000, .05);
    const step = reduced.matches ? 1 : dt / .72;
    const { scene, camera, compact, cards } = studio;
    if (active === null) active = selected;
    if (active !== null) {
        progress = Math.min(1, Math.max(0, progress + (selected === active ? step : -step)));
        const { x, y, z } = glide(active, compact, progress);
        cards[active].position.set(x, y, z);
        if (!progress) active = null;
    }

    const ease = 1 - Math.exp(-12 * dt);
    yaw += (targetYaw - yaw) * ease;
    tilt += (targetTilt - tilt) * ease;
    const wide = framing(aspect(), false);
    const close = framing(aspect(), true);
    const t = progress * progress * (3 - 2 * progress);
    const mix = (a: number, b: number) => a + (b - a) * t;
    const target = new Vector3(0, mix(wide.y, close.y), mix(wide.z, close.z));
    const elevation = mix(wide.elevation + tilt, close.elevation);
    const angle = yaw * (1 - t);
    const distance = mix(wide.distance, close.distance);
    const radius = distance * Math.cos(elevation);
    camera.position.set(radius * Math.sin(angle), target.y + distance * Math.sin(elevation),
        target.z - radius * Math.cos(angle));
    camera.setTarget(target);
    scene.render();
});

import.meta.hot?.dispose(() => {
    events.abort();
    engine.dispose();
});
