import { expect,it,vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { Ray } from '@babylonjs/core/Culling/ray'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { workshop } from './workshop'
import { television } from './television'
import { dispatch } from './dispatch'
import { arrange,bounds,deck,overview,home,portrait,screen } from './state'

it('exposes the translated screen and both tuning directions through the cabinet',()=>{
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
    const tv=television(shop)
    const room=dispatch(shop)
    tv.root.parent=room.base
    tv.root.position.y=deck.height
    arrange(room.base,room.pad,false)
    for(const mesh of scene.meshes) mesh.computeWorldMatrix(true)
    function hit(x:number,y:number) {
      return scene.pickWithRay(new Ray(new Vector3(x-1,y+deck.height,-10),Vector3.Forward()))?.pickedMesh
    }
    const face=hit(screen.x,screen.y)
    expect(face?.name).toBe('CRT.Screen')
    expect(face?.parent).toBe(tv.root)
    expect(tv.lens.getAbsolutePosition().x).toBeCloseTo(.73)
    expect(tv.lens.getAbsolutePosition().y).toBeCloseTo(2+deck.height)
    expect(face?.rotation.length()).toBe(0)
    expect(hit(2.04,3.41)?.metadata).toBe('ArrowRight')
    expect(hit(2.03,2)?.metadata).toBe('ArrowLeft')
    expect(hit(2.33,2)?.metadata).toBe('ArrowRight')

    for(const aspect of [1440/900,390/844,320/568]) {
      const narrow=portrait(aspect)
      arrange(room.base,room.pad,narrow)
      for(const mesh of scene.meshes) mesh.computeWorldMatrix(true)
      const frame=bounds(tv.root,tv.face,room.base,room.pad,narrow)
      for(const yaw of [-.53,home.yaw,.53]) for(const elevation of [.055,home.tilt,.44]) {
        const {target,radius,yaw:heading,tilt}=overview(frame.wide,aspect,yaw,elevation)
        const eye=target.add(new Vector3(Math.sin(heading)*Math.cos(tilt),Math.sin(tilt),-Math.cos(heading)*Math.cos(tilt)).scale(radius))
        const pick=(point:Vector3)=>scene.pickWithRay(new Ray(eye,point.subtract(eye).normalize()))?.pickedMesh
        expect(pick(tv.face.getAbsolutePosition())).toBe(tv.face)
        expect(pick(tv.knob.getAbsolutePosition())?.metadata).toBe('ArrowRight')
        expect(pick(room.pad.position)?.parent).toBe(room.pad)
      }
    }
  } finally {
    engine.dispose()
  }
})
