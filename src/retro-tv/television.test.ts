import { expect,it,vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { Ray } from '@babylonjs/core/Culling/ray'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { workshop } from './workshop'
import { television } from './television'
import { dispatch } from './dispatch'
import { screen } from './state'

it('exposes the untransformed screen and both tuning directions through the cabinet',()=>{
  const engine=new NullEngine()
  try {
    // Only stub the drawing surface. Babylon builds and intersects the real meshes.
    vi.spyOn(engine,'createCanvas').mockImplementation((width,height)=>{
      const context={
        canvas:{width,height},fillRect:vi.fn(),fillText:vi.fn(),putImageData:vi.fn(),
        createImageData:()=>({data:new Uint8ClampedArray(width*height*4)}),
        createLinearGradient:()=>({addColorStop:vi.fn()}),
        createRadialGradient:()=>({addColorStop:vi.fn()}),
      }
      return {width,height,getContext:()=>context} as unknown as ReturnType<typeof engine.createCanvas>
    })
    const scene=new Scene(engine)
    const shop=workshop(scene)
    television(shop)
    dispatch(shop)
    for(const mesh of scene.meshes) mesh.computeWorldMatrix(true)
    function hit(x:number,y:number) {
      return scene.pickWithRay(new Ray(new Vector3(x,y,-10),Vector3.Forward()))?.pickedMesh
    }
    const face=hit(screen.x,screen.y)
    expect(face?.name).toBe('CRT.Screen')
    expect(face?.parent).toBeNull()
    expect(face?.rotation.length()).toBe(0)
    expect(hit(2.04,3.41)?.metadata).toBe('ArrowRight')
    expect(hit(2.03,2)?.metadata).toBe('ArrowLeft')
    expect(hit(2.33,2)?.metadata).toBe('ArrowRight')
  } finally {
    engine.dispose()
  }
})
