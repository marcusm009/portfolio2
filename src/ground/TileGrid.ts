import * as BABYLON from '../babylon'
import { footprint } from './footprint'
import type { State } from '../puzzle'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import type { levels, Network } from '../levels'

export class TileGrid {
    private meshes: BABYLON.AbstractMesh[] = [];
    private readonly materials: Record<string, BABYLON.StandardMaterial>;

    private readonly scene: BABYLON.Scene;
    level!: typeof levels[number];
    private updates: ((state: State, instant: boolean) => void)[] = [];
    private motions = new Map<BABYLON.AbstractMesh, number>();

    private pulses = new Map<Network, number>();

    sync(state: State, reset = false, fired: Network[] = []) {
        const instant = reset || matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (instant) {
            for (const id of this.pulses.keys()) {
                const rail = this.materials['rail-' + id];
                rail.emissiveColor = rail.diffuseColor;
            }
            this.pulses.clear();
        }
        else for (const id of fired) this.pulses.set(id, 0);
        this.updates.forEach(update => update(state, instant));
    }

    hasTile(x: number, z: number) {
        return this.level?.hasTile(x, z) ?? false;
    }

    constructor(scene: BABYLON.Scene) {
        this.scene = scene;
        const tile = (name: string, shade: number) => {
            const material = new BABYLON.StandardMaterial(name, scene);
            material.diffuseColor = new BABYLON.Color3(shade, shade, shade);
            material.specularColor = new BABYLON.Color3(.04, .04, .04);
            return material;
        };
        this.materials = { '#': tile('stone', .95), S: tile('spawn', .6), G: tile('goal', 0) };
        this.materials.dark = tile('graphite', .12);
        this.materials.F = tile('glass', 0);
        this.materials.F.emissiveColor = new BABYLON.Color3(1,.32,.18);
        this.materials.B = tile('steel', .35);
        this.materials.G.emissiveColor = BABYLON.Color3.Red();
        scene.onBeforeAnimationsObservable.add(() => {
            const dt = Math.min(50, scene.getEngine().getDeltaTime()) / 240;
            for (const [id, time] of this.pulses) {
                const t = Math.min(1, time + dt / 2);
                const rail = this.materials['rail-' + id];
                rail.emissiveColor = BABYLON.Color3.Lerp(rail.diffuseColor, BABYLON.Color3.White(), Math.sin(t * Math.PI));
                if (t === 1) this.pulses.delete(id);
                else this.pulses.set(id,t);
            }
            for (const [mesh,target] of this.motions) {
                const delta = target - mesh.scaling.z;
                mesh.scaling.z += Math.sign(delta) * Math.min(dt,Math.abs(delta));
                if (Math.abs(delta) <= dt) this.motions.delete(mesh);
            }
        });
    }

    private badge(base: BABYLON.AbstractMesh, id: Network, bridge: boolean) {
        const key = 'badge-' + id;
        if (!this.materials[key]) {
            const tint = { A: '#68dbef', B: '#ffbd59', C: '#cea0ff' }[id];
            const rail = this.materials['rail-' + id] = new BABYLON.StandardMaterial('rail-' + id, this.scene);
            rail.disableLighting = true;
            rail.emissiveColor = rail.diffuseColor = BABYLON.Color3.FromHexString(tint);
            const texture = new DynamicTexture(key, 128, this.scene, true);
            texture.drawText(id, null, 103, 'bold 112px Arial', '#101019', tint, true);
            const material = this.materials[key] = new BABYLON.StandardMaterial(key, this.scene);
            material.disableLighting = true;
            material.emissiveTexture = texture;
        }
        const badge = CreatePlane(key, { size: .56 }, this.scene);
        badge.position.copyFrom(base.position);
        badge.position.y = .3;
        if (!bridge) badge.position.addInPlaceFromFloats(.32, .04, -.28);
        badge.billboardMode = BABYLON.Mesh.BILLBOARDMODE_ALL;
        badge.material = this.materials[key];
        badge.isPickable = false;
        this.meshes.push(badge);
    }

    private decorate(base: BABYLON.AbstractMesh, tile: string, network?: Network) {
        if (network) this.badge(base, network, tile === 'B');
        const { x,z } = base.position;
        const mark = (dx: number,dz: number,length: number,angle: number, color = 'dark') => {
            const bar = BABYLON.CreateBox('mark',{width:length,height:.018,depth:.095},this.scene);
            bar.position.set(x+dx,.012,z+dz);
            bar.rotation.y = angle;
            bar.material = this.materials[color];
            bar.isPickable = false;
            this.meshes.push(bar);
            return bar;
        };
        if (tile === 'F' || (tile === 'B' && network)) {
            const cracks = tile === 'F' ? [mark(-.28,0,.44,.5),mark(0,0,.28,-.95),mark(.26,0,.43,.55)] : [];
            if (tile === 'B') {
                for (const sign of [-1,1]) mark(sign*.4,0,.87,Math.PI/2,'rail-' + network);
            }
            this.updates.push((state, instant) => {
                const broken = state.broken?.x === x && state.broken.z === z;
                const target = tile === 'B' && network ? (state.open[network] ? .96 : .025) : (broken ? 0 : .96);
                cracks.forEach(c => c.isVisible = !broken);
                if (instant) {
                    this.motions.delete(base);
                    base.scaling.z = target;
                } else this.motions.set(base,target);
            });
        }
        if (network && (tile === 'O' || tile === 'X')) {
            const symbols: BABYLON.Mesh[] = [];
            if (tile === 'O') {
                const ring = CreateTorus('soft',{diameter:.54, thickness:.1,tessellation:32},this.scene);
                ring.position.set(x,.02,z);
                ring.isPickable = false;
                this.meshes.push(ring);
                symbols.push(ring);
            } else {
                for (const sign of [-1,1]) symbols.push(mark(0,0,.72,sign*Math.PI/4));
            }
            const stripe = mark(.4,0,.87,Math.PI/2,'rail-' + network);
            this.updates.push(state => {
                const pressed = state.pieces.some(p => (tile === 'O' || p.y === 1)
                    && footprint(p).some(c => c.x === x && c.z === z));
                stripe.scaling.x = pressed ? .45 : 1;
                for (const symbol of symbols) {
                    symbol.material = this.materials[state.open[network] ? 'G' : 'dark'];
                    symbol.position.y = pressed ? .003 : .025;
                }
            });
        }
        if (tile === 'T' || tile === '1' || tile === '2') {
            for (const sign of [-1,1]) {
                mark(0,.21*sign,tile === 'T' ? .6 : .18,0,tile === 'T' ? 'G' : 'S');
                if (tile === 'T') mark(0,.32*sign,.6,0);
            }
        }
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
        this.updates = [];
        this.motions.clear();
        this.meshes.reverse().forEach(mesh => mesh.dispose());
        this.meshes = [];
        const sources = new Map<BABYLON.Material, BABYLON.Mesh>();
        for (const { x, z, tile, network } of level.cells) {
            const material = this.materials[tile] ?? this.materials['#'];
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
            this.decorate(mesh,tile,network);
            // Dynamic support is resolved by step(). A static collider here
            // would catch the falling piece after the floor retracts.
            if (tile !== 'B' && tile !== 'F') new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, { mass: 0 }, this.scene);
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
