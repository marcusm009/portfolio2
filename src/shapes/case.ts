import * as B from '../babylon';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import slate from '../textures/slate-2.webp';
import steel from '../textures/steel.webp';

function part(parent: B.AbstractMesh, name: string, material: B.Material,
    width: number, height: number, depth: number, x: number, y: number, z: number) {
    const box = B.CreateBox(name, { width, height, depth }, parent.getScene());
    box.parent = parent;
    box.material = material;
    box.position.set(x,y,z);
    box.isPickable = false;
    return box;
}

// A wax-red envelope with two raised strokes tracing the flap.
export function stamp(parent: B.AbstractMesh, red: B.Material, trim: B.Material, sign = 1) {
    const seal = part(parent,'envelope',red,.62,.012,.43,0,0,0);
    seal.rotation.x = sign < 0 ? Math.PI : 0;
    for (const side of [-1,1]) {
        part(seal,'fold',trim,.32,.006,.042,side*.132,.009,.052).rotation.y = -side*.57;
    }
    return seal;
}

export function bindCase(root: B.Mesh, cubes: B.Mesh[]) {
    const scene = root.getScene();
    const metal = new B.StandardMaterial('brass',scene);
    metal.diffuseTexture = new Texture(steel,scene);
    metal.diffuseColor = new B.Color3(1,.78,.43);
    metal.emissiveColor = new B.Color3(.24,.15,.06);
    const stone = new B.StandardMaterial('case slate',scene);
    stone.diffuseTexture = new Texture(slate,scene);
    const red = new B.StandardMaterial('wax',scene);
    red.emissiveColor = new B.Color3(.93,.025,.015);
    red.diffuseColor = B.Color3.Black();
    part(root,'body',stone,.95,1.95,.95,0,0,0);
    for (const shell of [root,...cubes]) {
        const half = shell === root ? 1 : .5;
        for (const side of [-1,1]) {
            part(shell,'rim',metal,.99,.085,.99,0,side*(half-.067),0);
            part(shell,'strap',metal,.075,2*half-.05,.988,side*.31,0,0);
            stamp(shell,red,metal,side).position.y = side*(half-.018);
            part(shell,'clasp',metal,.2,.24,.024,0,0,side*.488);
        }
        part(shell,'band',metal,.99,.09,.99,0,0,0);
    }
}
