import { clamp } from './state'
import type { Transport } from './transport'

export function resumeMode(focused:boolean,settled:boolean,{active,pending}:Pick<Transport,'active'|'pending'>) {
  if(active!==2 || pending!==null) return 'hidden'
  return focused && settled ? 'interactive' : 'display'
}

export function scrollAngle(top:number,height:number,visible:number) {
  const range=height-visible
  return range>0 ? .8-1.5*Math.PI*clamp(top/range,0,1) : undefined
}

export function resumeContent(fragment:string,base:string) {
  return fragment.split('%BASE_URL%').join(base)
}

export function focusedTransform(panel:Pick<DOMRect,'left'|'top'|'width'|'height'>,
  layer:Pick<DOMRect,'left'|'top'>,width:number,height:number) {
  if(!(width>0 && height>0 && panel.width>0 && panel.height>0)) return
  return `translate(${panel.left-layer.left}px, ${panel.top-layer.top}px) scale(${panel.width/width}, ${panel.height/height})`
}
