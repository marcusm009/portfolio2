import { Color3, CreateBox, HemisphericLight, Mesh, Scene, StandardMaterial, TransformNode, Vector3 } from './babylon';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { PointLight } from '@babylonjs/core/Lights/pointLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { finishes } from './studio-materials';
import { slot, titles } from './studio-layout';

export function buildStudio(scene: Scene, compact: boolean) {
    const fill = new HemisphericLight('skylight', new Vector3(0, 1, -.65), scene);
    fill.groundColor = Color3.FromHexString('#987457');
    fill.intensity = .66;
    const sun = new DirectionalLight('window', new Vector3(.55, -1, .56), scene);
    sun.position.set(-8, 15, -8);
    sun.diffuse = Color3.FromHexString('#ffebcf');
    sun.intensity = .79;
    sun.shadowMinZ = 4;
    sun.shadowMaxZ = 36;
    sun.shadowFrustumSize = 20;
    const shadows = new ShadowGenerator(2048, sun);
    shadows.usePercentageCloserFiltering = true;
    shadows.bias = .00035;
    shadows.normalBias = .012;

    const { grain, material, ink } = finishes(scene);
    const walnut = grain('walnut', '#955733', true);
    const oak = grain('oiled oak', '#bc7a46', true);
    const hide = grain('bottle green leather', '#234842');
    const paper = grain('cotton rag', '#fff5da');
    const kraft = grain('kraft', '#cc8c51');
    const brass = material('brushed brass', '#dca34e', .78);
    const bronze = material('patina', '#69432a', .35);
    const enamel = material('pine enamel', '#163934', .32);
    const wax = material('vermilion', '#b32717', .24);
    const room = new TransformNode('studio', scene);
    function group(name: string, x: number, y: number, z: number, parent = room) {
        const node = new TransformNode(name, scene);
        node.parent = parent;
        node.position.set(x, y, z);
        return node;
    }
    function place(mesh: Mesh, parent: TransformNode, m: StandardMaterial, x: number, y: number, z: number, cast = true) {
        mesh.parent = parent;
        mesh.position.set(x, y, z);
        mesh.material = m;
        mesh.receiveShadows = true;
        if (cast) shadows.addShadowCaster(mesh);
        return mesh;
    }
    function box(p: TransformNode, m: StandardMaterial, width: number, height: number, depth: number,
        x: number, y: number, z: number, cast = true) {
        return place(CreateBox(m.name, { width, height, depth }, scene), p, m, x, y, z, cast);
    }
    function round(p: TransformNode, m: StandardMaterial, diameter: number, height: number,
        x: number, y: number, z: number, top = diameter) {
        return place(CreateCylinder(m.name, { diameterBottom: diameter, diameterTop: top, height, tessellation: 48 }, scene),
            p, m, x, y, z);
    }
    function print(p: TransformNode, text: string, width: number, height: number, y: number, z: number,
        color = '#173932', font = 'bold SIZEpx Georgia, serif') {
        return place(CreatePlane(text, { width, height }, scene), p, ink(text, width / height, color, font), 0, y, z, false);
    }

    const plaster = grain('limewash', '#938673');
    box(room, plaster, 80, 44, .2, 0, 9, 7, false);
    box(room, walnut, 80, .3, 70, 0, -7.2, 0, false);
    box(room, oak, 80, .12, .2, 0, 1, 6.8, false);
    box(room, walnut, 19, .42, 11, 0, -.21, 0, false);
    box(room, bronze, 18.96, .06, 10.96, 0, -.44, 0);
    for (const x of [-8, 8]) box(room, walnut, .6, 6.6, 9, x, -3.75, 0);
    const pad = group('desk pad', 0, .03, -.45);
    const w = compact ? 7.7 : 12.2;
    box(pad, hide, w, .06, 7.55, 0, 0, 0);
    for (const side of [-1, 1]) {
        box(pad, bronze, w - .24, .006, .014, 0, .031, side * 3.65);
        box(pad, bronze, .014, .006, 7.3, side * (w / 2 - .12), .031, 0);
    }

    for (const i of compact ? [0, 2] : [0]) {
        const { y, z } = slot(i, compact);
        const rack = group('sorter', compact ? 0 : -1.65, .06, z);
        const span = compact ? 3.99 : 7.82;
        const rise = y - 1.5;
        box(rack, walnut, span, rise + .17, 1.05, 0, (rise + .17) / 2, 0);
        box(rack, oak, span, .24, .16, 0, rise + .28, -.16);
        box(rack, oak, span, .61, .18, 0, rise + .47, .17);
        box(rack, brass, span, .022, .024, 0, rise + .13, -.53);
        for (let j = 0; j <= (compact ? 2 : 4); j++)
            box(rack, walnut, .08, .36, .65, (j - (compact ? 1 : 2)) * 1.91, rise + .34, 0);
    }
    const cards = titles.map((title, i) => {
        const { x, y, z } = slot(i, compact);
        const card = group(title, x, y, z);
        const binding = grain(title, ['#204339', '#8b4028', '#30455a', '#634233'][i]);
        box(card, binding, 1.78, 2.55, .105, 0, 0, 0);
        box(card, paper, 1.66, 2.43, .018, 0, 0, -.059);
        print(card, title, 1.45, .36, .85, -.071);
        box(card, brass, 1.32, .013, .004, 0, .59, -.07);
        for (const side of [-1, 1]) {
            box(card, brass, .21, .07, .15, side * .792, 1.245, 0);
            box(card, brass, .06, .16, .15, side * .867, 1.14, 0);
        }
        for (const mesh of card.getChildMeshes()) mesh.metadata = { card: i };
        return card;
    });

    const parcel = group('parcel', compact ? -1.78 : 4.02, .06, compact ? -2.55 : 1.18);
    if (compact) parcel.scaling.setAll(.8);
    box(parcel, kraft, 3, .08, 2.14, 0, .04, 0);
    for (const s of [-1, 1]) {
        box(parcel, kraft, 3, 1.03, .065, 0, .52, s * 1.04);
        box(parcel, kraft, .065, 1, 2.02, s * 1.47, .51, 0);
        box(parcel, brass, .13, .99, .025, s * 1.38, .5, -1.08);
        box(parcel, brass, .088, .055, 2.15, s * 1.47, 1, 0);
        box(parcel, kraft, .045, .66, 2, s * 1.62, 1.32, 0).rotation.z = -s * .46;
    }
    box(parcel, kraft, 2.98, 2.12, .055, 0, 1.97, 1.54).rotation.x = .49;
    box(parcel, bronze, 2.87, .014, 2, 0, .085, 0);
    const tag = group('shipping tag', 0, .53, -1.11, parcel);
    tag.rotation.z = -.065;
    box(tag, paper, 1.68, .56, .024, 0, 0, 0);
    print(tag, 'Marcus Mills', 1.38, .25, .05, -.016);
    box(tag, bronze, 1.23, .012, .01, 0, -.13, -.016);
    round(tag, wax, .45, .09, .85, -.13, -.065).rotation.x = Math.PI / 2;
    round(tag, wax, .35, .1, .85, -.13, -.083).rotation.x = Math.PI / 2;
    print(group('seal', .85, -.13, -.14, tag), 'M', .24, .23, 0, 0, '#ffcb83');

    const tray = group('inbox', compact ? 1.79 : 4, .06, compact ? -1.87 : -1.88);
    box(tray, enamel, 3.26, .14, 2.44, 0, .07, 0);
    box(tray, hide, 3.1, .02, 2.27, 0, .15, 0);
    for (const s of [-1, 1]) {
        box(tray, enamel, .08, .5, 2.44, s * 1.59, .3, 0);
        box(tray, brass, .085, .026, 2.44, s * 1.59, .55, 0);
        box(tray, enamel, 3.1, .5, .08, 0, .3, s * 1.18);
    }
    box(tray, brass, 2.86, .4, .04, 0, .29, -1.24);
    print(tray, 'RECRUITER INBOX', 2.68, .29, .29, -1.266, '#251b13', 'bold SIZEpx Arial, sans-serif');

    const lamp = group('reading lamp', compact ? -3.49 : -5.74, .06, 2);
    round(lamp, bronze, 1.22, .14, 0, .07, 0, 1.1);
    round(lamp, brass, 1.08, .09, 0, .18, 0, .83);
    const h = compact ? 8.7 : 4.36;
    round(lamp, brass, .095, h, 0, h / 2, 0);
    const arm = round(lamp, brass, .11, 2.42, .7, h, -.985);
    arm.rotation.z = -Math.PI / 2;
    arm.rotation.y = .95;
    round(lamp, bronze, .29, .25, 0, h, 0);
    const shade = group('shade', 1.4, h - .45, -1.97, lamp);
    round(shade, enamel, 1.64, .8, 0, 0, 0, .53);
    round(shade, brass, 1.67, .055, 0, -.405, 0);
    const glow = material('opal', '#ffdf92');
    glow.emissiveColor = new Color3(1, .78, .38);
    round(shade, glow, 1.55, .04, 0, -.45, 0);
    const bulb = new PointLight('lamp', new Vector3(0, -.62, 0), scene);
    bulb.parent = shade;
    bulb.diffuse = Color3.FromHexString('#ffba62');
    bulb.range = 5;
    bulb.intensity = .65;

    const pen = group('fountain pen', compact ? 2.7 : -2, .16, compact ? .79 : -2.3);
    pen.rotation.y = .18;
    pen.rotation.z = 1.57;
    round(pen, enamel, .17, 2.1, 0, 0, 0);
    round(pen, brass, .18, .08, 0, -.36, 0);
    round(pen, brass, .16, .38, 0, 1.24, 0, .012);
    box(pen, brass, .034, .57, .03, .091, -.68, 0);
    if (compact) pen.rotation.y = 1.48;
    const pot = group('planter', compact ? 2.81 : 6.6, compact ? .06 : 0, 2.72);
    round(pot, paper, .94, 1, 0, .5, 0, 1.26);
    round(pot, bronze, 1.19, .025, 0, 1, 0);
    const leaves = [hide, material('sage', '#648050'), material('olive', '#3e6038')];
    for (let i = 0; i < 17; i++) {
        const stem = group('rosette', 0, 1, 0, pot);
        stem.rotation.y = i * 2.4;
        const tilt = group('leaf', 0, 0, 0, stem);
        tilt.rotation.z = .16 + i * .067;
        place(CreateSphere('leaf', { diameterX: .38, diameterY: 1.62, diameterZ: .11, segments: 12 }, scene),
            tilt, leaves[i % 3], 0, .71, 0);
    }
    return cards;
}
