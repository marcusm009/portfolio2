import '@babylonjs/core/Rendering/outlineRenderer'
import { delivery } from './delivery'
import { deckEffects } from '../sound'
import { preferences } from '../preferences'
import { Afterglow,Gesture,Transport,connectTransport,type Action } from './transport'
import { vcr,seated } from './vcr'
import { cassette,completeReel } from './tapes'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Matrix,Vector3 } from '@babylonjs/core/Maths/math.vector'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import '@babylonjs/core/Culling/ray'
import { workshop,color } from './workshop'
import { television } from './television'
import { dispatch } from './dispatch'
import { reels,bayPitch,caseShot,controlTargets,quality,arrange,bounds,clamp,deck,fov,focusShot,home,overview,portrait } from './state'

import { fallback } from '../main'
import { readRoute,selectRoute } from './routes'
import { readerMode } from './readerState'

const canvas=document.querySelector('canvas')!
function profile() {
  return quality(canvas.clientWidth,navigator.maxTouchPoints>0,window.devicePixelRatio)
}
const engine=new Engine(canvas,true,{alpha:true})
engine.setHardwareScalingLevel(profile().scale)
const scene=new Scene(engine)
scene.skipPointerMovePicking=true
scene.clearColor=color('#493337').toColor4()
const camera=new FreeCamera('dispatch',new Vector3(0,4,-14),scene)
camera.minZ=.08
camera.fov=fov
const fill=new HemisphericLight('skylight',Vector3.Up(),scene)
fill.intensity=.72
fill.diffuse=color('#c5d8fa')
fill.groundColor=color('#997e74')
const key=new DirectionalLight('window',new Vector3(.84,-1,.52),scene)
key.position.set(-5,11,-6)
key.diffuse=color('#ffdbb6')
key.intensity=1.15
const rim=new PointLight('backlight',new Vector3(-5,5.6,6.7),scene)
rim.diffuse=color('#ffb465')
rim.intensity=1.15
rim.range=8

const shop=workshop(scene)
const tv=television(shop)
const shadows=new ShadowGenerator(profile().shadow,key)
shadows.usePercentageCloserFiltering=true
shadows.bias=.0004
shadows.normalBias=.014
const room=dispatch(shop)
const player=vcr(shop,room.base)
const set=completeReel(shop,room.pad,player.root,seated)
tv.root.parent=room.base
tv.root.position.y=deck.height
for(const mesh of shop.casters) shadows.addShadowCaster(mesh,false)
const workLight=new PointLight('desk pool',new Vector3(0,-.16,0),scene)
workLight.parent=room.diffuser
workLight.diffuse=color('#ffce86')
workLight.intensity=1.65
workLight.range=5
const bounce=new PointLight('phosphor bounce',new Vector3(-.57,1.14,-2.08),scene)
bounce.parent=tv.root
bounce.diffuse=color('#89cedd')
bounce.range=3.6
bounce.includedOnlyMeshes.push(...player.root.getChildMeshes(),...scene.getMeshesById('cherry heartwood'))
const pilot=new PointLight('pilot glow',new Vector3(0,.14,0),scene)
pilot.parent=tv.lens
pilot.includedOnlyMeshes.push(tv.lens,...tv.buttons)
pilot.diffuse=color('#ff710e')
pilot.range=.52
pilot.intensity=.48
tv.lamp.emissiveColor.set(1,.36,.04)

function layout(narrow:boolean) {
  arrange(room.base,room.pad,narrow)
  return bounds(tv.root,tv.face,room.base,room.pad,narrow)
}
let narrow=portrait(engine.getAspectRatio(camera))
let frame=layout(narrow)
let yaw=home.yaw,tilt=home.tilt,focus=false
const transport=new Transport()
const motion=window.matchMedia('(prefers-reduced-motion: reduce)')
let desiredFocus=false,resetHome=false,caseView=false,desiredCase=false
const glow=new Afterglow()
const sync=connectTransport(transport,player,set,tv)
let reader:ReturnType<typeof import('./reader').createReader>|undefined
const instructions=canvas.getAttribute('aria-label')
const audio=deckEffects(preferences(()=>localStorage))
const packing=delivery(shop,camera,tv,player,set,audio.play)
type Game=Awaited<ReturnType<typeof import('./game').createGame>>
let game:Game|undefined
let owner:'bench'|'packing'|'board'='bench'
let routePending=false
let keyboard=false
function inputMode(event:Event) {
  keyboard=event.type==='keydown'
  reader?.keyboard(keyboard)
  audio.activate()
}
window.addEventListener('pointerdown',inputMode,true)
window.addEventListener('keydown',inputMode,true)
scene.onDisposeObservable.addOnce(audio.close)

