import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';

const WEBKIT_TARGET_W = 8;

// Babylon clip space -> CSS pixels relative to viewport center. Preserve homogeneous
// w for perspective. Local DOM y points down, and clip y points up.
export function cssMatrix(clip: Matrix, pixelScale: number, width: number, height: number) {
    const m = clip.m;
    // Large m44 can leave distant faces unprojected in WebKit, while
    // normalizing to 1 makes it discard small perspective terms. Scale
    // all four coordinates together so the projected corners stay fixed.
    const divisor = m[15] > 1 ? m[15] / WEBKIT_TARGET_W : 1;
    const values = [];
    for (let i = 0; i < 16; i += 4) {
        const scale = (i === 12 ? 1 : i === 4 ? -pixelScale : pixelScale) / divisor;
        values.push(m[i] * scale * width / 2, -m[i + 1] * scale * height / 2,
            -m[i + 2] * scale, m[i + 3] * scale);
    }
    return 'translate(-50%, -50%) matrix3d(' + values.join(',') + ')';
}

export function attachHtmlFace(node: TransformNode, element: HTMLElement, width: number, height: number,
    dropping = () => false) {
    const scene = node.getScene();
    const canvas = scene.getEngine().getRenderingCanvas()!;
    const stage = canvas.parentElement!;
    const container = stage.parentElement!;
    const toolbar = document.getElementById('toolbar')!;
    let scale = 1, slot = 0, lastDock = -1;
    element.classList.add('face');
    element.hidden = true;
    canvas.after(element);

    const clip = Matrix.Zero();
    const previous = Matrix.Zero();
    const localCamera = Vector3.Zero();
    const inverse = Matrix.Identity();
    let dirty = true;
    let w = 0, h = 0;
    const observer = new ResizeObserver(entries => {
        const rect = entries.find(entry => entry.target === canvas)?.contentRect;
        const bounds = container.getBoundingClientRect();
        if (rect) { w = rect.width; h = rect.height; }
        // Same 44rem text column and 5% gutters at every zoom level.
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        const pixels = Math.min(bounds.width, 44 * rem / .9);
        scale = width / pixels;
        element.style.width = pixels + 'px';
        slot = bounds.height - toolbar.offsetHeight;
        dirty = true;
        project();
    });
    observer.observe(canvas);
    observer.observe(container);
    observer.observe(toolbar);

    function project() {
        if (element.hidden || !w || !h) return;
        const dock = lastDock = Number(element.style.getPropertyValue('--dock'));
        const physical = height / scale;
        let size = physical;
        if (!dock) {
            element.style.transform = cssMatrix(clip, scale, w, h);
        } else {
            // Once square to the lens the projected quad is a uniform scale.
            // Interpolate the visible height, avoiding overshoot from multiplying
            // two independently animated dimensions. Text scales uniformly.
            const projected = clip.m[0] * scale * w / (2 * clip.m[15]);
            const zoom = projected + (1 - projected) * dock;
            size = (physical * projected * (1 - dock) + slot * dock) / zoom;
            element.style.transform = 'translate(-50%, -50%) matrix3d(' +
                [zoom,0,0,0, 0,zoom,0,0, 0,0,1,0, 0,0,0,1].join(',') + ')';
        }
        element.style.height = size + 'px';
        element.style.setProperty('--extra', (size - slot) + 'px');
    }
    scene.onAfterCameraRenderObservable.add(camera => {
        if (!node.isEnabled()) {
            element.hidden = true;
            dirty = true;
            return;
        }
        const world = node.computeWorldMatrix();
        world.multiplyToRef(scene.getTransformMatrix(), clip);
        if (!dirty && previous.equals(clip) && lastDock === Number(element.style.getPropertyValue('--dock'))) return;
        previous.copyFrom(clip);
        dirty = false;
        world.invertToRef(inverse);
        Vector3.TransformCoordinatesToRef(camera.globalPosition, inverse, localCamera);
        // The prism is convex. Only outward (-Z) faces can be seen or hit.
        // Side faces may be upside down at the goal. Clip their submerged
        // portion in local coordinates so text never projects over the floor.
        const sink = dropping();
        const y = node.absolutePosition.y;
        element.hidden = !w || !h || localCamera.z >= 0 || y < (sink ? -height / 2 : 0);
        if (sink) {
            const cut = Math.max(0, .5 - y / height) * 100;
            element.style.clipPath = world.m[5] > 0 ? `inset(0 0 ${cut}% 0)` : `inset(${cut}% 0 0)`;
        } else element.style.clipPath = '';
        if (!element.hidden) project();
    });
    scene.onDisposeObservable.addOnce(() => {
        observer.disconnect();
        element.remove();
    });
}
