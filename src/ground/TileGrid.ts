import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { stoneCut } from './stoneCut'
import slate0 from '../textures/slate-0.webp'
import slate1 from '../textures/slate-1.webp'
import slate2 from '../textures/slate-2.webp'
import slate3 from '../textures/slate-3.webp'
import slate4 from '../textures/slate-4.webp'
import slate5 from '../textures/slate-5.webp'
import relief from '../textures/relief.webp'
import * as BABYLON from '../babylon'
import { footprint } from './footprint'
import type { State } from '../puzzle'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { CreateRibbon } from '@babylonjs/core/Meshes/Builders/ribbonBuilder'
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { bridgeColors, letterAt } from '../bridgeColors'
import type { levels, Network } from '../levels'

export class TileGrid {
    private meshes: BABYLON.AbstractMesh[] = [];
    private readonly stones: BABYLON.StandardMaterial[];
    private readonly materials: Record<string, BABYLON.StandardMaterial>;

    private readonly scene: BABYLON.Scene;
    level!: typeof levels[number];
    private updates: ((state: State, instant: boolean) => void)[] = [];
    private motions = new Map<BABYLON.AbstractMesh, number>();

    private accents = new Map<Network, BABYLON.StandardMaterial>();
    private pulses = new Map<Network, number>();