function announce(index:number) {
  canvas.setAttribute('aria-label',reels[index].title+'. '+instructions)
}
function replay() {
  if(!canvas.isConnected) return
  if(owner!=='bench') {
    routePending=true
    game?.requestPause()
    return
  }
  releasePointer()
  const index=readRoute()
  transport.request(String((index??0)+1),true)
  desiredFocus=index!==undefined
  desiredCase=false
  announce(transport.active)
}
let loading=false
function loadReader() {
  if(loading || typeof document==='undefined' || !canvas.isConnected) return
  loading=true
  import('./reader').then(({createReader})=>{
    if(scene.isDisposed) return
    reader=createReader(canvas,tv.face,()=>command('Escape'))
    reader.keyboard(keyboard)
  }).catch(fail)
}
let turn=0
let landed=false
function restoreDeck() {
  packing.restore()
  casePose=caseShot(set.shell,canvas.clientWidth,canvas.clientHeight)
}
function send() {
  if(owner!=='bench' || transport.pending!==null || document.querySelector('dialog[open]')) return
  releasePointer()
  highlight()
  reader?.hide()
  canvas.focus({preventScroll:true})
  if(game) {
    owner='board'
    game.start()
    return
  }
  owner='packing'
  landed=false
  packing.start(transport.active)
  import('./game').then(({createGame})=>createGame(engine,audio.play)).then(created=>{
    game=created
    if(routePending) game.requestPause()
  }).catch(error=>{
    console.error('Delivery unavailable',error)
    restoreDeck()
    owner='bench'
    if(routePending) replay()
    routePending=false
  })
}
function returnToBench() {
  owner='bench'
  player.ready(true)
  announce(transport.active)
  if(routePending) replay()
  routePending=false
}

function command(action:Action|string) {
  if(owner!=='bench') return
  if(action==='send' || action==='e' || action==='E') return send()
  if(action==='volume' || action==='v' || action==='V' || action==='m' || action==='M') {
    if(action==='m' || action==='M') audio.mute()
    else audio.turn()
    turn=1
    return
  }
  if(action==='case') {
    desiredCase=true
    desiredFocus=false
    return
  }
  if(typeof action==='object' || ['focus','Enter',' ','f','F','Escape'].includes(action)) desiredCase=false
  if(action==='focus') desiredFocus=!desiredFocus
  else if(action==='Enter' || action===' ' || action==='f' || action==='F') desiredFocus=true
  else if(action==='Escape') {
    desiredFocus=false
    resetHome=true
  } else {
    const before=transport.pending??transport.active
    transport.request(action,motion.matches)
    if(before!==(transport.pending??transport.active)) {
      audio.play('tick')
      if(!motion.matches) audio.play('motor')
    }
  }
  if(desiredFocus || typeof action==='object' || /^(channel|ArrowLeft|ArrowRight|[1-4])$/.test(action)) {
    const next=transport.pending??transport.active
    selectRoute(next)
    announce(next)
  }
}
// Overlay tint is per mesh, so shared trim materials stay untouched.
const channel=tv.knob.getChildMeshes()

function highlight(key='') {
  const selected:typeof channel=/^[1-4]$/.test(key)?channel:key==='Escape'?[tv.back]:
    tv.buttons.filter(button=>button.metadata===key)
  for(const mesh of [...channel,tv.back,...tv.buttons]) {
    mesh.renderOverlay=selected.includes(mesh)
    mesh.overlayColor=color('#ffca72')
    mesh.overlayAlpha=.32
  }
}
window.addEventListener('blur',()=>highlight())
window.addEventListener('keydown',event=>{
  if(event.altKey || event.metaKey || event.ctrlKey) return
  if(!canvas.isConnected || event.defaultPrevented) return
  if(event.isComposing || (event.repeat && event.key==='Escape')) return
  if(owner==='board') {
    if(event.key.toLowerCase()==='m' && !event.repeat) audio.mute()
    return game!.key(event)
  }
  if(owner!=='bench') return
  if(/^[evm]$/i.test(event.key)) {
    if(!event.repeat && !document.querySelector('dialog[open]')) command(event.key)
    return
  }
  if(desiredFocus && event.key!=='Escape') return
  if(event.key==='Escape' && reader?.closeGallery()) return
  if([' ','ArrowLeft','ArrowRight'].includes(event.key)) event.preventDefault()
  highlight(event.key)
  command(event.key)
})

