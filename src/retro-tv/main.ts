import { Gesture,Transport,connectTransport,type Action } from './transport'
import { vcr,seated } from './vcr'
import { completeReel } from './tapes'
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
import { arrange,bounds,clamp,deck,fov,focusShot,home,overview,portrait } from './state'

const canvas=document.querySelector('canvas')!
const engine=new Engine(canvas,true,{limitDeviceRatio:2},true)
const scene=new Scene(engine)
scene.skipPointerMovePicking=true
scene.clearColor=color('#493337').toColor4()
const camera=new FreeCamera('dispatch',new Vector3(0,4,-14),scene)
camera.minZ=.08
camera.fov=fov
const fill=new HemisphericLight('skylight',Vector3.Up(),scene)
fill.intensity=.64
fill.groundColor=color('#997e74')
const key=new DirectionalLight('window',new Vector3(.52,-1,.63),scene)
key.position.set(-5,11,-6)
key.diffuse=color('#ffe2ba')
key.intensity=1.15
const rim=new PointLight('backlight',new Vector3(1,5,3),scene)
rim.diffuse=color('#ffb465')
rim.intensity=1.7
rim.range=8

const shop=workshop(scene)
const tv=television(shop)
const shadows=new ShadowGenerator(2048,key)
shadows.usePercentageCloserFiltering=true
shadows.bias=.0004
shadows.normalBias=.014
const room=dispatch(shop)
const player=vcr(shop,room.base)
const set=completeReel(shop,room.pad,player.root,seated)
tv.root.parent=room.base
tv.root.position.y=deck.height
for(const group of [room.base,room.pad,room.task]) {
  for(const mesh of group.getChildMeshes()) shadows.addShadowCaster(mesh,false)
}
const workLight=new PointLight('desk pool',new Vector3(0,-.16,0),scene)
workLight.parent=room.diffuser
workLight.diffuse=color('#ffce86')
workLight.intensity=1.65
workLight.range=5
const pilot=new PointLight('pilot glow',new Vector3(0,.14,0),scene)
pilot.parent=tv.lens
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
let desiredFocus=false,resetHome=false
const sync=connectTransport(transport,player,set,tv)
let turn=0,press=0
function command(action:Action|string) {
  if(action==='focus') desiredFocus=!desiredFocus
  else if(action==='Enter' || action===' ' || action==='f' || action==='F') desiredFocus=true
  else if(action==='Escape') {
    desiredFocus=false
    resetHome=true
  } else if(action==='volume') turn=1
  else if(action==='send') press=1
  else transport.request(action,motion.matches)
}
window.addEventListener('keydown',event=>{
  if(event.altKey || event.metaKey || event.ctrlKey) return
  if([' ','ArrowLeft','ArrowRight'].includes(event.key)) event.preventDefault()
  command(event.key)
})

function pick(e:PointerEvent):Action|undefined {
  const rect=canvas.getBoundingClientRect()
  const x=e.clientX-rect.left,y=e.clientY-rect.top
  const action:Action|undefined=scene.pick(x,y).pickedMesh?.metadata
  if(action) return action
  if(narrow && e.pointerType==='touch') {
    const viewport=camera.viewport.toGlobal(canvas.clientWidth,canvas.clientHeight)
    const dial=Vector3.Project(tv.knob.getAbsolutePosition(),Matrix.IdentityReadOnly,scene.getTransformMatrix(),viewport)
    if(Math.hypot(x-dial.x,y-dial.y)<=22) return 'channel'
  }
}

let pointer:{id:number,gesture:Gesture,yaw:number,tilt:number}|undefined
canvas.onpointerdown=e=>{
  if(pointer || e.button!==0) return
  canvas.setPointerCapture(e.pointerId)
  pointer={id:e.pointerId,gesture:new Gesture(e.clientX,e.clientY,pick(e)),yaw,tilt}
}
canvas.onpointermove=e=>{
  if(pointer?.id!==e.pointerId) return
  const {gesture}=pointer
  const {dx,dy}=gesture.move(e.clientX,e.clientY)
  if(gesture.dragged && !gesture.action && !focus) {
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

let angle=yaw,elevation=tilt,zoom=0
function render() {
  const dt=engine.getDeltaTime()/1000
  const reduced=motion.matches
  if(reduced) transport.snap()
  else transport.advance(dt*1000)
  const busy=transport.pending!==null
  if(!busy) {
    focus=desiredFocus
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
  const aspect=engine.getAspectRatio(camera)
  if(narrow!==portrait(aspect)) {
    narrow=portrait(aspect)
    frame=layout(narrow)
  }
  const wide=overview(frame.wide,aspect,angle,elevation)
  const close=focusShot(frame.glass,aspect)
  const target=Vector3.Lerp(wide.target,close.target,zoom)
  const radius=wide.radius+(close.radius-wide.radius)*zoom
  // Interpolate visible height to keep the dolly and lens change in sync.
  camera.fov=narrow ? 2*Math.atan(((1-zoom)*wide.radius*Math.tan(fov/2)
    +zoom*close.radius*Math.tan(close.fov/2))/radius) : fov
  const a=wide.yaw*(1-zoom),b=wide.tilt*(1-zoom)
  camera.position.set(Math.sin(a)*Math.cos(b),Math.sin(b),-Math.cos(a)*Math.cos(b))
  camera.position.scaleInPlace(radius).addInPlace(target)
  camera.setTarget(target)

  sync()
  turn=reduced?0:Math.max(0,turn-dt*3)
  press=reduced?0:Math.max(0,press-dt*4)
  tv.volume.rotation.z=.8-.22*Math.sin(turn*Math.PI)
  player.press(Math.sin(press*Math.PI))
  scene.render()
}
const viewport=window.visualViewport
function resize() {
  if(viewport && viewport.width>0 && viewport.height>0) {
    canvas.style.width=viewport.width+'px'
    canvas.style.height=viewport.height+'px'
    canvas.style.left=viewport.offsetLeft+'px'
    canvas.style.top=viewport.offsetTop+'px'
  }
  engine.resize()
}
window.addEventListener('resize',resize)
window.addEventListener('orientationchange',()=>requestAnimationFrame(resize))
viewport?.addEventListener('resize',resize)
viewport?.addEventListener('scroll',resize)
resize()
engine.runRenderLoop(render)
