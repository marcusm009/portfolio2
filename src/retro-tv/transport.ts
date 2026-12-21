import type { television,Signal } from './television'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { clamp,reels,tune } from './state'
import { bays,type completeReel } from './tapes'
import { seated,type vcr } from './vcr'

export type Action='case'|'focus'|'Escape'|'channel'|'volume'|'send'|'ArrowLeft'|'ArrowRight'|{tape:string}

export function selection(current:number,action:Action|string) {
  if(typeof action==='object') {
    const id=reels.findIndex(r=>r.number===action.tape)
    return id<0?current:id
  }
  return tune(current,action==='channel'?'ArrowRight':action)
}

// One carriage. Distance is measured in milliseconds from seated to shelved.
// A superseded incoming reel must retrace its path before another can move.
export const travel=600
export class Transport {
  active=0
  pending:number|null=null
  carriage=0
  distance=0

  request(action:Action|string,reduced=false) {
    const current=this.pending??this.active
    const next=selection(current,action)
    if(next!==current) this.pending=next
    if(reduced || (this.distance===0 && this.pending===this.active)) this.snap()
  }

  snap() {
    this.active=this.carriage=this.pending??this.active
    this.pending=null
    this.distance=0
  }

  advance(ms:number) {
    if(this.pending===null) return
    if(this.carriage!==this.pending) {
      const remaining=travel-this.distance
      if(ms<remaining) {
        this.distance+=ms
        return
      }
      this.carriage=this.pending
      this.distance=travel
      ms-=remaining
    }
    this.distance-=ms
    if(this.distance<=0) this.snap()
  }
}

function ease(value:number) {
  const t=clamp(value,0,1)
  return t*t*(3-2*t)
}

// Recompute both ends from the current layout, including during rotation.
export function positionTransport(state:Transport,player:ReturnType<typeof vcr>,set:ReturnType<typeof completeReel>) {
  const {distance:d,carriage}=state
  const {copies,shell}=set
  const deck=player.root
  player.flap.rotation.x=-Math.PI/2*ease(d/75)
  copies.forEach((copy,i)=>{
    copy.rotation.y=0
    if(i!==carriage || d===travel) {
      copy.parent=shell
      copy.position.copyFrom(bays[i].bay)
    } else if(d<=75) {
      copy.parent=deck
      copy.position.copyFrom(seated)
    } else {
      copy.parent=null
      const {bay,extracted}=bays[i]
      const matrix=shell.computeWorldMatrix(true)
      const start=Vector3.TransformCoordinates(seated,deck.computeWorldMatrix(true))
      const end=Vector3.TransformCoordinates(extracted,matrix)
      const angle=Math.atan2(matrix.m[8],matrix.m[10])
      // Turn in the clear space left of the case, then follow its front
      // parallel to the opening so even the rear corners stay clear.
      const lane=start.clone()
      lane.z=end.z+(end.x-start.x)*Math.tan(angle)
      const across=ease((d-275)/195)
      copy.rotation.y=angle*ease((d-275)/35)
      if(d<275) Vector3.LerpToRef(start,lane,ease((d-75)/200),copy.position)
      else if(d<470) {
        Vector3.LerpToRef(lane,end,across,copy.position)
        copy.position.y+=.07*Math.sin(Math.PI*across)
      } else Vector3.LerpToRef(end,Vector3.TransformCoordinates(bay,matrix),ease((d-470)/130),copy.position)
    }
  })
}

// Update the mechanical pose and all indicators before the same scene render.
export function connectTransport(state:Transport,player:ReturnType<typeof vcr>,
  set:ReturnType<typeof completeReel>,tv:ReturnType<typeof television>) {
  let signal:Signal|undefined
  return (readerAngle?:number)=>{
    // Restore the seated channel even when the broadcast itself hasn't changed.
    tv.knob.rotation.z=readerAngle??(-(state.active+.5)*Math.PI/2)
    if(signal===state.active && state.pending===null) return
    positionTransport(state,player,set)
    let next:Signal
    if(state.pending===null) {
      next=state.active
      player.indicate(next)
    } else {
      next=state.distance<110 && signal!=='blank'?'static':'blank'
    }
    if(next!==signal) tv.broadcast(next)
    signal=next
  }
}

// Light envelopes settle exactly, with no idle oscillation or texture uploads.
export class Afterglow {
  private busy=false
  private decay=0
  update(busy:boolean,dt:number,reduced:boolean) {
    if(reduced) this.decay=0
    else if(busy!==this.busy) this.decay=1
    else this.decay=Math.max(0,this.decay-dt*3.6)
    this.busy=busy
    const tail=this.decay**2
    return {lamp:1+.26*tail,phosphor:busy?.12+.88*tail:1+.065*tail}
  }
}

export class Gesture {
  dragged=false
  constructor(x:number,y:number,action?:Action) {
    this.x=x
    this.y=y
    this.action=action
  }
  readonly x:number
  readonly y:number
  readonly action?:Action

  move(x:number,y:number) {
    const dx=x-this.x,dy=y-this.y
    if(Math.hypot(dx,dy)>6) this.dragged=true
    return {dx,dy}
  }

  release(x:number,y:number):Action|undefined {
    const {dx,dy}=this.move(x,y)
    if(!this.dragged) return this.action
    if(this.action==='channel' && Math.hypot(dx,dy)>6)
      return (Math.abs(dx)>=Math.abs(dy)?dx:-dy)>0?'ArrowRight':'ArrowLeft'
  }
}
