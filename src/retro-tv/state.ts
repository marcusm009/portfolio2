import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode'

export const channels = [
  ['About','Marcus Mills','Software Engineer','Charles Schwab  /  Denver, CO','Python · C# · JavaScript · SQL'],
  ['Projects','Selected work','Political Bias Detector','Chrome extension + GPT-2','3D portfolio  /  Babylon.js'],
  ['Résumé','Experience','2023–now   Sr. Engineer, Schwab','2021–23    Test Engineer, Schwab','2020–21    Motorola Solutions','2020       B.S. Computer Science'],
  ['Contact','Get in touch','marcusm009@gmail.com','github.com/marcusm009','linkedin.com/in/mmills926'],
]
export const screen = {x:-.57,y:2.35,z:-1.32,width:3.84,height:2.88}
export const fov=.62
export const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n))

export function tune(current:number,key:string) {
  if (/^[1-4]$/.test(key)) return Number(key)-1
  const step=key==='ArrowRight'?1:key==='ArrowLeft'?-1:0
  return (current+step+channels.length)%channels.length
}

// Bench coordinates measure from the work surface, with negative Z toward the viewer.
export const inch=.3
export const deck={width:17*inch,height:3.5*inch,depth:10*inch}
export const riser={width:deck.width+.48,height:deck.height+.4,depth:deck.depth+.24}
export const sleeve={width:8.5*inch,height:4.25*inch,depth:4.25*inch}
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
    ...corners(pad,sleeve.width,sleeve.height,sleeve.depth),
  ]
  if(!narrow) wide.push(...corners(tv,3.84,2.06,.2,4.2,.1),
    new Vector3(-1.1,-.79,benchFront),new Vector3(1.1,-.79,benchFront))
  return {wide,glass:corners(face,screen.width,screen.height,0,-screen.height/2)}
}

export function overview(points:Vector3[],aspect:number,yaw:number,elevation:number) {
  const narrow=portrait(aspect)
  const tilt=narrow ? clamp(elevation+.21,.27,.46) : elevation
  if(narrow) yaw=clamp(yaw,-.12,.32)
  const fill=narrow ? .955 : .93
  const shot=framing(points,aspect,yaw,tilt,fill,narrow ? .48 : undefined)
  return {...shot,yaw,tilt,fill}
}

export function focusShot(glass:Vector3[],aspect:number) {
  if(!portrait(aspect)) return framing(glass,aspect)
  // Include the left bezel and the projecting CHANNEL dial.
  const center=Vector3.Center(glass[0],glass[glass.length-1])
  return framing([...glass,center.add(new Vector3(-1.99,0,0)),
    center.add(new Vector3(3.02,1.06,-.28))],aspect,0,0,.97,1.65)
}

export function framing(points:Vector3[],aspect:number,yaw=0,tilt=0,fill=.9,lowerMargin?:number) {
  const right=new Vector3(Math.cos(yaw),0,Math.sin(yaw))
  const forward=new Vector3(-Math.sin(yaw)*Math.cos(tilt),-Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt))
  const up=Vector3.Cross(forward,right)
  const vertical=Math.tan(fov/2)*fill,horizontal=vertical*aspect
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
  // Width-limited portraits can slide up without changing horizontal coverage.
  // Keep the lowest station corner just above the lower frustum plane.
  if(lowerMargin!==undefined) {
    const ceiling=(radius-depth)*vertical-bottom-lowerMargin
    target.addInPlace(up.scale(Math.max(0,ceiling-(top-bottom)/2)))
  }
  return {target,radius}
}
