import "@babylonjs/core/Meshes/instancedMesh"
import { GlowLayer } from "@babylonjs/core/Layers/glowLayer"
import '@babylonjs/core/Culling/ray'
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator'
import { layout, fov, orbit } from './layout'
import { vault } from './vault'

const canvas = document.querySelector('canvas')!
const engine = new Engine(canvas,true)
const scene = new Scene(engine)
const glow = new GlowLayer("lantern light",scene,{ mainTextureRatio: .375, blurKernelSize: 42 })
glow.intensity = .64
const camera = new FreeCamera('archive',new Vector3(0,4,-12),scene)
camera.fov = fov
camera.minZ = .1
camera.maxZ = 120
scene.clearColor = new Color4(.045,.061,.095,1)
scene.fogMode = Scene.FOGMODE_LINEAR
scene.fogColor = new Color3(.075,.106,.16)
const sky = new HemisphericLight('vault',Vector3.Up(),scene)
sky.diffuse = new Color3(.6,.76,1)
sky.groundColor = new Color3(.26,.32,.46)
sky.intensity = .8
const sun = new DirectionalLight('oculus',new Vector3(.52,-1,.58),scene)
sun.position.set(-8,17,-9)
sun.diffuse = new Color3(1,.87,.68)
sun.intensity = 2.35
sun.shadowMinZ = 1
sun.shadowMaxZ = 40
sun.shadowFrustumSize = 18
const shadows = new ShadowGenerator(2048,sun)
shadows.usePercentageCloserFiltering = true
shadows.bias = .0004
shadows.normalBias = .018
shadows.setDarkness(.23)

const { tablets, build } = vault(scene)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let plan = layout(innerWidth/innerHeight)
let aim = orbit(0,.219,plan.stacked)
let yaw = aim.yaw, elevation = aim.elevation
let active = -1
let progress = 0
let returning = false
function resize(initial = false) {
    engine.setHardwareScalingLevel(1/Math.min(devicePixelRatio,1.65))
    engine.resize()
    const next = layout(canvas.clientWidth/canvas.clientHeight)
    if (initial || next.stacked !== plan.stacked) {
        const objects = build(next.stacked)
        shadows.getShadowMap()!.renderList = [...objects,...tablets]
        aim = orbit(aim.yaw,aim.elevation,next.stacked)
    }
    plan = next
}
resize(true)
window.addEventListener('resize',()=>resize())

function select(index:number) {
    if (index < 0) {
        returning = active >= 0
        return
    }
    returning = false
    active = index
}
window.addEventListener('keydown', e => {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    if (/^[1-4]$/.test(e.key)) select(Number(e.key)-1)
    if (e.key === 'Escape') select(-1)
})
let drag: { id:number, x:number, y:number, moved:boolean, start:typeof aim } | undefined
canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,start:aim }
}
canvas.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId) return
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y
    if (Math.hypot(dx,dy)>5) drag.moved=true
    if (drag.moved && active<0)
        aim=orbit(drag.start.yaw-dx*.003,drag.start.elevation+dy*.002,plan.stacked)
}
canvas.onlostpointercapture = () => { drag=undefined }
canvas.onpointerup = e => {
    if (!drag || drag.id !== e.pointerId) return
    const tap = !drag.moved && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<=5
    drag=undefined
    if (!tap) return
    const hit = scene.pick(e.clientX,e.clientY)?.pickedMesh
    select(tablets.findIndex(t=>t===hit))
}

engine.runRenderLoop(()=>{
    const dt = Math.min(.05,engine.getDeltaTime()/1000)
    const damping = reduced.matches ? 1 : 1-Math.exp(-12*dt)
    yaw += (aim.yaw-yaw)*damping
    elevation += (aim.elevation-elevation)*damping
    const step = reduced.matches ? 1 : dt/.72
    progress = Math.min(1,Math.max(0,progress+(returning || active<0 ? -step : step)))
    if (returning && progress===0) active=-1
    const t = progress*progress*(3-2*progress)
    const reading = new Vector3(0,2.66,-3.3)
    tablets.forEach((mesh,i)=>{
        mesh.setEnabled(active<0 || i===active)
        const {x,y,z}=plan.tablets[i]
        mesh.position.set(x,y,z)
        if (active===i) {
            // Clear the lip of the plinth before moving across the aisle.
            mesh.position.x *= 1-t*t
            mesh.position.y += (reading.y-y)*t + .26*Math.sin(t*Math.PI)
            mesh.position.z += (reading.z-z)*(2*t-t*t)
        }
    })
    const target = Vector3.Lerp(new Vector3(0,plan.center,0),reading,t)
    const pitch = elevation*(1-t), angle=yaw*(1-t)
    const distance = plan.distance*(1-t)+plan.reading*t
    camera.position.copyFrom(target).addInPlace(new Vector3(
        Math.sin(angle)*Math.cos(pitch),Math.sin(pitch),-Math.cos(angle)*Math.cos(pitch)
    ).scale(distance))
    camera.setTarget(target)
    scene.fogStart = distance-3
    scene.fogEnd = distance+14-t*9
    scene.render()
})
