import { expect,it } from 'vitest'
import { Vector3,Matrix } from '@babylonjs/core/Maths/math.vector'
import { NullEngine } from '@babylonjs/core/Engines/nullEngine'
import { Scene } from '@babylonjs/core/scene'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { arrange,bounds,deck,deckFloor,feltTop,home,overview,portrait,sleeve,benchFront,channels, tune, focusShot,screen,fov } from './state'

it('maps the four presets and wraps in either direction',()=>{
  expect(['1','2','3','4'].map(key=>channels[tune(2,key)][0])).toEqual(['About','Projects','Résumé','Contact'])
  expect(tune(3,'ArrowRight')).toBe(0)
  expect(tune(0,'ArrowLeft')).toBe(3)
  expect(tune(2,'5')).toBe(2)
})

for(const aspect of [1440/900,390/844,320/568]) {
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
      const height=2*shot.radius*Math.tan(fov/2)
      if(narrow) {
        const eye=shot.target.subtract(new Vector3(0,0,shot.radius))
        const view=Matrix.LookAtLH(eye,shot.target,Vector3.Up()).multiply(Matrix.PerspectiveFovLH(fov,aspect,.08,100))
        const z=base.position.z
        for(const point of [...frame.glass,new Vector3(1.38,deck.height+3.41,z-1.6),new Vector3(-3.55,3,z-1.45)]) {
          const p=Vector3.TransformCoordinates(point,view)
          expect(Math.max(Math.abs(p.x),Math.abs(p.y))).toBeLessThan(1)
        }
        expect(Vector3.TransformCoordinates(new Vector3(-1,0,z-1.5),view).y).toBeLessThan(-1)
      } else {
        expect(shot.target.x).toBeCloseTo(screen.x-1)
        expect(shot.target.y).toBeCloseTo(screen.y+deck.height)
        expect(shot.target.z).toBeCloseTo(screen.z)
        expect(Math.max(screen.height/height,screen.width/(height*aspect))).toBeCloseTo(.9)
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
          for(const x of [-3.5,0,3.5]) {
            const apron=Vector3.TransformCoordinates(new Vector3(x,-.89,benchFront),view)
            if(Math.abs(apron.x)<=1) expect(apron.y).toBeLessThan(-1)
          }
        }
        const xs=frame.wide.map(point=>{
          const p=Vector3.TransformCoordinates(point,view)
          expect(Math.max(Math.abs(p.x),Math.abs(p.y))).toBeLessThan(fill+.001)
          return p.x
        })
        if(narrow) expect(Math.max(...xs)-Math.min(...xs)).toBeCloseTo(2*fill)
      }
    } finally {
      engine.dispose()
    }
  })
}
