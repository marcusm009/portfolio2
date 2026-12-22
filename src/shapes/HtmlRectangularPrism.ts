import { bridgeStatus } from '../bridgeColors';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import steel from '../textures/steel.webp';
import { goalDrop, hud, resetState, shouldRecover, type Phase } from '../gameState';
import * as B from '../babylon';
import { start, step, type TileCue } from '../puzzle';
import { applyRoll, planRoll, type Direction } from '../Utilities';

import type { TileGrid } from '../ground/TileGrid';
import { attachHtmlFace } from './faces/HtmlFace';

export type PieceVisual = HTMLElement[] | ((mesh: B.Mesh, halves: B.Mesh[]) => void);

export class HtmlRectangularPrism {
    readonly mesh: B.Mesh;
    private readonly faces: B.TransformNode[] = [];
    private readonly size = new B.Vector3(1, 2, 1);
    private roll?: ReturnType<typeof planRoll>;
    private falling?: B.PhysicsAggregate;
    state = start();
    private readonly grid: TileGrid;
    private readonly colors: B.StandardMaterial[];
    private readonly cubes: B.Mesh[];
    private direction!: Direction;
    private moving!: B.Mesh;
    private elapsed = 0;
    private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');
    private dropStart = 0;
    private readonly now: () => number;

    private phase: Phase = 'ready';
    private readonly onChange: (phase: Phase, message?: string) => void;

    private readonly cue: (cue: TileCue) => void;

    constructor(scene: B.Scene, visual: PieceVisual, grid: TileGrid, onChange: (phase: Phase, message?: string) => void,
        cue: (cue: TileCue) => void,
        now = () => performance.now()) {
        this.now = now;
        this.cue = cue;
        this.onChange = onChange;
        this.grid = grid;
        grid.sync(this.state,true);
        const mesh = this.mesh = B.CreateBox('prism', { height: 2 }, scene);
        mesh.position.y = 1;
        mesh.rotationQuaternion = B.Quaternion.Identity();
        mesh.isVisible = false;

        const grain = new Texture(steel, scene);
        this.colors = ['active cube', 'idle cube'].map((name, i) => {
            const material = new B.StandardMaterial(name, scene);
            material.diffuseTexture = grain;
            material.diffuseColor = i ? new B.Color3(.38,.38,.38) : new B.Color3(.8,.12,.09);
            if (!i) material.emissiveColor = new B.Color3(.45,0,0);
            material.specularColor = new B.Color3(.12, .12, .12);
            material.specularPower = 48;
            return material;
        });
        this.cubes = this.colors.map(material => {
            const cube = B.CreateBox('cube',{size:.97},scene);
            cube.material = material;
            cube.rotationQuaternion = B.Quaternion.Identity();
            cube.setEnabled(false);
            return cube;
        });
        if (typeof visual === 'function') visual(mesh, this.cubes);
        else visual.forEach((element, index) => {
            const plane = new B.TransformNode('face', scene);
            this.faces.push(plane);
            plane.parent = mesh;
            if (index >= 4) {
                const sign = index === 4 ? 1 : -1;
                plane.rotation.x = sign * Math.PI / 2;
                plane.position.y = sign;
                attachHtmlFace(plane, element, 1, 1);
                return;
            }
            plane.rotation.y = -index * Math.PI / 2;
            plane.position.set(-Math.sin(plane.rotation.y) / 2, 0, -Math.cos(plane.rotation.y) / 2);
            attachHtmlFace(plane, element, 1, 2,
                () => this.phase === 'dropping');
        });

        scene.onBeforeAnimationsObservable.add(() => {
            if (this.phase === 'dropping') {
                const drop = goalDrop(this.now() - this.dropStart, this.reduced.matches);
                grid.openSlot(this.reduced.matches ? 1 : Math.min(1, (this.now() - this.dropStart) / 125));
                mesh.position.y = drop.y;
                mesh.setEnabled(drop.visible);
                if (drop.complete) this.setPhase('complete');
                return;
            }
            if (!this.roll && !this.falling) return;
            this.elapsed += Math.min(scene.getEngine().getDeltaTime(), 50);
            if (this.falling) {
                if (shouldRecover(this.moving.position.y, this.elapsed, this.reduced.matches)) this.reset(true);
                return;
            }
            const progress = this.reduced.matches ? 1 : Math.min(this.elapsed / 200, 1);
            applyRoll(this.roll!, progress, this.moving.position, this.moving.rotationQuaternion!);
            if (progress < 1) return;
            this.roll = undefined;
            const split = this.split;
            const { state, fall, cues, fired } = step(grid.level,this.state,this.direction);
            const changed = fired.filter(id => state.open[id] !== this.state.open[id]);
            this.state = state;
            grid.sync(state, false, fired);
            cues.forEach(this.cue);
            if (split !== this.split) {
                this.paintCubes();
                mesh.setEnabled(!this.split);
                this.cubes.forEach((cube,i) => {
                    cube.setEnabled(this.split);
                    if (this.split) {
                        const p = state.pieces[i];
                        cube.position.set(p.x,p.y,p.z);
                    }
                });
                if (!this.split) {
                    const p = state.pieces[0];
                    mesh.position.set(p.x,p.y,p.z);
                    mesh.rotationQuaternion = B.Quaternion.RotationAxis(
                        Number.isInteger(p.x) ? B.Vector3.Right() : B.Vector3.Forward(), Math.PI/2);
                }
            }
            if (fall) {
                const { result } = fall;
                this.moving = this.split ? this.cubes[fall.index] : mesh;
                this.setPhase('falling');
                this.elapsed = 0;
                this.moving.computeWorldMatrix(true);
                this.falling = new B.PhysicsAggregate(this.moving, B.PhysicsShapeType.BOX, { mass: 1 }, scene);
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
                const message = changed.map(id => bridgeStatus(id, state.open[id])).join(' · ');
                this.setPhase('ready', message);
            }
        });
    }

