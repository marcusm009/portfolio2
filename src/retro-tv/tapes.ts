import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { inch,sleeve,feltTop,reels,type Reel } from './state'
import { color,type Workshop } from './workshop'

export const cassette={width:7.4*inch,height:inch,depth:4*inch}
export const loaded=reels[0]
const front=-sleeve.depth/2
const pitch=cassette.height+.006
export const bays=reels.map((reel,i)=>{
  const y=.015+cassette.height/2+(3-i)*pitch
  return {
    reel,
    bay:new Vector3(0,y,front+.018+cassette.depth/2),
    extracted:new Vector3(0,y,front-.035-cassette.depth/2),
  }
})

const cream='#fff1cf',ink='#161922'
const setName='M. MILLS · COMPLETE REEL'

function spine(w:Workshop,reel:Reel,empty=false) {
  const name=reel.number+' · '+reel.title
  const m=w.finish(name,'#ffffff',.02)
  const {texture,ctx}=w.print(name,1024,128)
  ctx.fillStyle=empty?ink:cream
  ctx.fillRect(0,0,1024,128)
  ctx.fillStyle=reel.stripe
  ctx.fillRect(166,0,42,128)
  ctx.fillRect(987,0,37,128)
  ctx.fillStyle=empty?cream:ink
  ctx.textAlign='center'
  ctx.font='900 110px Arial, sans-serif'
  ctx.fillText(reel.number,84,104,146)
  ctx.fillText(reel.title,596,105,744)
  texture.update()
  m.diffuseTexture=texture
  m.emissiveColor=color(empty?'#969696':'#505050')
  return m
}

export function completeReel(w:Workshop,pad:TransformNode,deckRoot:TransformNode,seated:Vector3) {
  const shell=w.group(setName)
  shell.root.parent=pad
  shell.root.position.y=feltTop
  const {width,height,depth}=sleeve
  const board=w.surface('indigo bookcloth','#20323c','paper')
  const resin=w.finish('molded graphite','#25262a',.06)
  const acrylic=w.finish('reel glass','#10171c',.46)
  const ivory=w.finish('reel nylon',cream)
  const opening=cassette.width+.036
  const end=(width-opening)/2
  const header=height-(.014+4*pitch)
  shell.box(board,[0,.007,.006],[width,.014,depth-.012])
  shell.box(w.brass,[0,.007,front+.006],[width,.014,.012])
  shell.box(board,[0,height-header/2-.001,.002],[width,header-.002,depth-.004])
  shell.box(board,[0,(height-header+.014)/2,-front-.018],[opening,height-header-.014,.036])
  for(const side of [-1,1]) {
    const x=side*(width-end)/2
    shell.box(board,[x,(height-header+.014)/2,.004],[end,height-header-.014,depth-.008])
    shell.box(w.brass,[x,(height-header+.014)/2,front+.004],[.027,height-header-.014,.008])
    for(const {bay} of bays.slice(1,-1))
      shell.box(resin,[side*(opening/2-.042),bay.y-cassette.height/2-.0015,0],[.084,.003,depth-.08])
  }
  shell.label(setName,[0,height,0],2.31,.22,cream,ink).rotation.x=Math.PI/2
  shell.label(setName,[0,height-header/2,front],1.34,header,ink,cream)
  for(const side of [-1,1])
    shell.box(w.brass,[0,height-.001,side*.46],[2.31,.002,.012])

  function tape(reel:Reel) {
    const t=w.group(reel.title)
    const {width:x,height:y,depth:z}=cassette
    t.rounded(resin,[0,-.005,-.055],[x,y-.01,z-.13],.027)
    t.rounded(w.black,[0,0,z/2-.06],[x-.012,y,.12],.02)
    for(const side of [-1,1]) {
      const cx=side*.54
      t.box(acrylic,[cx,.142,0],[.7,.004,.57])
      t.rod(w.black,[cx,.144,0],[cx,.146,0],.53)
      t.rod(ivory,[cx,.146,0],[cx,.149,0],.31)
      t.rod(resin,[cx,.149,0],[cx,.15,0],.14)
      for(const dz of [-.51,.41])
        t.rod(w.steel,[side,.14,dz],[side,.147,dz],.047)
      for(let i=0;i<9;i++)
        t.box(w.black,[side*1.04,.144,-.34+i*.08],[.115,.008,.021])
    }
    t.box(resin,[0,0,-z/2+.006],[x-.04,.275,.01])
    const paper=t.plane(spine(w,reel),[0,0,-z/2],x-.046,.274)
    paper.metadata={tape:reel.number}
    return t.root
  }

  const copies=bays.map(({reel,bay})=>{
    const occupied=reel!==loaded
    const copy=tape(reel)
    copy.parent=occupied?shell.root:deckRoot
    copy.position.copyFrom(occupied?bay:seated)
    const floor=bay.y-cassette.height/2
    const mark=spine(w,reel,true)
    shell.plane(mark,[0,bay.y,-front-.037],1.74,.22)
    // A recessed index remains visible from above when the roof masks the backstop.
    if(reel!==reels[3])
      shell.box(w.black,[0,floor-.0025,0],[opening-.17,.003,depth-.02])
    shell.plane(mark,[0,floor-.0005,front+.29],1.44,.37).rotation.x=Math.PI/2
    return copy
  })
  return {copies,shell:shell.root}
}
