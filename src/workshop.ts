import '@babylonjs/core/Culling/ray';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import { Vector3 as V } from '@babylonjs/core/Maths/math.vector';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { faces, parseFace, syncFace } from './faces';
import slate from './textures/slate-0.webp';
import relief from './textures/relief.webp';
import steel from './textures/steel.webp';

// Octagonal cuts around a planar centre, with a separate light-catching bevel on each side.
function slab(scene: Scene, name: string) {
    const mesh = new Mesh(name, scene);
    const data = new VertexData();
    const positions: number[] = [], indices: number[] = [], uvs: number[] = [];
    for (const z of [-.13, -.065, .065, .13]) {
        const inset = Math.abs(z) === .13 ? .065 : 0;
        const x = .74 - inset, y = 1.13 - inset, c = .12;
        const start = positions.length / 3;
        for (const [a,b] of [[-x+c,-y],[x-c,-y],[x,-y+c],[x,y-c],[x-c,y],[-x+c,y],[-x,y-c],[-x,-y+c]]) {
            positions.push(a,b,z);
            uvs.push(.5+a/1.5, .5+b/2.3);
        }
        if (start) for (let i=0; i<8; i++) {
            const a = start+i, b = start+(i+1)%8;
            indices.push(a-8,a,b, a-8,b,b-8);
        }
    }
    for (let i=1; i<7; i++) indices.push(0,i,i+1, 24,25+i,24+i);
    data.positions = positions;
    data.indices = indices;
    data.uvs = uvs;
    data.normals = [];
    VertexData.ComputeNormals(positions, indices, data.normals);
    data.applyToMesh(mesh);
    mesh.convertToFlatShadedMesh();
    return mesh;
}

// Stroke coordinates on a 4 by 6 grid. Each path becomes solid metal inlay.
const alphabet: Record<string,string> = {
    A:'002640 1333', B:'00063645443303 3342413000', C:'46060040', E:'46060040 0333',
    J:'46401001', M:'0006234640', N:'00064046', O:'0006464000', P:'0006464303',
    R:'0006464303 1340', S:'460603434000', T:'0646 2620', U:'06004046',
};

