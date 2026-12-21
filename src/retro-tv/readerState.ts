import { clamp } from './state'
import type { Transport } from './transport'

export function readerMode(focused:boolean,settled:boolean,{pending}:Pick<Transport,'active'|'pending'>) {
  if(pending!==null) return 'hidden'
  return focused && settled ? 'interactive' : 'display'
}

export function scrollAngle(top:number,height:number,visible:number) {
  const range=height-visible
  return range>0 ? .8-1.5*Math.PI*clamp(top/range,0,1) : undefined
}

export function focusedTransform(panel:Pick<DOMRect,'left'|'top'|'width'|'height'>,
  layer:Pick<DOMRect,'left'|'top'>,width:number,height:number) {
  if(!(width>0 && height>0 && panel.width>0 && panel.height>0)) return
  return `translate(${panel.left-layer.left}px, ${panel.top-layer.top}px) scale(${panel.width/width}, ${panel.height/height})`
}

export class ReadingMemory {
  private positions=new Map<number,{top:number,focus:number}>()
  save(tape:number,top:number,focus:number) {
    this.positions.set(tape,{top,focus})
  }
  get(tape:number) {
    return this.positions.get(tape)??{top:0,focus:0}
  }
}
