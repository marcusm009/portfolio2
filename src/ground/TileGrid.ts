import * as BABYLON from '../babylon'
import { footprint } from './footprint'
import type { Tile } from './Tile'

export class TileGrid {
    private tiles: Map<string, Tile> = new Map();
    private scene: BABYLON.Scene;
    private tileSize: number = 1;
    private meshes: BABYLON.AbstractMesh[] = [];
    private material: BABYLON.StandardMaterial;

    constructor(scene: BABYLON.Scene) {
        this.scene = scene;
        this.material = new BABYLON.StandardMaterial('tiles', scene);
        this.material.diffuseColor = BABYLON.Color3.Teal();
        this.material.bumpTexture = new BABYLON.Texture(import.meta.env.BASE_URL + 'normal.jpg', scene);
    }

    private getTileKey(x: number, z: number): string {
        return `${x},${z}`;
    }

    public setTile(x: number, z: number, height: number = 0.1, material?: BABYLON.Material): void {
        const key = this.getTileKey(x, z);
        this.tiles.set(key, { x, z, height, material });
    }

    public removeTile(x: number, z: number): void {
        const key = this.getTileKey(x, z);
        this.tiles.delete(key);
    }

    public hasTile(x: number, z: number): boolean {
        const key = this.getTileKey(x, z);
        return this.tiles.has(key);
    }

    public getTile(x: number, z: number): Tile | undefined {
        const key = this.getTileKey(x, z);
        return this.tiles.get(key);
    }

    public createPattern(pattern: (number | null)[][], startX: number = 0, startZ: number = 0): void {
        pattern.forEach((row, z) => {
            row.forEach((height, x) => {
                if (height !== null) {
                    this.setTile(startX + x, startZ + z, height);
                }
            });
        });
    }

    private markers?: BABYLON.AbstractMesh[];

    highlight(position?: BABYLON.Vector3) {
        if (position && !this.markers) {
            const material = new BABYLON.StandardMaterial('footprint', this.scene);
            material.disableLighting = true;
            material.emissiveColor = new BABYLON.Color3(.19, .72, .65);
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

    public build(): void {
        this.meshes.forEach(mesh => mesh.dispose());
        this.meshes = [];
        const sources = new Map<BABYLON.Material, BABYLON.Mesh>();
        this.tiles.forEach(({ x, z, height, material = this.material }, key) => {
            const name = 'tile_' + key;
            const source = sources.get(material);
            const mesh = source?.createInstance(name) ?? BABYLON.CreateBox(name, {}, this.scene);
            if (!source && mesh instanceof BABYLON.Mesh) {
                mesh.material = material;
                sources.set(material, mesh);
            }
            mesh.scaling.set(this.tileSize, height, this.tileSize);
            mesh.position.set(x * this.tileSize, -height / 2, z * this.tileSize);
            mesh.isPickable = false;
            this.meshes.push(mesh);
            new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, { mass: 0 }, this.scene);
        });
    }
}