    sync(state: State, reset = false, fired: Network[] = []) {
        if (reset) this.openSlot(0);
        const instant = reset || matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (instant) {
            for (const id of this.pulses.keys()) {
                const accent = this.accents.get(id)!;
                accent.emissiveColor = accent.diffuseColor;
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
        const normal = new Texture(relief, scene);
        normal.level = .32;
        this.stones = [slate0, slate1, slate2, slate3, slate4, slate5].map((url, i) => {
            const stone = tile('stone-' + i, .95);
            stone.diffuseTexture = new Texture(url, scene);
            stone.bumpTexture = normal;
            return stone;
        });
        const spawn = tile('spawn', .6);
        spawn.diffuseTexture = this.stones[0].diffuseTexture;
        spawn.bumpTexture = normal;
        this.materials = { S: spawn, G: tile('goal', 0) };
        this.materials.dark = tile('graphite', .12);
        this.materials.F = tile('glass', 0);
        this.materials.F.emissiveColor = new BABYLON.Color3(1,.32,.18);
        this.materials.G.emissiveColor = BABYLON.Color3.Red();
        scene.onBeforeAnimationsObservable.add(() => {
            const dt = Math.min(50, scene.getEngine().getDeltaTime()) / 240;
            for (const [id, time] of this.pulses) {
                const t = Math.min(1, time + dt / 2);
                const accent = this.accents.get(id)!;
                accent.emissiveColor = BABYLON.Color3.Lerp(accent.diffuseColor, BABYLON.Color3.White(), .45 * Math.sin(t * Math.PI));
                if (t === 1) this.pulses.delete(id);
                else this.pulses.set(id,t);
            }
            for (const [mesh,target] of this.motions) {
                const delta = target - mesh.scaling.z;
                mesh.scaling.z += Math.sign(delta) * Math.min(dt,Math.abs(delta));
                this.placements.get(mesh)?.();
                if (Math.abs(delta) <= dt) this.motions.delete(mesh);
            }
        });
    }

    private accent(id: Network) {
        let material = this.accents.get(id);
        if (!material) {
            material = new BABYLON.StandardMaterial(bridgeColors[id].name, this.scene);
            material.diffuseColor = BABYLON.Color3.FromHexString(bridgeColors[id].hex);
            material.emissiveColor = material.diffuseColor;
            material.disableLighting = true;
            this.accents.set(id, material);
        }
        return material;
    }

    private placements = new Map<BABYLON.AbstractMesh, () => void>();
    private recessInks: BABYLON.StandardMaterial[] = [];
    private lettersEnabled = false;
    private labels: ((enabled: boolean) => void)[] = [];
    private inks = new Map<Network, BABYLON.StandardMaterial>();

    showLetters(enabled: boolean) {
        this.lettersEnabled = enabled;
        this.labels.forEach(apply => apply(enabled));
    }

    private letter(id: Network, size: number) {
        let ink = this.inks.get(id);
        if (!ink) {
            const texture = new DynamicTexture('glyph-' + id, 128, this.scene, true);
            texture.hasAlpha = true;
            const ctx = texture.getContext();
            ctx.font = 'bold 128px Arial, sans-serif';
            ctx.fillStyle = 'white';
            ctx.fillText(id, (128 - ctx.measureText(id).width) / 2, 110);
            texture.update();
            ink = new BABYLON.StandardMaterial('ink-' + id, this.scene);
            ink.disableLighting = true;
            ink.emissiveColor = BABYLON.Color3.FromHexString('#15151B');
            ink.diffuseTexture = texture;
            this.inks.set(id, ink);
        }
        const glyph = CreateGround('letter-' + id, { width: size, height: size }, this.scene);
        glyph.rotation.y = Math.PI / 2;
        glyph.material = ink;
        glyph.isPickable = false;
        this.meshes.push(glyph);
        return glyph;
    }

    private labelDeck(base: BABYLON.AbstractMesh, id: Network) {
        const { x, z } = base.position;
        let glyph: BABYLON.Mesh | undefined;
        this.labels.push(enabled => {
            if (enabled && !glyph) {
                const letter = glyph = this.letter(id, .63);
                const ink = this.inks.get(id)!;
                const recessed = new BABYLON.StandardMaterial('recess-' + id, this.scene);
                recessed.disableLighting = true;
                recessed.diffuseTexture = ink.diffuseTexture;
                recessed.emissiveColor = this.accent(id).diffuseColor;
                this.recessInks.push(recessed);
                // Keep the inlay down in the socket until the deck can support it.
                const place = () => {
                    const open = base.scaling.z >= .63;
                    letter.position.set(x, open ? .006 : -.078, z);
                    letter.material = open ? ink : recessed;
                };
                this.placements.set(base, place);
                place();
            }
            if (glyph) glyph.isVisible = enabled;
        });
    }

    private socket(x: number, z: number, id: Network) {
        const square = (r: number) => [
            new BABYLON.Vector3(-r, 0, -r), new BABYLON.Vector3(r, 0, -r),
            new BABYLON.Vector3(r, 0, r), new BABYLON.Vector3(-r, 0, r),
        ];
        const rim = CreateRibbon('bridge recess', {
            pathArray: [square(.46), square(.40)], closePath: true,
            sideOrientation: BABYLON.Mesh.DOUBLESIDE,
        }, this.scene);
        rim.position.set(x, -.08, z);
        rim.material = this.accent(id);
        rim.visibility = .65;
        rim.isPickable = false;
        this.meshes.push(rim);
    }

    private decorate(base: BABYLON.AbstractMesh, tile: string, network?: Network) {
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
            if (tile === 'B' && network) {
                this.socket(x, z, network);
                if (letterAt(this.level, x, z)) this.labelDeck(base, network);
            }
            this.updates.push((state, instant) => {
                const broken = state.broken?.x === x && state.broken.z === z;
                const target = tile === 'B' && network ? (state.open[network] ? .96 : 0) : (broken ? 0 : .96);
                cracks.forEach(c => c.isVisible = !broken);
                if (instant) {
                    this.motions.delete(base);
                    base.scaling.z = target;
                    this.placements.get(base)?.();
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
            for (const symbol of symbols) symbol.material = this.materials.dark;
            let glyph: BABYLON.Mesh | undefined;
            this.labels.push(enabled => {
                if (enabled && !glyph) glyph = this.letter(network, .49);
                if (glyph) {
                    glyph.isVisible = enabled;
                    glyph.position.set(x, base.position.y + .076, z - .22);
                }
                for (const symbol of symbols) {
                    symbol.scaling.setAll(enabled ? .64 : 1);
                    symbol.position.z = z + (enabled ? .21 : 0);
                }
            });
            this.updates.push(state => {
                const pressed = state.pieces.some(p => (tile === 'O' || p.y === 1)
                    && footprint(p).some(c => c.x === x && c.z === z));
                base.position.y = pressed ? -.105 : -.07;
                if (glyph) glyph.position.y = base.position.y + .076;
                for (const symbol of symbols) {
                    symbol.position.y = pressed ? -.032 : .025;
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

    accepts(state: State) {
        const { x, z } = this.level.goal;
        const [piece] = state.pieces;
        return state.pieces.length === 1 && piece.y === 1 && piece.x === x && piece.z === z;
    }

    openSlot: (fraction: number) => void = () => {};

    private screeningSlot(cover: BABYLON.AbstractMesh, stone: BABYLON.Material) {
        const { x, z } = cover.position;
        const part = (name: string, width: number, height: number, depth: number,
            dx: number, y: number, dz: number, material = this.materials.dark) => {
            const mesh = BABYLON.CreateBox(name, {width,height,depth}, this.scene);
            mesh.position.set(x+dx,y,z+dz);
            mesh.material = material;
            mesh.isPickable = false;
            this.meshes.push(mesh);
            return mesh;
        };
        cover.material = stone;
        part('shaft floor',1,.04,1,0,-2.5,0);
        for (const side of [-1,1]) {
            part('shaft',1,2.48,.02,0,-1.26,.51*side);
            part('shaft',.02,2.48,1,.51*side,-1.26,0);
            part('screening light',1.04,.035,.053,0,.006,.49*side,this.materials.G);
            part('screening light',.053,.035,1.04,.49*side,.006,0,this.materials.G);
        }
        const slot = part('screening slot',.74,.01,.16,0,.006,0,this.materials.G);
        this.openSlot = fraction => {
            cover.scaling.z = .96*(1-fraction);
            cover.position.z = z+.48*fraction;
            cover.isVisible = fraction < 1;
            slot.isVisible = fraction === 0;
        };
    }

    build(level: typeof levels[number], finish?: BABYLON.Material) {
        this.level = level;
        this.updates = [];
        this.motions.clear();
        this.meshes.reverse().forEach(mesh => mesh.dispose());
        this.meshes = [];
        this.labels = [];
        this.placements.clear();
        this.recessInks.forEach(material => material.dispose());
        this.recessInks = [];
        this.inks.forEach(material => material.dispose(false, true));
        this.inks.clear();
        this.pulses.clear();
        this.accents.forEach(material => material.dispose());
        this.accents.clear();
        // Keep seams visible between adjacent unlit decks, even at a shallow angle.
        const side = new BABYLON.Color4(.48, .48, .48, 1);
        const top = new BABYLON.Color4(1, 1, 1, 1);
        const accentBox = { faceColors: [side, side, side, side, top, side] };
        const sources = new Map<BABYLON.Material, BABYLON.Mesh>();
        for (const { x, z, tile, network } of level.cells) {
            const { variant, turns } = stoneCut(x, z);
            const stone = finish ?? this.stones[variant];
            const material = network ? this.accent(network) : this.materials[tile] ?? stone;
            const name = 'tile_' + x + ',' + z;
            const source = sources.get(material);
            const mesh = source?.createInstance(name) ?? BABYLON.CreateBox(name, network ? accentBox : {}, this.scene);
            if (mesh instanceof BABYLON.Mesh) {
                mesh.material = material;
                sources.set(material, mesh);
            }
            // Vary the cut without breaking instancing or rotating bridge animations.
            if (tile === '#' || tile === 'S') mesh.rotation.y = turns * Math.PI / 2;
            mesh.scaling.set(.96, .14, .96);
            mesh.position.set(x, -.07, z);
            mesh.isPickable = false;
            this.meshes.push(mesh);
            this.decorate(mesh,tile,network);
            // Dynamic support is resolved by step(). A static collider here
            // would catch the falling piece after the floor retracts.
            if (tile !== 'B' && tile !== 'F') new BABYLON.PhysicsAggregate(mesh, BABYLON.PhysicsShapeType.BOX, { mass: 0 }, this.scene);
            if (tile === 'G') this.screeningSlot(mesh, stone);
        }
        this.showLetters(this.lettersEnabled);
    }
}