export function start(canvas: HTMLCanvasElement, notify: (event: 'frame' | 'lost') => void) {
    const engine = new Engine(canvas, true);
    const scene = new Scene(engine);
    scene.clearColor = new Color4(.07,.11,.14,1);
    const camera = new FreeCamera('observer', new V(0,4,-10), scene);
    camera.minZ = .1;
    camera.fov = .71;
    const fill = new HemisphericLight('skylight', V.Up(), scene);
    fill.diffuse = new Color3(.78,.9,1);
    fill.groundColor = new Color3(.42,.35,.3);
    fill.intensity = .78;
    const sun = new DirectionalLight('high window', new V(.48,-1,.55), scene);
    sun.position.set(-5,11,-6);
    sun.diffuse = new Color3(1,.86,.68);
    sun.intensity = 1.28;
    sun.shadowMinZ = 1;
    sun.shadowMaxZ = 28;
    sun.shadowFrustumSize = 13;
    const shadows = new ShadowGenerator(1024, sun);
    shadows.usePercentageCloserFiltering = true;
    shadows.bias = .0004;
    shadows.normalBias = .016;

    const grain = new Texture(slate, scene);
    const bump = new Texture(relief, scene);
    bump.level = .25;
    const metal = new Texture(steel, scene);
    function finish(name: string, hex: string, map = grain) {
        const m = new StandardMaterial(name, scene);
        m.diffuseColor = Color3.FromHexString(hex);
        m.diffuseTexture = map;
        m.specularColor = Color3.White().scale(map === metal ? .47 : .055);
        if (map === grain) m.bumpTexture = bump;
        return m;
    }
    const stone = finish('limestone','#ffebbe');
    const basalt = finish('basalt','#536874');
    const wall = finish('masonry','#354953');
    const oak = finish('walnut','#844831');
    const iron = finish('iron','#26333b',metal);
    const brass = finish('brass','#ecac54',metal);
    const wax = finish('vermilion','#ed2016',metal);
    const red = finish('oxblood enamel','#b32121',metal);
    const paper = finish('vellum','#ffe5ac',metal);
    function place(mesh: Mesh, mat: StandardMaterial, x:number,y:number,z:number, parent?:TransformNode) {
        mesh.parent = parent ?? null;
        mesh.position.set(x,y,z);
        mesh.material = mat;
        mesh.receiveShadows = true;
        mesh.isPickable = false;
        if (parent) shadows.addShadowCaster(mesh, false);
        return mesh;
    }
    function box(mat: StandardMaterial,x:number,y:number,z:number,width:number,height:number,depth:number,parent?:TransformNode) {
        return place(CreateBox(mat.name,{width,height,depth},scene),mat,x,y,z,parent);
    }
    function disc(parent: TransformNode, mat: StandardMaterial,x:number,y:number,z:number,diameter:number,height:number) {
        const mesh = place(CreateCylinder(mat.name,{diameter,height,tessellation:24},scene),mat,x,y,z,parent);
        mesh.rotation.x = Math.PI/2;
        return mesh;
    }
    function stroke(parent: TransformNode, mat: StandardMaterial, x:number,y:number,z:number,
                    dx:number,dy:number, thickness:number) {
        const line = box(mat,x+dx/2,y+dy/2,z,Math.hypot(dx,dy)+thickness/2,thickness,.012,parent);
        line.rotation.z = Math.atan2(dy,dx);
        return line;
    }
    function label(parent: Mesh, word: string) {
        const lines: Mesh[] = [];
        const unit = .024;
        [...word.toUpperCase()].forEach((letter,i) => {
            for (const path of alphabet[letter].split(' ')) {
                const points = [...path].map(Number);
                for (let j=2;j<points.length;j+=2) {
                    const x = points[j-2], y = points[j-1];
                    lines.push(stroke(parent,iron,(6*i-3*word.length+1+x)*unit,.64+y*unit,-.132,
                        (points[j]-x)*unit,(points[j+1]-y)*unit,.023));
                }
            }
        });
        const lettering = Mesh.MergeMeshes(lines)!;
        lettering.parent = parent;
        lettering.isPickable = false;
    }

    const tablets = faces.map((name,i) => {
        const tile = place(slab(scene,name),stone,0,0,0);
        tile.isPickable = true;
        shadows.addShadowCaster(tile,false);
        label(tile,name);
        for (const sign of [-1,1]) {
            box(brass,0,sign*.94,-.132,1.08,.022,.012,tile);
            box(brass,sign*.59,0,-.132,.018,1.76,.012,tile);
        }
        box(basalt,0,.53,-.132,1.04,.018,.012,tile);
        for (let j=0;j<=i;j++) box(brass,(j-i/2)*.11,-.8,-.136,.063,.063,.018,tile).rotation.z = Math.PI/4;
        return tile;
    });

    // The lower trolley and receiving dock sit on separate lengths of track.
    function seal(parent: TransformNode, z:number) {
        disc(parent,brass,0,.63,z,.43,.08);
        disc(parent,wax,0,.63,z-.054,.36,.08);
        for (const sign of [-1,1]) stroke(parent,brass,0,.59,z-.098,sign*.105,.085,.028);
    }
    const chest = new TransformNode('dispatch case',scene);
    box(basalt,0,.41,0,1.67,.72,1,chest);
    box(basalt,0,.88,0,1.7,.22,1.04,chest);
    box(iron,0,.76,0,1.74,.07,1.07,chest);
    box(iron,0,.1,0,1.74,.11,1.06,chest);
    for (const sign of [-1,1]) {
        box(brass,sign*.62,.53,0,.125,.98,1.09,chest);
        for (const y of [.22,.65,.89]) disc(chest,iron,sign*.62,y,-.55,.063,.028);
        stroke(chest,brass,0,.56,-.515,sign*.58,.33,.035);
    }
    seal(chest,-.56);

    const inbox = new TransformNode('receiving tray',scene);
    box(red,0,.12,0,1.48,.2,1,inbox);
    box(red,0,.68,.45,1.48,1.2,.1,inbox);
    box(red,0,.42,-.45,1.48,.6,.1,inbox);
    for (const sign of [-1,1]) box(red,sign*.69,.46,0,.1,.7,1,inbox);
    for (let i=0;i<3;i++) {
        const letter = box(paper,0,.6,i*.18-.18,1.13,.83+i*.1,.075,inbox);
        letter.rotation.z = (i-1)*.09;
        letter.rotation.x = .15;
        for (const sign of [-1,1]) stroke(letter,oak,0,.14,-.04,sign*.54,.26+i*.05,.01);
    }
    box(brass,0,.72,-.46,1.5,.05,.12,inbox);
    seal(inbox,-.52);

    function track(length:number, level:number) {
        const root = new TransformNode('track',scene);
        box(oak,0,-.33,0,length,.28,1.18,root);
        for (const sign of [-1,1]) {
            box(iron,0,-.11,sign*.4,length,.17,.15,root);
            box(brass,0,-.025,sign*.4,length,.05,.18,root);
            const legHeight = level + 2.25 - .47;
            box(iron,sign*(length/2-.24),-.47-legHeight/2,0,.23,legHeight,.91,root);
        }
        for (let x=.2;x<length;x+=.4) box(iron,x-length/2,-.145,0,.13,.09,1.16,root);
        root.position.y = level;
        return root;
    }
    const docks = [track(1.88,-.45),track(1.58,-.45)];
    const longRail = track(7,.76);
    const tiers = [track(3.55,2.92),track(3.55,.46)];

    // Staggered masonry and a bank of pigeonholes with brass pulls and bundled post.
    for (let row=0;row<16;row++) {
        for (let col=-5;col<=5;col++) box(row%3 ? wall : basalt,
            col*2.4+(row%2)*1.2,row*.86-2,6,2.37,.84,.48);
    }
    for (let i=-6;i<=6;i++) box(basalt,i*1.52,-2.35,0,1.5,.2,19);
    const cabinet = new TransformNode('sorting desk',scene);
    cabinet.position.set(0,0,4.5);
    box(iron,0,2,0,15,8,.2,cabinet);
    for (let row=0;row<=5;row++) box(oak,0,row*1.23-.43,-.55,15,.11,1.1,cabinet);
    for (let i=-5;i<=5;i++) {
        box(oak,i*1.47,2.65,-.55,.11,6.2,1.1,cabinet);
        if (i===5) break;
        const x = (i+.5)*1.47;
        for (let j=0;j<5;j++) {
            const y = j*1.23+.17;
            if ((i+j*3)%4===0) {
                box(paper,x,y-.33,-.65,.96,.42,.73,cabinet);
                box(oak,x,y-.33,-.65,.08,.44,.75,cabinet);
            } else if ((i+j)%3!==0) {
                box(oak,x,y,-.69,1.31,1.06,.75,cabinet);
                box(brass,x,y,-1.08,.44,.18,.06,cabinet);
                box(iron,x,y,-1.12,.32,.075,.04,cabinet);
            }
        }
    }

    let selected = parseFace(location.hash);
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const homes = tablets.map(() => new V());
    const target = new V();
    let radius = 0, readingDistance = 0;
    function layout() {
        engine.setHardwareScalingLevel(1/Math.min(devicePixelRatio,2));
        engine.resize();
        const aspect = engine.getAspectRatio(camera);
        const narrow = aspect < 1.12;
        const tangent = Math.tan(camera.fov/2);
        target.set(0,narrow ? 1.85 : 1.2,0);
        radius = Math.max((narrow ? 3.55 : 2.5)/tangent,(narrow ? 2.16 : 3.94)/(aspect*tangent)) + 1.65;
        readingDistance = Math.max(1.37,.93/aspect)/tangent + .13;
        longRail.setEnabled(!narrow);

        tiers.forEach((tier,i) => {
            tier.setEnabled(narrow);
            tier.position.z = i ? 0 : 1.32;
        });
        homes.forEach((home,i) => {
            if (narrow) home.copyFrom(tiers[Math.floor(i/2)].position).addInPlaceFromFloats(i%2 ? .84 : -.84,1.13,0);
            else home.set((i-1.5)*1.68,longRail.position.y+1.13,0);
        });
        [chest,inbox].forEach((item,i) => {
            item.position.set((i ? 1 : -1)*(narrow ? 1.04 : 1.65),narrow ? -.83 : -.45,-1.75);
            docks[i].position.copyFrom(item.position);
        });
    }

    const events = new AbortController();
    const options = {signal: events.signal};
    function select(index?: number) {
        selected = index;
        if (index === undefined) history.replaceState(history.state,'',location.pathname+location.search);
        else syncFace(index);
    }
    let yaw = .105, tilt = .29, desiredYaw = yaw, desiredTilt = tilt;
    let drag: {id:number,x:number,y:number,yaw:number,tilt:number,moved:boolean} | undefined;
    canvas.addEventListener('pointerdown', e => {
        if (!e.isPrimary || e.button!==0) return;
        canvas.setPointerCapture(e.pointerId);
        drag = {id:e.pointerId,x:e.clientX,y:e.clientY,yaw,tilt,moved:false};
    }, options);
    canvas.addEventListener('pointermove', e => {
        if (!drag || drag.id!==e.pointerId) return;
        const dx = e.clientX-drag.x, dy = e.clientY-drag.y;
        if (!drag.moved && Math.hypot(dx,dy)<6) return;
        drag.moved = true;
        desiredYaw = Math.max(-.46,Math.min(.46,drag.yaw-dx*.005));
        desiredTilt = Math.max(.12,Math.min(.46,drag.tilt+dy*.004));
    }, options);
    canvas.addEventListener('lostpointercapture', () => { drag = undefined; }, options);
    canvas.addEventListener('pointerup', e => {
        if (drag?.id!==e.pointerId || drag.moved) return;
        const hit = scene.pick(e.clientX,e.clientY).pickedMesh;
        const index = tablets.findIndex(tile => tile===hit);
        select(index<0 || index===selected ? undefined : index);
    }, options);
    window.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (e.key==='Escape') select();
        if (/^[1-4]$/.test(e.key)) select(Number(e.key)-1);
    }, options);
    window.addEventListener('hashchange', () => { selected = parseFace(location.hash); }, options);
    window.addEventListener('resize', layout, options);
    layout();
    const focus = tablets.map(() => 0);
    let first = true;
    engine.onContextLostObservable.add(() => notify('lost'));
    engine.onContextRestoredObservable.add(() => { first = true; });
    engine.runRenderLoop(() => {
        const blend = first || reduced.matches ? 1 : 1-Math.exp(-engine.getDeltaTime()*.009);
        yaw += (desiredYaw-yaw)*blend;
        tilt += (desiredTilt-tilt)*blend;
        const outward = new V(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),-Math.cos(yaw)*Math.cos(tilt));
        camera.position.copyFrom(target).addInPlace(outward.scale(radius));
        camera.setTarget(target);
        const reading = target.add(outward.scale(radius-readingDistance));
        tablets.forEach((tile,i) => {
            const active = selected===i;
            focus[i] += ((active ? 1 : 0)-focus[i])*blend;
            V.LerpToRef(homes[i],reading,focus[i],tile.position);
            tile.rotation.set(tilt*focus[i],-yaw*focus[i],0);
        });
        scene.render();
        if (first) notify('frame');
        first = false;
    });
    return () => {
        events.abort();
        engine.dispose();
    };
}
