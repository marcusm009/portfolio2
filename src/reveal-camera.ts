import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Quaternion as Q, Vector3 as V, Camera, type ArcRotateCamera, type Mesh, type Scene } from './babylon';
import { framing, type Mode } from './reveal-state';
import { home } from './navigation';

const quarter = Math.PI / 2;
const center = new V(0, 6, 0);
const forward = new V(0, 0, 1);

// Pose of the viewer in prism coordinates. Twist around the sight line
// to put the long edge across wide screens without changing the face normal.
function pose(index: number, wide: boolean) {
    return index >= 4 ? Q.RotationAxis(V.Right(), index === 4 ? quarter : -quarter)
        : Q.RotationYawPitchRoll(-index * quarter, 0, wide ? quarter : 0);
}

export function revealCamera(scene: Scene, orbit: ArcRotateCamera, mesh: Mesh) {
    const eye = new FreeCamera('reader', center.clone(), scene);
    eye.minZ = .01;
    eye.rotationQuaternion = Q.Identity();
    const block = mesh.rotationQuaternion!;
    let elapsed = 0;
    let draw: ((t: number) => void) | undefined;
    const fit = (id: number) => framing(scene.getEngine().getAspectRatio(orbit), id >= 4, orbit.fov,
        orbit.fovMode === Camera.FOVMODE_HORIZONTAL_FIXED);

    function place(rotation: Q, radius: number, target = center) {
        eye.rotationQuaternion!.copyFrom(rotation);
        eye.position.copyFrom(target.subtract(forward.applyRotationQuaternion(rotation).scale(radius)));
    }
    function read(id: number, from: number, mode: Mode, snap: boolean) {
        scene.activeCamera = eye;
        if (snap) {
            mesh.position.copyFrom(center);
            block.copyFrom(pose(id, fit(id).wide).conjugate());
        }
        const start = block.clone();
        const fixedEye = eye.rotationQuaternion!.clone();
        elapsed = 0;
        draw = t => {
            const end = fit(id);
            const relative = Q.Slerp(pose(from,end.wide), pose(id,end.wide), t);
            const radius = fit(from).radius * (1-t) + end.radius * t + 3.4 * Math.sin(Math.PI*t);
            if (snap || mode === 'camera') {
                place(start.multiply(relative), radius, mesh.position);
            } else {
                block.copyFrom(fixedEye.multiply(relative.conjugate()));
                mesh.position.copyFrom(eye.position.add(forward.applyRotationQuaternion(fixedEye).scale(radius)));
            }
        };
        if (snap) advance(0,true);
    }
    function open() {
        Object.assign(orbit, home);
        orbit.target.set(0,1,0);
        orbit.getViewMatrix(true);
        const end = Q.FromRotationMatrix(orbit.getWorldMatrix());
        const start = block.clone();
        const rotation = eye.rotationQuaternion!.clone();
        const origin = mesh.position.clone();
        const distance = V.Distance(origin, eye.position);
        elapsed = 0;
        draw = t => {
            block.copyFrom(Q.Slerp(start,Q.Identity(),t));
            V.LerpToRef(origin,orbit.target,t,mesh.position);
            place(Q.Slerp(rotation,end,t), distance*(1-t)+home.radius*t+Math.sin(Math.PI*t), mesh.position);
            if (t === 1) {
                block.copyFrom(Q.Identity());
                scene.activeCamera = orbit;
            }
        };
    }
    function advance(dt: number, snap: boolean) {
        eye.fov = orbit.fov;
        eye.fovMode = orbit.fovMode;
        if (!draw) return false;
        elapsed += dt;
        const t = snap ? 1 : Math.min(1, elapsed / 780);
        draw(t*t*(3-2*t));
        if (t < 1) return false;
        draw = undefined;
        return true;
    }
    return { read, open, advance };
}
