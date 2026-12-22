import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import type { Cue } from '../sound'
import { levels } from '../levels'
import { clamp,feltTop,screen,sleeve } from './state'
import { positionTransport,Transport,travel } from './transport'
import type { completeReel } from './tapes'
import type { vcr } from './vcr'
import type { television } from './television'
import type { Workshop } from './workshop'

const unit=sleeve.height
export const backdrop='#132126'
export const spawnView={alpha:Math.PI+.42,beta:.76,fov:.88,radius:levels[0].radius*1.12}

function ease(value:number) {
  const t=clamp(value,0,1)
  return t*t*(3-2*t)
}

export function delivery(w:Workshop,camera:FreeCamera,tv:ReturnType<typeof television>,
  player:ReturnType<typeof vcr>,set:ReturnType<typeof completeReel>,play:(cue:Cue)=>void) {
  const pad=set.shell.parent as TransformNode
  const carriage=new Transport()
  const pivot=w.group('lifting cradle').root
  const white=w.finish('shutdown','#ffffff')
  white.disableLighting=true
  white.emissiveColor.setAll(1)
  const flash=w.plane(white,[screen.x,screen.y,screen.z-.002],screen.width*.95,screen.height*.94)
  flash.parent=tv.root
  flash.setEnabled(false)
  const panels=w.group('sorting catwalk')
  // As the tiles rise, the shaft below them fills the frame with the
  // same color as the board scene, concealing the camera handoff.
  const dark=w.finish('shaft shadow',backdrop)
  dark.disableLighting=true
  dark.emissiveColor.copyFrom(dark.diffuseColor)
  const shade=panels.box(dark,[0,-.45,0],[120,.02,120])
  shade.isPickable=false
  const oak=w.surface('sorting panels','#a65d40','grain')
  const tiles=levels[0].cells.map(({x,z,tile})=>{
    const panel=panels.box(oak,[0,0,0],[1,.14,1])
    const rim=tile==='G'?panels.box(w.red,[0,0,0],[1,.12,1]):undefined
    return {panel,rim,x,z}
  })
  panels.root.setEnabled(false)
  const eye=Vector3.Zero(),look=Vector3.Zero()
  let lens=0,elapsed=0
  function start(index:number) {
    elapsed=0
    carriage.request(String(index+1),true)
    eye.copyFrom(camera.position)
    look.copyFrom(camera.getTarget())
    lens=camera.fov
    tv.broadcast('blank')
    play('powerDown')
  }
  function restore() {
    set.shell.parent=pad
    set.shell.position.set(0,feltTop,0)
    set.latch(0)
    carriage.snap()
    positionTransport(carriage,player,set)
    player.press(0)
    panels.root.setEnabled(false)
    flash.setEnabled(false)
    camera.position.copyFrom(eye)
    camera.setTarget(look)
    camera.fov=lens
  }
  function advance(ms:number) {
    const previous=elapsed
    elapsed+=ms
    const stage=(at:number,duration:number)=>ease((elapsed-at)/duration)
    if(previous<360 && elapsed>=360) play('motor')
    if(previous<1130 && elapsed>=1130) play('latch')
    player.press(Math.sin(Math.PI*stage(0,250)))
    tv.phosphor.level=1-stage(0,260)
    flash.setEnabled(elapsed<360)
    flash.scaling.y=1-.989*stage(0,210)
    flash.scaling.x=1-stage(255,105)
    flash.visibility=.2+.8*stage(0,170)
    carriage.distance=travel*clamp((elapsed-360)/660,0,1)
    positionTransport(carriage,player,set)
    player.flap.rotation.x*=1-stage(1020,130)
    set.latch(stage(1020,145))

    const aspect=camera.getEngine().getAspectRatio(camera)
    const origin=pad.getAbsolutePosition().add(new Vector3(0,feltTop+unit/2,0))
    const approach=stage(150,600),pull=stage(1190,1170)
    const center=Vector3.Lerp(new Vector3(0,1,-1.9),origin,stage(740,450))
    const zoom=stage(740,450)
    const distance=Math.max(4,5.8/aspect)*(1-zoom)+Math.max(2.5,3.9/aspect)*zoom
    const close=center.add(new Vector3(0,.31,-1).scale(distance))
    const target=Vector3.Lerp(look,center,approach)
    const from=Vector3.Lerp(eye,close,approach)
    const fov=aspect<1?2*Math.atan(Math.tan(spawnView.fov/2)/aspect):spawnView.fov
    const {alpha,beta,radius}=spawnView
    // Board +X points into the workshop, board -Z toward its right edge.
    const end=new Vector3(0,6+.4*unit,-2.7)
    const offset=new Vector3(-Math.sin(alpha)*Math.sin(beta),Math.cos(beta),Math.cos(alpha)*Math.sin(beta))
    camera.position.copyFrom(Vector3.Lerp(from,end.add(offset.scale(radius*unit)),pull))
    const aim=Vector3.Lerp(target,end,pull)
    camera.fov=lens+(.86-lens)*approach+(fov-.86)*pull
    if(elapsed>=1190) {
      set.shell.parent=pivot
      set.shell.position.set(0,-unit/2,0)
      const lift=stage(1190,1000),stand=stage(1530,710)
      const rise=stage(1340,940)
      panels.root.setEnabled(true)
      shade.visibility=stage(1660,660)
      panels.root.position.set(0,6*rise,-2.7)
      const pitch=.68+(unit-.68)*rise
      const width=.675+(.96*unit-.675)*ease((rise-.28)/.72)
      for(const {panel,rim,x,z} of tiles) {
        panel.position.set((-z-1)*pitch,-.07*unit,(x-1)*pitch)
        panel.scaling.set(width,unit,width)
        if(rim) {
          rim.position.copyFrom(panel.position)
          rim.scaling.set(1.04*pitch,unit,1.04*pitch)
        }
      }
      pivot.position.copyFrom(Vector3.Lerp(origin,new Vector3(-unit,6+unit,-2.7-unit),lift))
      pivot.position.y+=1.6*stage(1190,550)*(1-stage(2170,370))
      // Track the lifted package until the whole catwalk is in frame.
      Vector3.LerpToRef(aim,pivot.position,stage(1190,250)*(1-stage(1720,640)),aim)
      pivot.rotation.y=pad.rotation.y*(1-stand)
      pivot.rotation.z=stand*Math.PI/2
    }
    camera.setTarget(aim)
    return elapsed>=2540
  }
  return {start,advance,restore}
}