function pick(e:PointerEvent):Action|undefined {
  const rect=canvas.getBoundingClientRect()
  const x=e.clientX-rect.left,y=e.clientY-rect.top
  const mesh=scene.pick(x,y).pickedMesh
  const action:Action|undefined=mesh?.metadata
  if(e.pointerType!=='mouse') {
    const viewport=camera.viewport.toGlobal(rect.width,rect.height)
    const project=(point:Vector3)=>Vector3.Project(point,Matrix.IdentityReadOnly,scene.getTransformMatrix(),viewport)
    const inside=(p:{x:number,y:number})=>x>=p.x-22 && x<p.x+22 && y>=p.y-22 && y<p.y+22
    if(caseView) {
      const p=project(casePose.target)
      const pitch=bayPitch*rect.height/(2*casePose.radius*Math.tan(fov/2))
      const row=Math.floor((y-p.y)/pitch+2)
      if(Math.abs(x-p.x)<=pitch*cassette.width/(2*bayPitch) && row>=0 && row<4) return {tape:reels[row].number}
      return 'Escape'
    }
    const back=project(tv.back.getAbsolutePosition())
    if(focus && inside(back)) return 'Escape'
    if(!focus) {
      if(mesh?.isDescendantOf(room.pad)) {
        const center=casePose.target
        const pitch=project(center).y-project(center.add(new Vector3(0,bayPitch,0))).y
        return pitch<44?'case':action
      }
      const dial=project(tv.knob.getAbsolutePosition()),volume=project(tv.volume.getAbsolutePosition())
      const left=project(tv.buttons[0].getAbsolutePosition()),right=project(tv.buttons[1].getAbsolutePosition())
      const send=project(player.send.getAbsolutePosition())
      const target=controlTargets(rect.width,dial,volume,left,right,send,back).find(inside)
      if(target) return target.action
    }
  }
  return action??(focus?'Escape':undefined)
}

let pointer:{id:number,gesture:Gesture,yaw:number,tilt:number}|undefined
canvas.onpointerdown=e=>{
  if(owner!=='bench' || pointer || e.button!==0) return
  highlight()
  canvas.focus({preventScroll:true})
  canvas.setPointerCapture(e.pointerId)
  pointer={id:e.pointerId,gesture:new Gesture(e.clientX,e.clientY,pick(e)),yaw,tilt}
}
canvas.onpointermove=e=>{
  if(pointer?.id!==e.pointerId) return
  const {gesture}=pointer
  const {dx,dy}=gesture.move(e.clientX,e.clientY)
  if(gesture.dragged && (!gesture.action || gesture.action==='focus') && !focus && !caseView) {
    yaw=clamp(pointer.yaw-dx*.004,-.53,.53)
    tilt=clamp(pointer.tilt+dy*.004,.055,.44)
  }
}
canvas.onpointercancel=canvas.onlostpointercapture=e=>{
  if(pointer?.id===e.pointerId) pointer=undefined
}
canvas.onpointerup=e=>{
  if(pointer?.id!==e.pointerId) return
  const action=pointer.gesture.release(e.clientX,e.clientY)
  pointer=undefined
  if(action) command(action)
}

function releasePointer() {
  if(pointer && canvas.hasPointerCapture(pointer.id)) canvas.releasePointerCapture(pointer.id)
  pointer=undefined
}
window.addEventListener('blur',releasePointer)
scene.onDisposeObservable.addOnce(()=>{
  releasePointer()
  window.removeEventListener('blur',releasePointer)
})

