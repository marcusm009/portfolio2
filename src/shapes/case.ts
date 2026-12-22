import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import type { Workshop } from '../retro-tv/workshop'
import { completeReel, bays } from '../retro-tv/tapes'
import { sleeve, reels } from '../retro-tv/state'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'

// Keep the unscaled collision box and roll pivot separate from the bookcloth.
export function attachCase(w:Workshop,mesh:Mesh,cubes:Mesh[]) {
  const pivot=w.group('sealed reel').root
  pivot.parent=mesh
  pivot.scaling.setAll(1/sleeve.height)
  pivot.rotation.set(0,Math.PI/2,Math.PI/2)
  const set=completeReel(w,pivot,pivot,Vector3.Zero())
  set.shell.position.y=-sleeve.height/2
  set.copies[0].parent=set.shell
  set.copies[0].position.copyFrom(bays[0].bay)
  set.latch(1)
  cubes.forEach((cube,i)=>{
    const half=w.group('sealed half')
    half.root.parent=cube
    for(const sign of [-1,1]) {
      half.box(w.brass,[0,sign*.41,0],[.98,.045,.98])
      half.box(w.black,[0,sign*.487,0],[.86,.012,.86])
    }
    for(const [j,reel] of reels.entries()) {
      const y=.255-j*.17
      half.box(w.finish(reel.title,reel.stripe),[-.49,y,0],[.012,.14,.74])
    }
    half.label(i?'II':'I',[0,0,-.49],.6,.38,'#fff1cf','#161922')
  })
}
