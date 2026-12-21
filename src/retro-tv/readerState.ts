import { clamp } from './state'
import type { Transport } from './transport'

export function liveResume(focused:boolean,settled:boolean,{active,pending}:Pick<Transport,'active'|'pending'>) {
  return focused && settled && active===2 && pending===null
}

export function scrollAngle(top:number,height:number,visible:number) {
  const range=height-visible
  return range>0 ? .8-1.5*Math.PI*clamp(top/range,0,1) : undefined
}

export function resumeContent(fragment:string,base:string) {
  return fragment.split('%BASE_URL%').join(base)
}