replay()
window.addEventListener('popstate',replay)
window.addEventListener('hashchange',replay)
let angle=yaw,elevation=tilt,zoom=Number(desiredFocus),caseZoom=0
let casePose=caseShot(set.shell,canvas.clientWidth,canvas.clientHeight)
let pixelRatio=window.devicePixelRatio
function render() {
  if(pixelRatio!==window.devicePixelRatio) resize()
  const dt=engine.getDeltaTime()/1000
  const reduced=motion.matches
  if(owner==='board') {
    if(!game!.render()) return
    returnToBench()
  }
  if(owner==='packing') {
    if(!landed) landed=reduced || packing.advance(Math.min(dt*1000,80))
    bounce.intensity=.62*tv.phosphor.level
    if(!landed || !game) {
      scene.render()
      return
    }
    restoreDeck()
    owner='board'
    game.start()
    audio.play('thud')
    if(!game.render()) return
    returnToBench()
  }
  const swapping=transport.pending!==null
  if(reduced) transport.snap()
  else transport.advance(dt*1000)
  const busy=transport.pending!==null
  if(swapping && !busy) audio.play('latch')
  if(!busy) {
    focus=desiredFocus
    caseView=desiredCase
    if(resetHome) {
      yaw=home.yaw
      tilt=home.tilt
      resetHome=false
    }
  }
  const ease=reduced?1:1-Math.exp(-dt*9)
  angle+=(yaw-angle)*ease
  elevation+=(tilt-elevation)*ease
  zoom+=(Number(focus)-zoom)*ease
  caseZoom+=(Number(caseView)-caseZoom)*ease
  if(focus && zoom>.999 && caseZoom<.001) {
    zoom=1
    caseZoom=0
  }
  const aspect=engine.getAspectRatio(camera)
  const wide=overview(frame.wide,aspect,angle,elevation)
  const close=focusShot(frame.glass,aspect)
  const base=Math.max(0,1-zoom-caseZoom)
  const target=wide.target.scale(base).add(close.target.scale(zoom)).add(casePose.target.scale(caseZoom))
  const radius=base*wide.radius+zoom*close.radius+caseZoom*casePose.radius
  const halfHeight=(base*wide.radius+caseZoom*casePose.radius)*Math.tan(fov/2)
    +zoom*close.radius*Math.tan(close.fov/2)
  camera.fov=2*Math.atan(halfHeight/radius)
  const a=wide.yaw*base+casePose.yaw*caseZoom,b=wide.tilt*base
  camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b))
  camera.position.scaleInPlace(radius).addInPlace(target)
  camera.setTarget(target)

  const mode=readerMode(focus,zoom===1 && caseZoom===0,transport)
  if(mode==='hidden') reader?.hide()
  else {
    if(reader) reader.show(transport.active,mode==='interactive',close)
    else loadReader()
  }
  sync(reader?.rotation)
  const light=glow.update(busy,dt,reduced)
  pilot.intensity=.48*light.lamp
  tv.lamp.emissiveColor.set(1,.36,.04).scaleInPlace(light.lamp)
  bounce.intensity=.62*light.phosphor
  tv.phosphor.level=light.phosphor
  turn=reduced?0:Math.max(0,turn-dt*3)
  tv.muted.setEnabled(audio.level()===0)
  tv.volume.rotation.z=2.35-audio.level()*.047-.22*Math.sin(turn*Math.PI)

  scene.render()
}
const viewport=window.visualViewport
function resize() {
  pixelRatio=window.devicePixelRatio
  reader?.invalidate()
  if(viewport && viewport.width>0 && viewport.height>0) {
    canvas.style.width=viewport.width+'px'
    canvas.style.height=viewport.height+'px'
    canvas.style.left=viewport.offsetLeft+'px'
    canvas.style.top=viewport.offsetTop+'px'
  }
  const {scale,shadow}=profile()
  if(engine.getHardwareScalingLevel()!==scale) engine.setHardwareScalingLevel(scale)
  if(shadows.mapSize!==shadow) shadows.mapSize=shadow
  engine.resize()
  if(!canvas.clientWidth || !canvas.clientHeight) return
  narrow=portrait(engine.getAspectRatio(camera))
  frame=layout(narrow)
  casePose=caseShot(set.shell,canvas.clientWidth,canvas.clientHeight)
}
window.addEventListener('resize',resize)
window.addEventListener('orientationchange',()=>requestAnimationFrame(resize))
viewport?.addEventListener('resize',resize)
viewport?.addEventListener('scroll',resize)
resize()
function fail(error:unknown) {
  engine.stopRenderLoop()
  fallback(error)
}
engine.runRenderLoop(()=>{
  try { render() } catch(error) { fail(error) }
})
