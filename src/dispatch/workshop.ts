import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { SpotLight } from '@babylonjs/core/Lights/spotLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import type { Scene } from '@babylonjs/core/scene'
import type { Material } from '@babylonjs/core/Materials/material'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { finishes } from './materials'
import { titles } from './layout'

export function workshop(scene: Scene) {
    const { iron, steel, brass, wood, wall, panel, dark, bulb, red, stamp } = finishes(scene)
    const room = new TransformNode('bay', scene)
    const track = new TransformNode('freight', scene)
    const lift = new TransformNode('loading rack', scene)
    const upper = new TransformNode('upper tier', scene)
    upper.parent = lift
    const fill = new HemisphericLight('skylight', Vector3.Up(), scene)
    fill.diffuse = new Color3(.77, .88, 1)
    fill.groundColor = new Color3(.38, .42, .49)
    fill.intensity = .85
    const shadows: ShadowGenerator[] = []
    function place(mesh: Mesh, parent: TransformNode, m: Material, x: number, y: number, z: number) {
        mesh.parent = parent
        mesh.position.set(x, y, z)
        mesh.material = m
        mesh.isPickable = false
        mesh.receiveShadows = true
        if (parent !== room && m !== bulb && parent !== pendants) shadows.forEach(s => s.addShadowCaster(mesh))
        return mesh
    }
    function box(p: TransformNode, m: Material, x: number, y: number, z: number,
                 width: number, height: number, depth: number) {
        return place(CreateBox(m.name, { width, height, depth }, scene), p, m, x, y, z)
    }
    function round(p: TransformNode, m: Material, x: number, y: number, z: number,
                   diameter: number, height: number, diameterTop = diameter) {
        return place(CreateCylinder(m.name, { diameterBottom: diameter, diameterTop, height, tessellation: 32 }, scene), p, m, x, y, z)
    }
    function sign(p: TransformNode, m: Material, x: number, y: number, z: number, width: number, height: number) {
        box(p, iron, x, y, z + .024, width + .035, height + .035, .045)
        place(CreatePlane(m.name, { width, height }, scene), p, m, x, y, z)
    }
    function bolt(p: TransformNode, x: number, y: number, z: number) {
        round(p, brass, x, y, z, .065, .035, .05).rotation.x = -Math.PI / 2
    }

    const pendants = new TransformNode("pendants", scene)
    for (const [p, x, y, z] of [[pendants,-2.4,6.05,-1.15], [pendants,1.45,6.05,-1.15], [track,0,5.9,5]] as const) {
        round(p, dark, x, y + 3, z, .04, 6)
        round(p, brass, x, y + .38, z, .25, .28)
        round(p, iron, x, y + .16, z, 1.18, .35, .34)
        round(p, brass, x, y, z, 1.2, .055)
        round(p, bulb, x, y - .04, z, 1.12, .04)
        const light = new SpotLight('pendant', new Vector3(x,y-.12,z), new Vector3(0,-1,.32), 1.65, 3, scene)
        light.parent = p
        light.diffuse = new Color3(1,.74,.46)
        light.intensity = 2.15
        light.range = 10
        light.shadowMinZ = .15
        light.shadowMaxZ = 11
        if (z < 0) {
            const shadow = new ShadowGenerator(1024, light)
            shadow.usePercentageCloserFiltering = true
            shadow.bias = .0005
            shadow.normalBias = .012
            shadows.push(shadow)
        }
    }

    box(room, dark, 0,-.16,0,40,.22,40)
    for (let i = -5; i <= 5; i++) {
        for (let j = -4; j <= 3; j++) box(room, wall, i*3,-.035,j*3,2.984,.07,2.984)
        box(room, wall, i*3,5,9,2.98,10,.28)
        box(room, iron, i*3-1.5,5,8.79,.16,10,.25)
    }
    for (const x of [-8,-4,7]) {
        for (const side of [-1,1]) box(room,iron,x+side*1.91,2.8,7.3,.12,5.6,1.1)
        for (let j=0; j<4; j++) {
            box(room,steel,x,.45+j*1.4,7.3,3.8,.09,1.1)
            for (let i=-1; i<=1; i++) {
                const h = .55 + ((i+j+1)%3)*.19
                box(room, j%2 ? wood : iron,x+i*1.18,.5+j*1.4+h/2,7.3,1.04,h,.9)
                box(room,brass,x+i*1.18,.74+j*1.4,6.84,.31,.1,.03)
            }
        }
    }
    for (const side of [-1,1]) {
        const x = side*1.19
        box(track,iron,x,.64,3.38,.18,.34,10.6)
        box(track,steel,x,.81,3.38,.19,.04,10.6)
        for (let j=-1.7; j<9; j+=2) box(track,iron,x,.28,j,.16,.56,.21)
        box(track,iron,side*1.45,2,7.44,.36,4,1.6)
        for (let j=0; j<9; j++) box(track,j%2 ? dark : brass,side*1.45,.5+j*.37,6.62,.31,.35,.06)
    }
    for (let i=0; i<34; i++) {
        const z = -1.73+i*.31
        round(track,steel,0,.73,z,.276,2.22).rotation.z = Math.PI/2
    }
    box(track,dark,0,2,8.72,3.2,4,.15)
    box(track,iron,0,4,7.44,3.3,1.1,1.6)
    sign(track,stamp('RECRUITER DOCK'),0,4.15,6.59,3.15,.57)
    sign(track,stamp('DISPATCH CHUTE','#a52419','#fff2d1'),0,3.63,6.59,2.28,.35)
    box(track,bulb,0,3.44,6.73,2.46,.04,.18)

    // The inside clears a 1.46 × 2.2 plate standing on its short edge.
    box(track,wood,0,.96,0,2.08,.18,1.64)
    for (const s of [-1,1]) {
        for (let i=0; i<6; i++) {
            box(track,wood,0,1.2+i*.32,s*.77,2.06,.31,.12)
            box(track,wood,s*.97,1.2+i*.32,0,.12,.31,1.42)
        }
        for (const y of [1.06,2.95]) {
            box(track,steel,0,y,s*.78,2.16,.13,.17)
            box(track,steel,s, y,0,.16,.13,1.42)
        }
        for (const t of [-1,1]) {
            box(track,iron,s*.93,2,t*.83,.22,1.94,.09)
            for (const y of [1.2,1.66,2.34,2.8]) bolt(track,s*.93,y,t*.88)
        }
        box(track,brass,s*.69,2,-.847,.055,1.85,.04)
    }
    sign(track,stamp('DISPATCH','#bd2217','#fff4d7'),0,2,-.9,1.22,.49)
    box(track,red,0,2.72,-.89,.24,.65,.05)
    round(track,red,0,2.58,-.94,.38,.09).rotation.x = Math.PI/2

    for (const p of [lift, upper]) {
        for (const s of [-1,1]) {
            box(p,iron,s*1.56,.34,0,.14,.68,.66)
            box(p,steel,s*1.56,.05,0,.23,.1,.84)
        }
        box(p,iron,0,.72,0,3.28,.41,.75)
        box(p,steel,0,.93,0,3.28,.055,.74)
        for (const x of [-1.57,0,1.57]) box(p,iron,x,1.88,.18,.075,1.9,.19)
    }
    const numbers = titles.map((_,i) => {
        const tag = new TransformNode('slot',scene)
        tag.parent = lift
        sign(tag,stamp('0'+(i+1)),0,0,-.406,.5,.29)
        for (const s of [-1,1]) bolt(tag,s*.6,0,-.39)
        return tag
    })
    const plates = titles.map((title,i) => {
        const p = new TransformNode(title, scene)
        box(p,iron,0,0,0,1.46,2.2,.16)
        box(p,steel,0,0,-.081,1.415,2.155,.046)
        box(p,dark,0,0,-.108,1.34,2.08,.018)
        box(p,panel,0,-.187,-.12,1.245,1.6,.02)
        sign(p,stamp(title),0,.82,-.16,1.245,.323)
        for (const s of [-1,1]) {
            box(p,brass,s*.638,-.19,-.126,.017,1.63,.017)
            for (const t of [-1,1]) bolt(p,s*.68,t*1.05,-.109)
        }
        for (const child of p.getChildMeshes()) {
            child.metadata = i
            child.isPickable = true
        }
        return p
    })
    return { pendants, plates, numbers, lift, upper, track }
}
