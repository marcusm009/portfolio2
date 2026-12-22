import HavokPhysics from '@babylonjs/havok'
import { Camera,Scene,HavokPlugin,Vector3,type Engine } from '../babylon'
import { acceptsBoardKey,boardKey,boardScene } from '../board'
import { hud,type Phase } from '../gameState'
import { complete,levels } from '../levels'
import { finished } from '../puzzle'
import { count,fresh,records } from '../records'
import { preferences } from '../preferences'
import { benchPause } from '../pause'
import { swipeDirection } from '../play-swipe'
import type { Cue } from '../sound'
import { attachCase } from '../shapes/case'
import { color,workshop } from './workshop'
import { backdrop,spawnView } from './delivery'
import { clamp } from './state'
import './game.css'

export async function createGame(engine:Engine,play:(cue:Cue)=>void) {
  const physics=await HavokPhysics()
  const scene=new Scene(engine)
  scene.enablePhysics(new Vector3(0,-9.81,0),new HavokPlugin(true,physics))
  const {camera,tileGrid,createPiece}=boardScene(scene)
  scene.clearColor=color(backdrop).toColor4()
  const shop=workshop(scene)
  const oak=shop.surface('sorting panels','#a65d40','grain')
  const canvas=engine.getRenderingCanvas()!
  const settings=preferences(()=>localStorage)
  const scores=records(()=>localStorage)
  const pause=benchPause()
  let level=0,cleared=settings.cleared
  let run=fresh,phase:Phase='ready'
  let active=false
  const bar=document.createElement('div')
  bar.className='dispatch-game'
  bar.hidden=true
  const status=document.createElement('output')
  bar.append(status)
  document.body.append(bar)
  function button(title:string,action:()=>void) {
    const node=document.createElement('button')
    node.textContent=title
    node.onclick=()=>{
      if(!active || pause.locked) return
      action()
      canvas.focus({preventScroll:true})
    }
    bar.append(node)
    return node
  }
  const swap=button('Swap',()=>box.swap())
  const reset=button('Reset',restart)
  button('Pause · TV',pause.request)
  function restart() {
    if(!hud(phase).canRoll) return
    play('reset')
    box.reset()
  }
  function setup() {
    const board=levels[level]
    tileGrid.build(board,oak)
    camera.setTarget(new Vector3(board.center.x,.4,board.center.z))
    camera.alpha=spawnView.alpha
    camera.beta=spawnView.beta
    camera.lowerRadiusLimit=board.orbitExtent+.2
    camera.upperRadiusLimit=board.radius*2
    camera.radius=board.radius*1.12
    camera.fov=spawnView.fov
  }
  tileGrid.showLetters(settings.colorBlind)
  setup()
  const box=createPiece(attachCase.bind(null,shop),update,play,pause.now)
  function display(message='') {
    swap.hidden=!box.split
    reset.disabled=swap.disabled=!hud(phase).canRoll
    const hint=box.split?'Red moves · Swap to change':level===0?'Stand upright on red':''
    status.textContent=['L'+(level+1),'Moves '+run.moves,message||hint].filter(Boolean).join(' · ')
  }
  function update(next:Phase,message?:string) {
    phase=next
    const landed=next==='ready' && run.rolling
    run=count(run,next)
    if(landed) {
      play('thud')
      if(finished(level,box.state)) return box.drop()
    }
    if(next==='rolling') play('roll')
    if(next==='falling') play('fall')
    if(next==='recovered') play('thud')
    if(next==='dropping') {
      play('complete')
      scores.finish(level,run.moves)
      const progress=complete(cleared,level)
      if(progress!==cleared) settings.saveProgress(cleared=progress)
      return display(level===levels.length-1?'All delivered':'Delivered')
    }
    if(next==='complete') {
      level=(level+1)%levels.length
      setup()
      box.reset()
      run=fresh
      display()
      return
    }
    display(message || hud(next).message)
  }

  function key(event:KeyboardEvent) {
    if(!active || pause.locked || !acceptsBoardKey(event)) return
    const k=event.key.toLowerCase()
    const direction=boardKey(event)
    if(direction) box.move(direction)
    else if(k==='escape'||k==='p') {
      if(!event.repeat) pause.request()
    } else if(k==='r') {
      if(!event.repeat) restart()
    } else if(k===' ' && event.target===canvas && box.split) {
      if(!event.repeat) box.swap()
    } else return
    event.preventDefault()
  }
  let swipe:PointerEvent|undefined
  let alpha=0,beta=0
  function cancelSwipe() {
    const id=swipe?.pointerId
    swipe=undefined
    if(id!==undefined && canvas.hasPointerCapture(id)) canvas.releasePointerCapture(id)
  }
  const events=new AbortController()
  const options={signal:events.signal}
  canvas.addEventListener('pointerdown',event=>{
    if(!active || pause.locked) return
    canvas.focus({preventScroll:true})
    alpha=camera.alpha
    beta=camera.beta
    swipe=event.isPrimary?event:undefined
    if(swipe) canvas.setPointerCapture(event.pointerId)
  },options)
  canvas.addEventListener('pointermove',event=>{
    if(!active || pause.locked || !swipe?.shiftKey || swipe.pointerId!==event.pointerId) return
    camera.alpha=alpha-(event.clientX-swipe.clientX)*.006
    camera.beta=clamp(beta-(event.clientY-swipe.clientY)*.006,.18,1.35)
  },options)
  canvas.addEventListener('wheel',event=>{
    if(!active || pause.locked || event.ctrlKey) return
    event.preventDefault()
    camera.radius=clamp(camera.radius*Math.exp(event.deltaY*.001),camera.lowerRadiusLimit!,camera.upperRadiusLimit!)
  },{...options,passive:false})
  canvas.addEventListener('pointerup',event=>{
    if(!active || pause.locked || swipe?.pointerId!==event.pointerId) return
    const direction=!swipe.shiftKey && swipeDirection(event.clientX-swipe.clientX,event.clientY-swipe.clientY)
    swipe=undefined
    if(direction) box.move(direction)
  },options)
  canvas.addEventListener('lostpointercapture',event=>{
    if(event.pointerId===swipe?.pointerId) swipe=undefined
  },options)
  window.addEventListener('blur',cancelSwipe,options)
  scene.onDisposeObservable.addOnce(()=>{
    events.abort()
    bar.remove()
  })
  return {
    key,requestPause:pause.request,
    start() {
      pause.resume()
      active=true
      bar.hidden=false
      canvas.setAttribute('aria-label','Swipe, use WASD or arrows to roll. Shift-drag to orbit, wheel to zoom. Space swaps halves. R resets. P or Escape pauses and returns to TV.')
      canvas.focus({preventScroll:true})
      display()
    },
    render() {
      camera.fovMode=engine.getAspectRatio(camera)<1?Camera.FOVMODE_HORIZONTAL_FIXED:Camera.FOVMODE_VERTICAL_FIXED
      scene.render()
      if(!pause.settle(hud(phase).canRoll)) return false
      cancelSwipe()
      bar.hidden=true
      active=false
      return true
    },
  }
}
