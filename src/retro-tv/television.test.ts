import { vcr,seated } from './vcr'
import { completeReel,cassette,bays } from './tapes'
import { expect,it,vi } from 'vitest'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { Ray } from '@babylonjs/core/Culling/ray'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { workshop } from './workshop'
import { television } from './television'
import { dispatch } from './dispatch'
import { arrange,bounds,deck,overview,home,portrait,screen,sleeve } from './state'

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
    const player=vcr(shop,room.base)
    const copies=completeReel(shop,room.pad,player,seated)
    expect(copies[0].parent).toBe(player)
    const shell=copies[1].parent as typeof player
    const outer=shell.getHierarchyBoundingVectors()
    const extent=outer.max.subtract(outer.min)
    expect(extent.x).toBeCloseTo(sleeve.width,5)
    expect(extent.y).toBeCloseTo(sleeve.height,5)
    expect(extent.z).toBeCloseTo(sleeve.depth,5)
    for(const copy of copies) {
      const {min,max}=copy.getHierarchyBoundingVectors()
      const size=max.subtract(min)
      expect(size.x).toBeCloseTo(cassette.width,4)
      expect(size.y).toBeCloseTo(cassette.height,4)
      expect(size.z).toBeCloseTo(cassette.depth,4)
    }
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
        if(yaw===home.yaw && elevation===home.tilt) {
          for(const [i,copy] of copies.entries()) {
            if(!i) continue
            const paper=copy.getChildMeshes().find(m=>m.metadata?.tape)!
            for(const x of [-.97,0,.97]) {
              const point=Vector3.TransformCoordinates(new Vector3(x,0,0),paper.getWorldMatrix())
              expect(pick(point)?.metadata?.tape).toBe(bays[i].reel.number)
            }
          }
          const strip=player.getChildMeshes().find(m=>m.name==='01 · ABOUT')!
          for(const x of [-.8,0,.8]) for(const y of [-.12,.12])
            expect(pick(Vector3.TransformCoordinates(new Vector3(x,y,0),strip.getWorldMatrix()))===strip).toBe(true)
          for(const key of ['V H S','REW','PLAY','FWD','STOP','PAUSE','EJECT / SEND']) {
            const label=player.getChildMeshes().find(m=>m.name===key)!
            expect(pick(label.getAbsolutePosition())?.name).toBe(key)
          }
          const [rear,shelf]=shell.getChildMeshes().filter(m=>m.name==='01 · ABOUT')
          expect(rear.position.z).toBeGreaterThan(.59)
          const origin=Vector3.TransformCoordinates(new Vector3(0,bays[0].bay.y,-1),shell.getWorldMatrix())
          const axis=rear.getAbsolutePosition().subtract(origin).normalize()
          expect(scene.pickWithRay(new Ray(origin,axis))?.pickedMesh===rear).toBe(true)
          expect(pick(shelf.getAbsolutePosition())===shelf).toBe(true)
        }
      }
    }
  } finally {
    engine.dispose()
  }
})
