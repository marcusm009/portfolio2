import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { deck,deckFloor,reels } from './state'
import { cassette } from './tapes'
import { color,type Workshop } from './workshop'

const front=-deck.depth/2
const slotX=-1.12
export const slot={width:cassette.width+.14,bottom:.45,top:.89,flap:.38}
export const deckMouth=new Vector3(slotX,slot.bottom+cassette.height/2,front-cassette.depth/2-.04)
export const seated=new Vector3(slotX,deckMouth.y,front+slot.flap+.1+cassette.depth/2)

export function vcr(w:Workshop,base:TransformNode) {
  const {root,box,rounded,rod,label}=w.group('VHS deck')
  root.parent=base
  root.position.y=deckFloor
  const {width,height,depth}=deck
  const metal=w.surface('brushed champagne','#b8a48d','brush')
  const charcoal=w.surface('charcoal aluminum','#343338','brush',.73)
  const smoke=w.finish('smoked acrylic','#10181b',.55)
  const amber=w.finish('play lamp','#ffa02a')
  const cream='#ffedcc',ink='#231f1d'
  for(const side of [-1,1]) {
    for(const z of [-1.17,1.17]) {
      w.cast(rod(w.black,[side*2.15,0,z],[side*2.15,.1,z],.44,.49))
      rod(w.black,[side*2.15,0,z],[side*2.15,.002,z],.53)
    }
    box(w.walnut,[side*(width/2-.05),(height+.1)/2,0],[.1,height-.1,depth])
    box(w.black,[slotX+side*(slot.width/2-.018),.63,front+1.005],[.036,.36,1.91])
  }
  // Open transport tunnel between the lower chassis and lid.
  w.cast(box(charcoal,[0,.275,0],[width-.2,.35,depth]))
  box(metal,[0,(height+slot.top)/2,0],[width-.2,height-slot.top,depth])
  box(w.black,[0,.67,.98],[width-.2,.44,1.04])
  const left=slotX-slot.width/2,right=slotX+slot.width/2
  for(const [a,b] of [[-width/2+.1,left],[right,width/2-.1]])
    box(metal,[(a+b)/2,.67,-.52],[b-a,.44,1.96])
  // A fixed inner lip hides the door seams while clearing the tape path.
  for(const side of [-1,1])
    box(w.black,[slotX+side*(slot.width/2-.03),.67,front+.02],[.06,.44,.02])
  box(w.black,[slotX,.868,front+.02],[slot.width-.12,.044,.02])
  const flap=w.group('spring door')
  flap.root.parent=root
  flap.root.position.set(slotX,slot.top-.023,front+.064)
  flap.rounded(charcoal,[0,-slot.flap/2,0],[slot.width-.09,slot.flap,.038],.016)
  flap.box(w.steel,[0,-.32,-.02],[2.08,.012,.004])
  flap.label('V H S',[0,-.17,-.021],.55,.15,ink,cream)
  rounded(smoke,[1.23,.745,front-.016],[2.15,.36,.032],.035)
  const strips=reels.map(({number,title},i)=>{
    const strip=label(number+' · '+title,[1.23,.745,front-.034],1.68,.296,'#10181b','#ffbe62')
    const glass=strip.material as StandardMaterial
    glass.disableLighting=true
    glass.emissiveTexture=glass.diffuseTexture
    glass.diffuseTexture=null
    glass.diffuseColor.setAll(0)
    strip.setEnabled(i===0)
    return strip
  })
  function indicate(index:number) {
    strips.forEach((strip,i)=>strip.setEnabled(i===index))
    const light=color(reels[index].stripe)
    amber.emissiveColor=light
    amber.diffuseColor=light
  }
  indicate(0)
  box(amber,[.31,.745,front-.035],[.045,.21,.005])

  for(const [i,key] of ['REW','PLAY','FWD','STOP','PAUSE'].entries()) {
    const x=-2+i*.45
    rounded(w.black,[x,.28,front-.021],[.437,.225,.046],.017)
    rounded(w.steel,[x,.28,front-.049],[.4,.188,.04],.013)
    label(key,[x,.28,front-.07],.36,.115,'#dedbd0',ink)
    if(key==='PLAY') box(amber,[x,.404,front-.004],[.25,.023,.009])
  }
  for(let i=0;i<9;i++) box(w.black,[.32+i*.064,.28,front-.002],[.023,.158,.005])
  rounded(w.black,[1.69,.28,front-.019],[1.32,.288,.04],.036)
  const send=rounded(w.red,[1.69,.28,front-.052],[1.12,.215,.04],.024)
  const legend=label('EJECT / SEND',[1.69,.28,front-.074],1.05,.153,'#b62f1d',cream)
  const resume=label('RESUME',[1.69,.28,front-.074],1.05,.153,'#a02112',cream)
  resume.setEnabled(false)
  send.metadata=legend.metadata=resume.metadata='send'
  const led=w.finish('delivery lamp','#ff5319')
  rounded(led,[2.382,.28,front-.031],[.118,.195,.066],.016)
  function ready(paused:boolean) {
    legend.setEnabled(!paused)
    resume.setEnabled(paused)
    led.emissiveColor=color(paused?'#50ffbf':'#ff5319')
    led.diffuseColor=led.emissiveColor
  }
  ready(false)
  for(const side of [-1,1])
    rounded(w.steel,[1.69+side*.61,.28,front-.055],[.075,.283,.11],.022)
  function press(depth:number) {
    send.position.z=front-.052+.016*depth
    resume.position.z=legend.position.z=send.position.z-.022
  }
  return {root,send,ready,flap:flap.root,indicate,press}
}
