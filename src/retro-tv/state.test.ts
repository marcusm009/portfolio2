import { expect,it } from 'vitest'
import { Vector3,Matrix } from '@babylonjs/core/Maths/math.vector'
import { channels, tune, framing,screen,fov } from './state'

it('maps the four presets and wraps in either direction',()=>{
  expect(['1','2','3','4'].map(key=>channels[tune(2,key)][0])).toEqual(['About','Projects','Résumé','Contact'])
  expect(tune(3,'ArrowRight')).toBe(0)
  expect(tune(0,'ArrowLeft')).toBe(3)
  expect(tune(2,'5')).toBe(2)
})

for(const aspect of [1440/900,390/844]) {
  it('fits the complete CRT in reading view at aspect '+aspect,()=>{
    const shot=framing(aspect,true)
    expect(shot).toMatchObject({x:screen.x,y:screen.y,z:screen.z})
    const height=2*shot.radius*Math.tan(fov/2)
    expect(Math.max(screen.height/height,screen.width/(height*aspect))).toBeCloseTo(.9)
  })
  it('keeps antenna, cabinet and delivery props visible at aspect '+aspect,()=>{
    for(const yaw of [-.53,.18,.53]) for(const tilt of [.055,.205,.44]) {
      const {x,y,z,radius}=framing(aspect,false,yaw,tilt)
      const target=new Vector3(x,y,z)
      const eye=target.add(new Vector3(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),-Math.cos(yaw)*Math.cos(tilt)).scale(radius))
      expect(eye.y).toBeGreaterThan(0)
      const view=Matrix.LookAtLH(eye,target,Vector3.Up()).multiply(Matrix.PerspectiveFovLH(fov,aspect,.08,100))
      for(const p of [[-1.85,6.22,.12],[1.48,6.22,.12],[-2.8,4.2,-1.1],[2.8,.5,-1.1],[-3.2,0,-2.67],[4.5,0,-2.65]]) {
        const projected=Vector3.TransformCoordinates(Vector3.FromArray(p),view)
        expect(Math.max(Math.abs(projected.x),Math.abs(projected.y))).toBeLessThan(.901)
      }
    }
  })
}