    normal(index: number) {
        const face = this.faces[index];
        face.computeWorldMatrix(true);
        return face.getDirection(new B.Vector3(0, 0, -1));
    }

    private setPhase(phase: Phase, ...feedback: [string?]) {
        this.phase = phase;
        this.onChange(phase, ...feedback);
    }

    drop() {
        if (!hud(this.phase).canRoll || !this.grid.accepts(this.state)) return;
        this.dropStart = this.now();
        if (this.reduced.matches) this.grid.openSlot(1);
        // The winning roll already ran this frame's animation callback.
        if (this.reduced.matches) this.mesh.setEnabled(false);
        this.setPhase('dropping');
    }

    reset(automatic = false) {
        this.roll = undefined;
        this.falling?.dispose();
        this.falling = undefined;
        this.elapsed = 0;
        this.state = start();
        this.grid.sync(this.state,true);
        this.mesh.setEnabled(true);
        this.paintCubes();
        this.cubes.forEach(cube => cube.setEnabled(false));
        const state = resetState(automatic);
        this.mesh.position.set(...state.position);
        this.mesh.rotationQuaternion!.copyFromFloats(...state.rotation);
        this.setPhase(state.phase);
    }

    get split() { return this.state.pieces.length === 2; }

    private paintCubes() {
        this.cubes.forEach((cube,i) => cube.material = this.colors[i === this.state.active ? 0 : 1]);
    }

    swap() {
        if (!this.split || !hud(this.phase).canRoll) return;
        const { state, cues } = step(this.grid.level,this.state,'swap');
        this.state = state;
        cues.forEach(this.cue);
        this.paintCubes();
        this.setPhase('ready');
    }

    move(key: Direction) {
        if (!hud(this.phase).canRoll) return;
        this.setPhase('rolling');
        this.elapsed = 0;
        this.direction = key;
        this.moving = this.split ? this.cubes[this.state.active] : this.mesh;
        this.roll = planRoll(this.moving.position, this.moving.rotationQuaternion!,
            this.split ? B.Vector3.One() : this.size, key);
    }
}
