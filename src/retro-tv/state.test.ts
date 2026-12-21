import { expect,it } from 'vitest'
import { Vector3,Matrix } from '@babylonjs/core/Maths/math.vector'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { quality,arrange,bounds,deck,deckFloor,feltTop,home,overview,portrait,sleeve,benchFront,reels, tune, focusShot,screen,fov } from './state'

it('maps the four presets and wraps in either direction',()=>{
  expect(['1','2','3','4'].map(key=>reels[tune(2,key)].title)).toEqual(['ABOUT','PROJECTS','RÉSUMÉ','CONTACT'])
  expect(tune(3,'ArrowRight')).toBe(0)
  expect(tune(0,'ArrowLeft')).toBe(3)
  expect(tune(2,'5')).toBe(2)
})

for(const aspect of [1440/900,390/844,390/664,375/600,320/568]) {
  it('fits transformed station corners and glass at aspect '+aspect,()=>{
    const engine=new NullEngine()
    try {
      const scene=new Scene(engine)
      const base=new TransformNode('base',scene),pad=new TransformNode('pad',scene)
      const tv=new TransformNode('tv',scene),face=new TransformNode('glass',scene)
      tv.parent=base
      tv.position.y=deck.height
      face.parent=tv
      face.position.set(screen.x,screen.y,screen.z)
      const narrow=portrait(aspect)
      arrange(base,pad,narrow)
      const frame=bounds(tv,face,base,pad,narrow)
      const shot=focusShot(frame.glass,aspect)
      const height=2*shot.radius*Math.tan(shot.fov/2)
      if(narrow) {
        const eye=shot.target.subtract(new Vector3(0,0,shot.radius))
        const view=Matrix.LookAtLH(eye,shot.target,Vector3.Up()).multiply(Matrix.PerspectiveFovLH(shot.fov,aspect,.08,100))
        expect(height*aspect).toBeGreaterThan(4.4)
        expect(height*aspect).toBeLessThan(4.8)
        // Every corner of the case and pad must clear the right frustum plane.
        for(const x of [-1,1]) for(const z of [-1,1]) {
          const corner=new Vector3(x*(sleeve.width/2+.07),0,z*(sleeve.depth/2+.07))
          const world=Vector3.TransformCoordinates(corner,pad.getWorldMatrix())
          expect(world.x-eye.x).toBeGreaterThan((world.z-eye.z)*aspect*Math.tan(shot.fov/2))
        }
        const center=Vector3.TransformCoordinates(face.getAbsolutePosition(),view)
        expect(center.x).toBeCloseTo(0)
        expect(center.y).toBeCloseTo(0)
        const bezel=[]
        for(const x of [-1,1]) for(const y of [-1,1]) {
          bezel.push(face.getAbsolutePosition().add(new Vector3(x*2.045,y*1.61,-.13)))
        }
        for(const point of [...bezel,...frame.glass]) {
          const p=Vector3.TransformCoordinates(point,view)
          expect(Math.max(Math.abs(p.x),Math.abs(p.y))).toBeLessThan(.94)
        }
      } else {
        const halfWidth=(shot.radius-.28)*Math.tan(shot.fov/2)*aspect
        expect(shot.target.x+halfWidth).toBeGreaterThan(2.56-1)
        expect(shot.target.x-halfWidth).toBeLessThan(screen.x-1-2.045)
        expect(shot.target.y).toBeCloseTo(screen.y+deck.height)
        expect(shot.target.z).toBeCloseTo(screen.z)
        expect(height).toBeGreaterThanOrEqual(3.29)
      }
      const front=pad.position.z-Math.abs(Math.sin(pad.rotation.y))*sleeve.width/2-Math.cos(pad.rotation.y)*sleeve.depth/2
      expect(front-benchFront).toBeGreaterThan(sleeve.depth)
      for(const yaw of [-.53,.18,.53]) for(const elevation of [.055,.205,.44]) {
        const {target,radius,yaw:heading,tilt,fill}=overview(frame.wide,aspect,yaw,elevation)
        const eye=target.add(new Vector3(Math.sin(heading)*Math.cos(tilt),Math.sin(tilt),-Math.cos(heading)*Math.cos(tilt)).scale(radius))
        expect(eye.y).toBeGreaterThan(0)
        expect(eye.z).toBeLessThan(benchFront)
        const view=Matrix.LookAtLH(eye,target,Vector3.Up()).multiply(Matrix.PerspectiveFovLH(fov,aspect,.08,100))
        if(narrow) {
          if(yaw===home.yaw && elevation===home.tilt) {
            // Rays over the case roof must pass below the deck at its front plane.
            for(const x of [-1,1]) for(const z of [-1,1]) {
              const corner=Vector3.TransformCoordinates(new Vector3(x*sleeve.width/2,
                feltTop+sleeve.height,z*sleeve.depth/2),pad.getWorldMatrix())
              const t=(base.position.z-deck.depth/2-eye.z)/(corner.z-eye.z)
              expect(Vector3.Lerp(eye,corner,t).y).toBeLessThan(deckFloor)
            }
          }
          const padView=pad.getWorldMatrix().multiply(view)
          for(const x of [-1,1]) for(const z of [-1,1]) {
            for(const [extra,y] of [[.07,-.007],[.05,feltTop],[0,feltTop],[0,feltTop+sleeve.height]]) {
              const corner=new Vector3(x*(sleeve.width/2+extra),y,z*(sleeve.depth/2+extra))
              const p=Vector3.TransformCoordinates(corner,padView)
              expect(Math.abs(p.x)).toBeLessThan(.96)
              expect(Math.abs(p.y)).toBeLessThan(.9)
            }
          }
        }
        const xs=frame.wide.map(point=>{
          const p=Vector3.TransformCoordinates(point,view)
          expect(Math.max(Math.abs(p.x),Math.abs(p.y))).toBeLessThan(fill+.001)
          return p.x
        })
        if(narrow) expect(Math.max(...xs)-Math.min(...xs)).toBeGreaterThan(1.7)
      }
    } finally {
      engine.dispose()
    }
  })
}

it('caps narrow and touch render costs across orientation changes',()=>{
  expect(quality(390,false,3)).toEqual({scale:1/1.5,shadow:1024})
  expect(quality(844,true,3)).toEqual(quality(390,true,3))
  expect(quality(1440,false,3)).toEqual({scale:.5,shadow:2048})
  expect(quality(1440,false,1).scale).toBe(1)
})
