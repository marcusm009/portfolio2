import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { bayPitch as pitch,spineZ,inch,sleeve,feltTop,reels,type Reel } from './state'
import { batch,color,type Workshop } from './workshop'

export const cassette={width:7.4*inch,height:inch,depth:4*inch}
export const loaded=reels[0]
const front=-sleeve.depth/2
export const bays=reels.map((reel,i)=>{
  const y=.015+cassette.height/2+(3-i)*pitch
  return {
    reel,
    bay:new Vector3(0,y,spineZ+cassette.depth/2),
    extracted:new Vector3(0,y,front-.035-cassette.depth/2),
  }
})

const cream='#fff1cf',ink='#161922'
const setName='M. MILLS · COMPLETE REEL'

function spineAtlas(w:Workshop) {
  const {texture,ctx}=w.print('printed index',1024,1024)
  const m=w.finish('paper fibers','#ffffff',0)
  m.diffuseTexture=texture
  m.emissiveColor=color('#999999')
  for(let row=0;row<8;row++) {
    const reel=reels[row%4],empty=row>=4,y=row*128
    ctx.fillStyle=empty?ink:cream
    ctx.fillRect(0,y,1024,128)
    ctx.fillStyle='rgba(121,86,54,.09)'
    for(let i=0;i<1400;i++) ctx.fillRect(Math.random()*1024,y+Math.random()*127,1+Math.random()*5,1)
    ctx.fillStyle=reel.stripe
    ctx.fillRect(166,y,42,128)
    ctx.fillRect(987,y,37,128)
    ctx.fillStyle=empty?cream:ink
    ctx.textAlign='center'
    ctx.font='900 110px Arial, sans-serif'
    ctx.fillText(reel.number,84,y+104,146)
    ctx.fillText(reel.title,596,y+105,744)
  }
  texture.update()
  return (group:ReturnType<Workshop['group']>,reel:Reel,at:[number,number,number],width:number,height:number,empty=false)=>{
    const paper=group.plane(m,at,width,height)
    paper.name=reel.number+' · '+reel.title
    const row=reels.indexOf(reel)+(empty?4:0)
    const uv=paper.getVerticesData('uv')!
    for(let i=1;i<uv.length;i+=2) uv[i]=(7-row+.02+uv[i]*.96)/8
    paper.setVerticesData('uv',uv)
    return paper
  }
}

export function completeReel(w:Workshop,pad:TransformNode,deckRoot:TransformNode,seated:Vector3) {
  const spine=spineAtlas(w)
  const shell=w.group(setName)
  shell.root.parent=pad
  shell.root.position.y=feltTop
  const {width,height,depth}=sleeve
  const board=w.surface('indigo bookcloth','#354270','board')
  const resin=w.surface('molded graphite','#292a30','resin')
  const acrylic=w.finish('reel glass','#10171c',.46)
  const ivory=w.finish('reel nylon',cream)
  const opening=cassette.width+.036
  const end=(width-opening)/2
  const header=height-(.014+4*pitch)
  w.cast(shell.box(board,[0,.007,.006],[width,.014,depth-.012]))
  shell.box(w.brass,[0,.007,front+.006],[width,.014,.012])
  w.cast(shell.box(board,[0,height-header/2-.001,.002],[width,header-.002,depth-.004]))
  w.cast(shell.box(board,[0,(height-header+.014)/2,-front-.018],[opening,height-header-.014,.036]))
  for(const side of [-1,1]) {
    const x=side*(width-end)/2
    w.cast(shell.box(board,[x,(height-header+.014)/2,.004],[end,height-header-.014,depth-.008]))
    shell.box(w.brass,[x,(height-header+.014)/2,front+.004],[.027,height-header-.014,.008])
    for(const {bay} of bays.slice(1,-1))
      shell.box(resin,[side*(opening/2-.042),bay.y-cassette.height/2-.0015,0],[.084,.003,depth-.08])
  }
  shell.label(setName,[0,height,0],2.31,.22,cream,ink).rotation.x=Math.PI/2
  shell.label(setName,[0,height-header/2,front],1.34,header,ink,cream)
  for(const side of [-1,1])
    shell.box(w.brass,[0,height-.001,side*.46],[2.31,.002,.012])

  // Clone the molded parts with shared geometry. Only the paper UVs vary.
  function cassetteBody() {
    const t=w.group(loaded.title)
    const {width:x,height:y,depth:z}=cassette
    const body=w.cast(t.rounded(resin,[0,-.005,-.055],[x,y-.01,z-.13],.027))
    const ribs=[]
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
        ribs.push(t.box(w.black,[side*1.04,.144,-.34+i*.08],[.115,.008,.021]))
    }
    batch(ribs)
    t.box(resin,[0,0,-z/2+.006],[x-.04,.275,.01])
    return {t,body,parts:t.root.getChildMeshes()}
  }
  const master=cassetteBody()
  function tape(reel:Reel) {
    const t=reel===loaded?master.t:w.group(reel.title)
    if(t!==master.t) {
      for(const part of master.parts) {
        const copy=part.clone(part.name,t.root,true)!
        if(part===master.body) w.cast(copy)
      }
    }
    const paper=spine(t,reel,[0,0,-cassette.depth/2],cassette.width-.046,.274)
    paper.metadata={tape:reel.number}
    return t.root
  }

  const copies=bays.map(({reel,bay})=>{
    const occupied=reel!==loaded
    const copy=tape(reel)
    copy.parent=occupied?shell.root:deckRoot
    copy.position.copyFrom(occupied?bay:seated)
    const floor=bay.y-cassette.height/2
    spine(shell,reel,[0,bay.y,-front-.037],1.74,.22,true)
    // A recessed index remains visible from above when the roof masks the backstop.
    if(reel!==reels[3])
      shell.box(w.black,[0,floor-.0025,0],[opening-.17,.003,depth-.02])
    spine(shell,reel,[0,floor-.0005,front+.29],1.44,.37,true).rotation.x=Math.PI/2
    return copy
  })
  const lip=shell.box(w.brass,[0,height,front+.006],[width,.052,.012])
  function latch(progress:number) {
    lip.setEnabled(progress>0)
    lip.position.y=height-.026-progress*(height-.082)
  }
  latch(0)
  return {copies,shell:shell.root,latch}
}
