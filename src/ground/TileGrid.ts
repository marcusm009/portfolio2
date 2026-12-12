import * as BABYLON from '../babylon'
import { footprint } from './footprint'
import type { levels } from '../levels'

export class TileGrid {
    private meshes: BABYLON.AbstractMesh[] = [];
    private readonly materials: Record<string, BABYLON.StandardMaterial>;

    private readonly scene: BABYLON.Scene;
    private level?: typeof levels[number];

    hasTile(x: number, z: number) {
        return this.level?.hasTile(x, z) ?? false;
    }

    constructor(scene: BABYLON.Scene) {
        this.scene = scene;
        const tile = (name: string, shade: number) => {
            const material = new BABYLON.StandardMaterial(name, scene);
            material.diffuseColor = new BABYLON.Color3(shade, shade, shade);
            return material;
        };
        this.materials = { '#': tile('stone', .95), S: tile('spawn', .6), G: tile('goal', 0) };
        this.materials.G.emissiveColor = BABYLON.Color3.Red();
    }

    private markers?: BABYLON.AbstractMesh[];

    highlight(position?: BABYLON.Vector3) {
        if (position && !this.markers) {
            const material = new BABYLON.StandardMaterial('footprint', this.scene);
            material.disableLighting = true;
            material.emissiveColor = BABYLON.Color3.Red();
            const first = BABYLON.CreateBox('active tile', { width: 1.06, depth: 1.06, height: .002 }, this.scene);
            first.material = material;
            this.markers = [first, first.createInstance('second active tile')];
            this.markers.forEach(marker => marker.isPickable = false);
        }
        const cells = position ? footprint(position) : [];
        this.markers?.forEach((marker, i) => {
            const cell = cells[i];
            marker.isVisible = !!cell;
            if (cell) marker.position.set(cell.x, .002, cell.z);
        });
    }

    build(level: typeof levels[number]) {
        this.level = level;
        this.meshes.reverse().forEach(mesh => mesh.dispose());
        this.meshes = [];
        const sources = new Map<BABYLON.Material, BABYLON.Mesh>();
        for (const { x, z, tile } of level.cells) {
            const material = this.materials[tile];
            const name = 'tile_' + x + ',' + z;
            const source = sources.get(material);
            const mesh = source?.createInstance(name) ?? BABYLON.CreateBox(name, {}, this.scene);
            if (mesh instanceof BABYLON.Mesh) {
                mesh.material = material;
                sources.set(material, mesh);
            }
            mesh.scaling.set(.96, .14, .96);
            mesh.position.set(x, -.07, z);
            mesh.isPickable = false;
            this.meshes.push(mesh);
            new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, { mass: 0 }, this.scene);
            if (tile === 'G') {
                const inset = BABYLON.CreateBox('goal inset', { width: .65, depth: .65, height: .004 }, this.scene);
                inset.position.set(x, 0, z);
                inset.material = this.materials['#'];
                inset.isPickable = false;
                this.meshes.push(inset);
            }
        }
    }
}
