import * as B from '@babylonjs/core';
import { applyRoll, planRoll, type Direction } from '../Utilities';
import type { TileGrid } from '../ground/TileGrid';
import { attachHtmlFace } from './faces/HtmlFace';

export class HtmlRectangularPrism {
    readonly mesh: B.Mesh;
    private readonly size = new B.Vector3(1, 2, 1);
    private roll?: ReturnType<typeof planRoll>;
    private falling?: B.PhysicsAggregate;
    private elapsed = 0;

    constructor(scene: B.Scene, elements: HTMLElement[], grid: TileGrid) {
        const mesh = this.mesh = B.MeshBuilder.CreateBox('prism', { height: 2 }, scene);
        mesh.position.y = 1;
        mesh.rotationQuaternion = B.Quaternion.Identity();
        mesh.isVisible = false;

        // One shared frame per physical edge, with solid end caps.
        const edge = 0.025;
        for (const sign of [-1, 1]) {
            const cap = B.MeshBuilder.CreateBox('cap', { height: edge }, scene);
            cap.parent = mesh;
            cap.position.y = sign * (1 - edge / 2);
            for (const side of [-1, 1]) {
                const post = B.MeshBuilder.CreateBox('post', {
                    width: edge, height: 2 - 2 * edge, depth: edge,
                }, scene);
                post.parent = mesh;
                post.position.set(sign * (1 - edge) / 2, 0, side * (1 - edge) / 2);
            }
        }
        elements.forEach((element, index) => {
            const plane = new B.TransformNode('face', scene);
            plane.parent = mesh;
            plane.rotation.y = -index * Math.PI / 2;
            plane.position.set(-Math.sin(plane.rotation.y) / 2, 0, -Math.cos(plane.rotation.y) / 2);
            attachHtmlFace(plane, element, 1 - 2 * edge, 2 - 2 * edge);
        });

        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        scene.onBeforeAnimationsObservable.add(() => {
            if (!this.roll && !this.falling) return;
            this.elapsed += Math.min(scene.getEngine().getDeltaTime(), 50);
            if (this.falling) {
                if (mesh.position.y < -4 || this.elapsed >= 1500 || reduced.matches) {
                    this.falling.dispose();
                    this.falling = undefined;
                    mesh.position.set(0, 1, 0);
                    mesh.rotationQuaternion!.copyFromFloats(0, 0, 0, 1);
                }
                return;
            }
            const progress = reduced.matches ? 1 : Math.min(this.elapsed / 200, 1);
            applyRoll(this.roll!, progress, mesh.position, mesh.rotationQuaternion!);
            if (progress < 1) return;
            this.roll = undefined;
            const { x, z } = mesh.position;
            // Require support under every occupied cell. Let gravity resolve a missed landing.
            if (!grid.hasTile(Math.floor(x), Math.floor(z)) || !grid.hasTile(Math.ceil(x), Math.ceil(z))) {
                this.elapsed = 0;
                mesh.computeWorldMatrix(true);
                this.falling = new B.PhysicsAggregate(mesh, B.PhysicsShapeType.BOX, { mass: 1 }, scene);
            }
        });
    }

    move(key: Direction) {
        if (this.roll || this.falling) return;
        this.elapsed = 0;
        this.roll = planRoll(this.mesh.position, this.mesh.rotationQuaternion!, this.size, key);
    }
}
