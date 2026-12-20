import { expect, it, vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { Ray } from '@babylonjs/core/Culling/ray'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { layout, titles } from './layout'
import { vault } from './vault'

it('keeps four independently pickable tablets while rebuilding the vault',()=>{
    const engine = new NullEngine()
    // Skip rasterization in Node while using Babylon for geometry and ray tests.
    vi.spyOn(engine,'createCanvas').mockImplementation((width,height)=>{
        const noop=()=>{}
        const context={
            createImageData:(width:number,height:number)=>({data:new Uint8ClampedArray(width*height*4)}),
            putImageData:noop,drawImage:noop,save:noop,restore:noop,translate:noop,
            strokeRect:noop,fillRect:noop,fillText:noop,beginPath:noop,lineTo:noop,fill:noop,
        }
        return {width,height,getContext:()=>context} as unknown as ReturnType<typeof engine.createCanvas>
    })
    try {
        const scene = new Scene(engine)
        const {build,tablets}=vault(scene)
        for (const aspect of [1.6,390/844]) {
            const plan=layout(aspect)
            const masonry=build(plan.stacked)
            expect(scene.meshes).toHaveLength(masonry.length+4)
            expect(masonry.every(m=>!m.isPickable && m.getTotalVertices()>0)).toBe(true)
            plan.tablets.forEach(({x,y,z},i)=>{
                tablets[i].position.set(x,y,z)
                tablets[i].computeWorldMatrix(true)
            })
            plan.tablets.forEach(({x,y,z},i)=>{
                const hit=scene.pickWithRay(new Ray(new Vector3(x,y,-10),Vector3.Forward()))
                expect(hit?.pickedMesh?.name).toBe(titles[i])
                expect(hit?.pickedPoint?.z).toBeCloseTo(z-.13)
                expect(hit?.getNormal(true)?.z).toBeCloseTo(-1)
            })
        }
    } finally {
        engine.dispose()
    }
})
