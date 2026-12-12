import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';

// Babylon clip space -> CSS pixels relative to viewport center. Preserve homogeneous
// w for perspective. Local DOM y points down, and clip y points up.
export function cssMatrix(clip: Matrix, pixelScale: number, width: number, height: number) {
    const m = clip.m;
    const values = [];
    for (let i = 0; i < 16; i += 4) {
        const scale = i === 12 ? 1 : i === 4 ? -pixelScale : pixelScale;
        values.push(m[i] * scale * width / 2, -m[i + 1] * scale * height / 2,
            -m[i + 2] * scale, m[i + 3] * scale);
    }
    return 'translate(-50%, -50%) matrix3d(' + values.join(',') + ')';
}

export function attachHtmlFace(node: TransformNode, element: HTMLElement, width: number, height: number, onView: (camera: Vector3) => void) {
    const scene = node.getScene();
    const canvas = scene.getEngine().getRenderingCanvas()!;
    const scale = width / 480;
    element.classList.add('face');
    element.style.width = '480px';
    element.style.height = height / scale + 'px';
    element.hidden = true;
    canvas.after(element);

    const clip = Matrix.Zero();
    const previous = Matrix.Zero();
    const localCamera = Vector3.Zero();
    const inverse = Matrix.Identity();
    let dirty = true;
    let w = 0, h = 0;
    const observer = new ResizeObserver(([entry]) => {
        w = entry.contentRect.width;
        h = entry.contentRect.height;
        dirty = true;
    });
    observer.observe(canvas);
    scene.onAfterCameraRenderObservable.add(camera => {
        const world = node.computeWorldMatrix();
        world.multiplyToRef(scene.getTransformMatrix(), clip);
        if (!dirty && previous.equals(clip)) return;
        previous.copyFrom(clip);
        dirty = false;
        world.invertToRef(inverse);
        Vector3.TransformCoordinatesToRef(camera.globalPosition, inverse, localCamera);
        // The prism is convex. Only outward (-Z) faces can be seen or hit.
        element.hidden = !w || !h || localCamera.z >= 0 || node.absolutePosition.y < 0;
        if (!element.hidden) {
            element.style.transform = cssMatrix(clip, scale, w, h);
            onView(localCamera);
        }
    });
    scene.onDisposeObservable.addOnce(() => {
        observer.disconnect();
        element.remove();
    });
}
