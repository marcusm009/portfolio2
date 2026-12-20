import '@babylonjs/core/Culling/ray'
import { Engine } from '@babylonjs/core/Engines/engine'
import { Scene } from '@babylonjs/core/scene'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Vector3, Quaternion } from '@babylonjs/core/Maths/math.vector'
import { advance, clamp, fov, layout } from './layout'
import { workshop } from './workshop'

const canvas = document.querySelector('canvas')!
const engine = new Engine(canvas, true)
const scene = new Scene(engine)
scene.skipPointerMovePicking = true
const camera = new ArcRotateCamera('dispatch', -1.36, 1.08, 10, Vector3.Zero(), scene)
camera.fov = fov
camera.minZ = .08
const { pendants, plates, numbers, lift, upper, track } = workshop(scene)
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
let frame = layout(1)
function resize() {
    engine.setHardwareScalingLevel(1 / Math.min(devicePixelRatio, 2))
    engine.resize()
    frame = layout(canvas.clientWidth / canvas.clientHeight)
    camera.setTarget(new Vector3(frame.center, frame.height, 0), false, false, true)
    pendants.position.y = frame.columns === 2 ? 1.65 : 0
    camera.radius = frame.radius
    track.position.x = frame.line
    lift.position.x = frame.rack - (frame.columns === 4 ? 1.64 : 0)
    upper.position.set(frame.columns === 4 ? 3.28 : 0, frame.columns === 4 ? 0 : 2.68, 0)
    numbers.forEach((tag,i) => {
        const {x,y} = frame.slot(i)
        tag.position.set(x-lift.position.x,y-1.3,0)
    })
}
resize()
window.addEventListener('resize', resize)

let desired = -1
let selected = -1
let progress = 0
function select(index: number) {
    desired = index === desired ? -1 : index
}
window.addEventListener('keydown', e => {
    if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') desired = -1
    if (/^[1-4]$/.test(e.key)) select(Number(e.key)-1)
})

let yaw = camera.alpha
let tilt = camera.beta
let drag: { id: number, x: number, y: number, yaw: number, tilt: number, moved: boolean } | undefined
canvas.onpointerdown = e => {
    if (drag || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { id:e.pointerId, x:e.clientX, y:e.clientY, yaw, tilt, moved:false }
}
canvas.onpointermove = e => {
    if (!drag || drag.id !== e.pointerId) return
    const dx = e.clientX-drag.x
    const dy = e.clientY-drag.y
    if (Math.hypot(dx,dy) > 6) drag.moved = true
    if (!drag.moved) return
    yaw = clamp(drag.yaw - dx*.003, -1.86, -1.23)
    tilt = clamp(drag.tilt - dy*.003, 1.04, 1.37)
}
canvas.onlostpointercapture = () => { drag = undefined }
canvas.onpointerup = e => {
    if (!drag || drag.id !== e.pointerId) return
    if (!drag.moved) {
        const hit = scene.pick(e.clientX,e.clientY).pickedMesh
        select(hit?.metadata ?? -1)
    }
    drag = undefined
}

engine.runRenderLoop(() => {
    const dt = Math.min(.05, engine.getDeltaTime()/1000)
    const damping = reduced.matches ? 1 : 1-Math.exp(-12*dt)
    camera.alpha += (yaw-camera.alpha)*damping
    camera.beta += (tilt-camera.beta)*damping
    camera.getViewMatrix(true)
    const forward = camera.target.subtract(camera.position).normalize()
    const end = camera.position.add(forward.scale(frame.reading))
    // Keep local Y perpendicular to the view direction, even during orbit.
    const right = Vector3.Cross(Vector3.Up(),forward).normalize()
    const facing = Quaternion.FromLookDirectionLH(forward.scale(-1), Vector3.Cross(forward,right))

    if (progress === 0 || reduced.matches) selected = desired
    progress = advance(progress, selected === desired && selected >= 0 ? 1 : 0, dt, reduced.matches)
    const t = progress*progress*(3-2*progress)
    lift.position.y = -6*t
    plates.forEach((plate,i) => {
        const {x,y} = frame.slot(i)
        const active = i === selected
        plate.position.set(x,y,active ? -Math.min(1, t*5)*.6 : 0)
        plate.rotationQuaternion = Quaternion.Identity()
        if (active) {
            Vector3.LerpToRef(plate.position,end,t,plate.position)
            Quaternion.SlerpToRef(Quaternion.Identity(),facing,t,plate.rotationQuaternion)
        } else {
            plate.position.y += lift.position.y
        }
    })
    scene.render()
})
