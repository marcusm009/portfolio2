import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

export const reels=[
  {number:'01',title:'ABOUT',stripe:'#ffae36'},
  {number:'02',title:'PROJECTS',stripe:'#e65032'},
  {number:'03',title:'RÉSUMÉ',stripe:'#27bdb0'},
  {number:'04',title:'CONTACT',stripe:'#8381df'},
] as const
export type Reel=typeof reels[number]
export const screen = {x:-.57,y:2.35,z:-1.32,width:3.84,height:2.88}
export const fov=.62
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))

export function tune(current:number,key:string) {
  if (/^[1-4]$/.test(key)) return Number(key)-1
  const step=key==='ArrowRight'?1:key==='ArrowLeft'?-1:0
  return (current+step+reels.length)%reels.length
}

// Bench coordinates measure from the work surface, with negative Z toward the viewer.
export const inch=.3
export const deck={width:17*inch,height:3.5*inch,depth:10*inch}
export const riser={width:deck.width+.48,height:deck.height+.4,depth:deck.depth+.24}
export const bayPitch=inch+.006
export const sleeve={width:8.5*inch,height:4.25*inch,depth:4.25*inch}
export const spineZ=-sleeve.depth/2+.018
export const deckFloor=.13, feltTop=.013
export const benchFront=-5.1
export const home={yaw:.18,tilt:.205}
export const portrait=(aspect:number)=>aspect<1

export function arrange(deckRoot:TransformNode,caseRoot:TransformNode,narrow:boolean) {
  // Use bench depth to clear the deck face without widening the portrait shot.
  deckRoot.position.set(-1,0,narrow?1.39:0)
  caseRoot.position.set(narrow ? .82 : 3.24,0,narrow?-3.03:-1.5)
  caseRoot.rotation.y=narrow?-.12:.09
}

function corners(root:TransformNode,width:number,height:number,depth:number,bottom=0,z=0) {
  const matrix=root.computeWorldMatrix(true)
  const points:Vector3[]=[]
  for(const x of [-width/2,width/2]) for(const y of [bottom,bottom+height])
    for(const dz of [-depth/2,depth/2])
      points.push(Vector3.TransformCoordinates(new Vector3(x,y,z+dz),matrix))
  return points
}

export function bounds(tv:TransformNode,face:TransformNode,base:TransformNode,pad:TransformNode,narrow:boolean) {
  const wide=[
    ...corners(tv,5.62,4.2,2.7,0,-.25),
    ...corners(base,riser.width,riser.height,riser.depth),
    ...corners(pad,sleeve.width,sleeve.height,sleeve.depth,narrow?feltTop:0),
  ]
  wide.push(...corners(tv,3.84,2.06,.2,4.2,.1))
  if(narrow) wide.push(...corners(pad,sleeve.width+.14,.014,sleeve.depth+.14,-.007))
  else wide.push(
    new Vector3(-1.1,-.79,benchFront),new Vector3(1.1,-.79,benchFront))
  return {wide,glass:corners(face,screen.width,screen.height,0,-screen.height/2)}
}

export function overview(points:Vector3[],aspect:number,yaw:number,elevation:number) {
  const narrow=portrait(aspect)
  const tilt=narrow ? clamp(elevation+.21,.27,.46) : elevation
  if(narrow) yaw=clamp(yaw,-.12,.32)
  const fill=narrow ? .955 : .93
  // Reserve vertical clearance for the pad without shrinking width-limited shots.
  const shot=framing(points,aspect,yaw,tilt,fill,narrow ? .88 : fill)
  return {...shot,yaw,tilt,fill}
}

export function focusShot(glass:Vector3[],aspect:number) {
  if(!portrait(aspect)) {
    // Include the right panel and allow for the dials projecting toward the eye.
    const target=Vector3.Center(glass[0],glass[glass.length-1])
    target.x+=.55
    const radius=Math.max(1.65,2.76/aspect)/Math.tan(fov/2)
    return {target,radius,fov}
  }
  // Move alongside the case so it clears the right edge of the frustum.
  const target=Vector3.Center(glass[0],glass[glass.length-1])
  const radius=3.2
  const halfWidth=2.045/.92 // outer bezel at its nearest edge
  return {target,radius,fov:2*Math.atan(halfWidth/((radius-.13)*aspect))}
}

export function framing(points:Vector3[],aspect:number,yaw=0,tilt=0,fill=.9,verticalFill=fill) {
  const right=new Vector3(Math.cos(yaw),0,Math.sin(yaw))
  const forward=new Vector3(-Math.sin(yaw)*Math.cos(tilt),-Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt))
  const up=Vector3.Cross(forward,right)
  const vertical=Math.tan(fov/2)*verticalFill,horizontal=Math.tan(fov/2)*fill*aspect
  // Solve the four frustum plane constraints in camera space. Center each
  // opposing pair at its tightest fit, so nearby corners get extra clearance.
  let left=-Infinity,rightmost=-Infinity,top=-Infinity,bottom=-Infinity,depth=0
  for(const point of points) {
    const x=Vector3.Dot(point,right),y=Vector3.Dot(point,up),z=Vector3.Dot(point,forward)
    left=Math.max(left,-x-z*horizontal)
    rightmost=Math.max(rightmost,x-z*horizontal)
    bottom=Math.max(bottom,-y-z*vertical)
    top=Math.max(top,y-z*vertical)
    depth+=z/points.length
  }
  const target=right.scale((rightmost-left)/2).add(up.scale((top-bottom)/2)).add(forward.scale(depth))
  const radius=depth+Math.max((rightmost+left)/(2*horizontal),(top+bottom)/(2*vertical))
  return {target,radius}
}

export function quality(width:number,touch:boolean,dpr:number) {
  const mobile=touch || width<768
  return {scale:1/Math.min(dpr,mobile?1.5:2),shadow:mobile?1024:2048}
}

// Square up to the spine plane. Crop end padding before shrinking the row pitch.
export function caseShot(shell:TransformNode,width:number,height:number) {
  const matrix=shell.computeWorldMatrix(true)
  const target=Vector3.TransformCoordinates(new Vector3(0,.015+inch/2+1.5*bayPitch,spineZ),matrix)
  const pixels=Math.min(width/(sleeve.width+.16),height/1.6)
  const radius=height/(2*Math.max(45/bayPitch,pixels)*Math.tan(fov/2))
  return {target,radius,yaw:-Math.atan2(matrix.m[8],matrix.m[10]),tilt:0,fov}
}

type Point={x:number,y:number}
export function controlTargets(width:number,channel:Point,volume:Point,minus:Point,plus:Point,send:Point,back:Point) {
  const split=clamp((minus.x+plus.x)/2,44,width-44)
  const x=clamp(volume.x,22,width-22)
  // Share a boundary between adjacent small keys, leaving the dials above it.
  const buttonY=(minus.y+plus.y)/2
  const y=Math.min(volume.y,buttonY-23)
  const row=Math.max(buttonY,y+44)
  return [
    {action:'channel',x,y:Math.min(channel.y,y-44)},
    {action:'volume',x,y},
    {action:'ArrowLeft',x:Math.min(minus.x,split-22),y:row},
    {action:'ArrowRight',x:Math.max(plus.x,split+22),y:row},
    {action:'send',x:clamp(send.x,22,width-22),y:Math.max(send.y,row+44)},
    {action:'Escape',x:clamp(back.x,22,width-22),y:back.y},
  ] as const
}
