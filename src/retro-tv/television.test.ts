import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { delivery } from './delivery'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Matrix } from '@babylonjs/core/Maths/math.vector'
import { caseShot,controlTargets,fov } from './state'
import { Transport,connectTransport } from './transport'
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
import { arrange,bounds,deck,overview,home,portrait,focusShot,screen,sleeve } from './state'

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
    const machine=vcr(shop,room.base)
    const player=machine.root
    const set=completeReel(shop,room.pad,player,seated)
    const {copies,shell}=set
    expect(shop.walnut).toBeInstanceOf(PBRMaterial)
    expect(shop.walnut.metallicTexture).toBeTruthy()
    expect(shop.steel.albedoTexture).toBe(shop.brass.albedoTexture)
    expect(shop.casters.some(mesh=>mesh.material===shop.walnut)).toBe(true)
    expect(shop.casters.includes(tv.face)).toBe(false)
    expect(shop.casters.filter(mesh=>mesh.material?.name==='molded graphite')).toHaveLength(4)
    expect(new Set(shop.casters).size).toBe(shop.casters.length)
    expect(copies[0].parent).toBe(player)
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
    expect(hit(2.04,3.41)?.metadata).toBe('channel')
    expect(hit(2.03,2)?.metadata).toBe('ArrowLeft')
    expect(hit(2.33,2)?.metadata).toBe('ArrowRight')

    for(const aspect of [1440/900,390/844,390/664,320/568]) {
      const narrow=portrait(aspect)
      arrange(room.base,room.pad,narrow)
      for(const mesh of scene.meshes) mesh.computeWorldMatrix(true)
      const frame=bounds(tv.root,tv.face,room.base,room.pad,narrow)
      const close=focusShot(frame.glass,aspect)
      const eyeClose=close.target.subtract(new Vector3(0,0,close.radius))
      const key=tv.root.getChildMeshes().find(m=>m.name==='RETURN')!
      const ray=key.getAbsolutePosition().subtract(eyeClose)
      expect(Math.abs(ray.y)+.062).toBeLessThan(ray.z*Math.tan(close.fov/2))
      expect(scene.pickWithRay(new Ray(eyeClose,ray.normalize()))?.pickedMesh?.metadata).toBe('Escape')
      for(const yaw of [-.53,home.yaw,.53]) for(const elevation of [.055,home.tilt,.44]) {
        const {target,radius,yaw:heading,tilt}=overview(frame.wide,aspect,yaw,elevation)
        const eye=target.add(new Vector3(Math.sin(heading)*Math.cos(tilt),Math.sin(tilt),-Math.cos(heading)*Math.cos(tilt)).scale(radius))
        const pick=(point:Vector3)=>scene.pickWithRay(new Ray(eye,point.subtract(eye).normalize()))?.pickedMesh
        expect(pick(tv.face.getAbsolutePosition())).toBe(tv.face)
        expect(pick(tv.knob.getAbsolutePosition())?.metadata).toBe('channel')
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

    for(const [width,height] of [[390,664],[320,568]]) {
      const shot=caseShot(shell,width,height)
      const eye=shot.target.add(new Vector3(Math.sin(shot.yaw),0,-Math.cos(shot.yaw)).scale(shot.radius))
      const lens=Matrix.PerspectiveFovLH(fov,width/height,.08,100)
      function project(from:Vector3,target:Vector3) {
        const view=Matrix.LookAtLH(from,target,Vector3.Up()).multiply(lens)
        return (point:Vector3)=>{
          const p=Vector3.TransformCoordinates(point,view)
          return {x:(1+p.x)*width/2,y:(1-p.y)*height/2}
        }
      }
      const near=project(eye,shot.target)
      const rows=bays.map(({bay})=>Vector3.TransformCoordinates(bay.add(new Vector3(0,0,-cassette.depth/2)),shell.getWorldMatrix()))
      for(let i=1;i<4;i++) {
        expect(near(rows[i]).y-near(rows[i-1]).y).toBeGreaterThanOrEqual(44)
        expect(scene.pickWithRay(new Ray(eye,rows[i].subtract(eye).normalize()))?.pickedMesh?.metadata?.tape).toBe(bays[i].reel.number)
      }
      const frame=bounds(tv.root,tv.face,room.base,room.pad,true)
      const {target,yaw,tilt,radius}=overview(frame.wide,width/height,home.yaw,home.tilt)
      const wide=project(target.add(new Vector3(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),-Math.cos(yaw)*Math.cos(tilt)).scale(radius)),target)
      const points=[tv.knob,tv.volume,...tv.buttons,machine.send,tv.back].map(m=>wide(m.getAbsolutePosition()))
      const targets=controlTargets(width,points[0],points[1],points[2],points[3],points[4],points[5])
      targets.forEach(({x,y},i)=>{
        expect(Math.min(x,width-x,y,height-y)).toBeGreaterThanOrEqual(22)
        expect(Math.max(Math.abs(points[i].x-x),Math.abs(points[i].y-y))).toBeLessThan(22)
        for(const other of targets.slice(i+1))
          expect(Math.max(Math.abs(other.x-x),Math.abs(other.y-y))).toBeGreaterThanOrEqual(43.999)
      })
    }

    const broadcast=vi.spyOn(tv,'broadcast')
    const originals=[...copies]
    for(const narrow of [true,false]) {
      arrange(room.base,room.pad,narrow)
      const inverse=shell.computeWorldMatrix(true).clone().invert()
      const deckInverse=player.computeWorldMatrix(true).clone().invert()
      const t=new Transport()
      const sync=connectTransport(t,machine,set,tv)
      sync()
      for(const key of ['3','4','2','1']) {
        t.request(key)
        for(let ms=0;ms<1200;ms+=5) {
          t.advance(5)
          sync()
          if(ms===0) expect(broadcast).toHaveBeenLastCalledWith('static')
          if(ms===600) expect(broadcast).toHaveBeenLastCalledWith('blank')
          const moving=copies[t.carriage]
          const world=moving.computeWorldMatrix(true)
          const inCase=world.multiply(inverse)
          const inDeck=world.multiply(deckInverse)
          for(const x of [-1,1]) for(const z of [-1,1]) {
            const corner=new Vector3(x*cassette.width/2,0,z*cassette.depth/2)
            const c=Vector3.TransformCoordinates(corner,inCase)
            if(Math.abs(c.x)<=sleeve.width/2 && c.z>=-sleeve.depth/2 && c.z<=sleeve.depth/2) {
              expect(Math.abs(c.x)).toBeLessThan(cassette.width/2+.001)
              expect(c.y).toBeCloseTo(bays[t.carriage].bay.y,5)
            }
            const d=Vector3.TransformCoordinates(corner,inDeck)
            if(d.z>=-deck.depth/2 && Math.abs(d.x)<deck.width/2) {
              expect(Math.abs(d.x-seated.x)).toBeLessThan(cassette.width/2+.001)
              expect(d.y).toBeCloseTo(seated.y,5)
            }
          }
          expect(copies.every((copy,i)=>copy===originals[i] && (i===t.carriage || copy.parent===shell))).toBe(true)
        }
        expect(broadcast).toHaveBeenLastCalledWith(Number(key)-1)
        expect(tv.knob.rotation.z).toBeCloseTo(-(Number(key)-.5)*Math.PI/2)
        if(key==='3') {
          const idle=tv.volume.rotation.z
          for(const angle of [.8,-1.5,-3.9]) {
            sync(angle)
            expect(tv.knob.rotation.z).toBe(angle)
            expect(tv.volume.rotation.z).toBe(idle)
          }
          sync()
          expect(tv.knob.rotation.z).toBeCloseTo(-5*Math.PI/4)
        }
        const titles=player.getChildMeshes().filter(m=>m.parent===player && m.name.includes(' · ') && m.isEnabled())
        expect(titles.map(m=>m.name)).toEqual(['0'+key+' · '+bays[Number(key)-1].reel.title])
        expect(machine.flap.rotation.x).toBeCloseTo(0)
        expect(copies.filter(c=>c.parent===player).length).toBe(1)
        expect(copies[Number(key)-1].parent===player).toBe(true)
        expect(copies[Number(key)-1].position.equals(seated)).toBe(true)
      }
    }
    const t=new Transport()
    const sync=connectTransport(t,machine,set,tv)
    t.request('2')
    t.advance(880)
    sync()
    const old=copies[1].computeWorldMatrix(true).getTranslation()
    arrange(room.base,room.pad,true)
    sync()
    expect(copies[1].computeWorldMatrix(true).getTranslation().equals(old)).toBe(false)
    expect(t).toMatchObject({active:0,pending:1,carriage:1,distance:320})
    t.advance(320)
    sync()
    expect(copies[1].parent===player).toBe(true)
    broadcast.mockClear()
    t.request('4',true)
    sync()
    expect(broadcast).toHaveBeenCalledTimes(1)
    expect(copies.map(copy=>copy.parent===player)).toEqual([false,false,false,true])
    expect(machine.flap.rotation.x).toBeCloseTo(0)
    expect(tv.knob.rotation.z).toBeCloseTo(-7*Math.PI/4)
    expect(broadcast).toHaveBeenLastCalledWith(3)
    const camera=new FreeCamera('packing',new Vector3(0,3,-12),scene)
    const sound=vi.fn()
    const pack=delivery(shop,camera,tv,machine,set,sound)
    for(const index of [0,1,2,3]) {
      t.request(String(index+1),true)
      sync()
      pack.start(index)
      expect(pack.advance(220)).toBe(false)
      expect(scene.getMeshByName('shutdown')!.scaling.y).toBeLessThan(.02)
      expect(pack.advance(800)).toBe(false)
      expect(copies.every(copy=>copy.parent===shell)).toBe(true)
      expect(pack.advance(1520)).toBe(true)
      const {min,max}=shell.getHierarchyBoundingVectors()
      expect(max.y-min.y).toBeCloseTo(sleeve.width,4)
      expect(min.y).toBeCloseTo(6,4)
      expect(sound.mock.calls.map(([cue])=>cue)).toEqual(['powerDown','motor','latch'])
      sound.mockClear()
      pack.restore()
      expect(copies.filter(copy=>copy.parent===player)).toEqual([copies[index]])
      expect(copies[index].position.equals(seated)).toBe(true)
      expect(shell.parent).toBe(room.pad)
    }
  } finally {
    engine.dispose()
  }
})
