import { expect, it } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { ArcRotateCamera, Mesh, Quaternion, Scene, Vector3 } from './babylon';
import { revealCamera } from './reveal-camera';

it.each([false,true])('keeps the selected face square to the lens (portrait %s)', portrait => {
    const engine = new NullEngine({renderWidth: portrait ? 400 : 900, renderHeight: 700,
        textureSize: 256, deterministicLockstep: false, lockstepMaxSteps: 4});
    const scene = new Scene(engine);
    const orbit = new ArcRotateCamera('play',1,1,4,new Vector3(0,1,0),scene);
    const mesh = new Mesh('block',scene);
    mesh.rotationQuaternion = Quaternion.Identity();
    const tour = revealCamera(scene,orbit,mesh);
    tour.read(0,0,'camera',true);
    const eye = scene.activeCamera!;
    const check = (normal: Vector3) => {
        const axis = normal.applyRotationQuaternion(mesh.rotationQuaternion!);
        const sight = eye.position.subtract(mesh.position).normalize();
        expect(Vector3.Dot(sight,axis)).toBeCloseTo(1);
        const view = eye.getViewMatrix(true);
        expect(Vector3.TransformNormal(axis,view).z).toBeCloseTo(-1);
    };
    check(new Vector3(0,0,-1));
    const long = Vector3.TransformNormal(Vector3.Up().applyRotationQuaternion(mesh.rotationQuaternion),eye.getViewMatrix());
    expect(Math.abs(long.y)).toBeCloseTo(portrait ? 1 : 0);
    const fixed = mesh.position.clone();
    const rotation = mesh.rotationQuaternion.clone();
    tour.read(3,0,'camera',false);
    tour.advance(390,false);
    expect(mesh.position.equals(fixed) && mesh.rotationQuaternion.equals(rotation)).toBe(true);
    tour.advance(390,false);
    check(new Vector3(-1,0,0));
    const camera = eye.position.clone();
    tour.read(4,3,'roll',false);
    tour.advance(390,false);
    expect(eye.position.equals(camera)).toBe(true);
    tour.advance(390,false);
    check(Vector3.Up());
    tour.read(5,4,'camera',false);
    tour.advance(1,true);
    check(Vector3.Down());
    tour.open();
    tour.advance(1,true);
    expect(scene.activeCamera).toBe(orbit);
    expect(mesh.position.asArray()).toEqual([0,1,0]);
    expect(mesh.rotationQuaternion.w).toBeCloseTo(1);
    scene.dispose();
    engine.dispose();
});
