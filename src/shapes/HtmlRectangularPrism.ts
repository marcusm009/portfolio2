import { hud, resetState, shouldRecover, type Phase } from '../gameState';
import * as B from '../babylon';
import { applyRoll, landing, planRoll, type Direction } from '../Utilities';

import type { TileGrid } from '../ground/TileGrid';
import { attachHtmlFace } from './faces/HtmlFace';

export class HtmlRectangularPrism {
    readonly mesh: B.Mesh;
    private readonly faces: B.TransformNode[] = [];
    private readonly size = new B.Vector3(1, 2, 1);
    private roll?: ReturnType<typeof planRoll>;
    private falling?: B.PhysicsAggregate;
    private elapsed = 0;

    private phase: Phase = 'ready';
    private readonly onChange: (phase: Phase) => void;

    constructor(scene: B.Scene, elements: HTMLElement[], grid: TileGrid, onChange: (phase: Phase) => void,
        onView: (index: number, camera: B.Vector3) => void) {
        this.onChange = onChange;
        const mesh = this.mesh = B.CreateBox('prism', { height: 2 }, scene);
        mesh.position.y = 1;
        mesh.rotationQuaternion = B.Quaternion.Identity();
        mesh.isVisible = false;

        // One shared frame per physical edge, with solid end caps.
        const red = new B.StandardMaterial('scarlet', scene);
        red.emissiveColor = B.Color3.Red();
        red.diffuseColor = B.Color3.Black();
        const edge = 0.025;
        for (const sign of [-1, 1]) {
            const cap = B.CreateBox('cap', { height: edge }, scene);
            cap.material = red;
            cap.parent = mesh;
            cap.position.y = sign * (1 - edge / 2);
            for (const side of [-1, 1]) {
                const post = B.CreateBox('post', {
                    width: edge, height: 2 - 2 * edge, depth: edge,
                }, scene);
                post.material = red;
                post.parent = mesh;
                post.position.set(sign * (1 - edge) / 2, 0, side * (1 - edge) / 2);
            }
        }
        elements.forEach((element, index) => {
            const plane = new B.TransformNode('face', scene);
            this.faces.push(plane);
            plane.parent = mesh;
            if (index >= 4) {
                const sign = index === 4 ? 1 : -1;
                plane.rotation.x = sign * Math.PI / 2;
                plane.position.y = sign * 1.001;
                attachHtmlFace(plane, element, .95, .95, () => {});
                return;
            }
            plane.rotation.y = -index * Math.PI / 2;
            plane.position.set(-Math.sin(plane.rotation.y) / 2, 0, -Math.cos(plane.rotation.y) / 2);
            attachHtmlFace(plane, element, 1 - 2 * edge, 2 - 2 * edge, camera => onView(index, camera));
        });

        const reduced = matchMedia('(prefers-reduced-motion: reduce)');
        scene.onBeforeAnimationsObservable.add(() => {
            if (!this.roll && !this.falling) return;
            this.elapsed += Math.min(scene.getEngine().getDeltaTime(), 50);
            if (this.falling) {
                if (shouldRecover(mesh.position.y, this.elapsed, reduced.matches)) this.reset(true);
                return;
            }
            const progress = reduced.matches ? 1 : Math.min(this.elapsed / 200, 1);
            applyRoll(this.roll!, progress, mesh.position, mesh.rotationQuaternion!);
            if (progress < 1) return;
            this.roll = undefined;
            const result = landing(mesh.position, grid);
            if (result.kind !== 'supported') {
                this.setPhase('falling');
                this.elapsed = 0;
                mesh.computeWorldMatrix(true);
                this.falling = new B.PhysicsAggregate(mesh, B.PhysicsShapeType.BOX, { mass: 1 }, scene);
                if (result.kind === 'overhang') {
                    // Release the edge contact, including any opposite lip of a narrow gap.
                    this.falling.shape.filterCollideMask = 0;
                    // Start tangent to the supporting edge, half a unit below the center.
                    const speed = 3.2; // radians per second
                    const axis = B.Vector3.Cross(B.Vector3.Up(), result.direction);
                    this.falling.body.setAngularVelocity(axis.scale(speed));
                    this.falling.body.setLinearVelocity(result.direction.scale(speed * .5));
                }
            } else {
                this.setPhase('ready');
            }
        });
    }

    normal(index: number) {
        const face = this.faces[index];
        face.computeWorldMatrix(true);
        return face.getDirection(new B.Vector3(0, 0, -1));
    }

    private setPhase(phase: Phase) {
        this.phase = phase;
        this.onChange(phase);
    }

    reset(automatic = false) {
        this.roll = undefined;
        this.falling?.dispose();
        this.falling = undefined;
        this.elapsed = 0;
        const state = resetState(automatic);
        this.mesh.position.set(...state.position);
        this.mesh.rotationQuaternion!.copyFromFloats(...state.rotation);
        this.setPhase(state.phase);
    }

    move(key: Direction) {
        if (!hud(this.phase).canRoll) return;
        this.setPhase('rolling');
        this.elapsed = 0;
        this.roll = planRoll(this.mesh.position, this.mesh.rotationQuaternion!, this.size, key);
    }
}
