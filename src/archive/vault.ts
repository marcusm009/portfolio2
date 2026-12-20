import { Scene } from '@babylonjs/core/scene'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder'
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import type { Material } from '@babylonjs/core/Materials/material'
import { block } from './block'
import { workshop } from './materials'
import { layout, titles } from './layout'

export function vault(scene: Scene) {
    const { material, inscription } = workshop(scene)
    const basalt = material('#515c68')
    const limestone = material('#9b9182')
    const brass = material('#f8b55b',.58,.32)
    const bronze = material('#91613b',.52,.43)
    const iron = material('#36404a',.48,.42)
    const red = material('#c61524',.12,.33)
    const coal = material('#170f13')
    const ember = material('#ff5219',0,.5,2)
    const fire = material('#ffac43',0,.5,3)
    const stones = ['#72757a','#676e77','#818181','#747679','#656971'].map(c=>material(c))
    const ashlar = () => stones[Math.floor(Math.random()*stones.length)]
    const tablets = titles.map((title,i) => {
        const m = block(scene,1.8,2.7,.26,.064,true)
        m.material = inscription(title,i)
        m.name = title
        m.receiveShadows = true
        return m
    })
    const lights = [0,1,2].map(i => {
        const light = new PointLight('lantern',Vector3.Zero(),scene)
        light.diffuse = i === 2 ? new Color3(1,.16,.035) : new Color3(1,.46,.14)
        light.intensity = i === 2 ? 2 : 13
        light.range = i === 2 ? 2 : 6
        return light
    })

    let structure: Mesh[] = []
    function build(stacked: boolean) {
        structure.forEach(m => m.dispose())
        const batches = new Map<Material,Mesh[]>()
        function place(mesh: Mesh, mat: Material,x:number,y:number,z:number) {
            mesh.material = mat
            mesh.position.set(x,y,z)
            if (!batches.has(mat)) batches.set(mat,[])
            batches.get(mat)!.push(mesh)
            return mesh
        }
        function stone(mat:Material,x:number,y:number,z:number,w:number,h:number,d:number,r=.035) {
            return place(block(scene,w,h,d,r),mat,x,y,z)
        }
        function drum(mat:Material,x:number,y:number,z:number,d:number,h:number,top=d) {
            return place(CreateCylinder('drum',{diameterBottom:d,diameterTop:top,height:h,tessellation:48},scene),mat,x,y,z)
        }
        const back = stacked ? 3.55 : 2.7
        const span = stacked ? 3.35 : 5.67
        for (let i=-7;i<=7;i++) for (let j=-7;j<=2;j++)
            stone(ashlar(),1.45*i,-.17,1.45*j,1.439,.34,1.439,.023)
        for (let j=0;j<14;j++) for (let i=-5;i<=5;i++)
            stone(ashlar(),(i+j%2*.5)*2,j*.79+.395,back+Math.random()*.05,1.986,.78,.65)
        for (const side of [-1,1]) {
            const x = side*span
            for (let j=0;j<11;j++)
                drum(ashlar(),x,j*.92+.46,back-1,1.14,.913,1.12)
            for (const y of [.2,.58,4.95,5.3,8.2]) {
                drum(limestone,x,y,back-1,1.42,.25)
                drum(bronze,x,y+.16,back-1,1.24,.065)
            }
            // Suspended lamps in bronze cages on the inner piers.
            const lx = side*(span-.51), ly = stacked ? 4.15 : 3.1, lz = .18
            lights[side===1 ? 0 : 1].position.set(lx,ly,lz-.29)
            drum(bronze,lx,ly+2.7,lz,.037,4.5)
            drum(fire,lx,ly,lz,.31,.68)
            for (const s of [-1,1]) {
                drum(brass,lx,ly+s*.34,lz,.48,.08)
                drum(bronze,lx,ly+s*.45,lz,s>0?.51:.1,.18,s>0?.1:.51)
                for (const t of [-1,1]) drum(iron,lx+s*.135,ly,lz+t*.135,.03,.65)
            }
        }
        const plan = layout(stacked ? .5 : 1.5)
        for (const {x,y,z} of plan.tablets) {
            const base = y-1.35
            stone(basalt,x,base/2,z,1.84,base,1.08)
            stone(limestone,x,.12,z,2.12,.24,1.4)
            stone(bronze,x,base-.26,z,1.95,.08,1.21)
            stone(limestone,x,base-.11,z,2.1,.22,1.36)
            if (stacked && y<3) continue
            const spring = y+.66
            for (const s of [-1,1])
                stone(limestone,x+s*1.115,spring/2,back-.46,.17,spring,.36)
            for (let i=0;i<17;i++) {
                const a=(i+.5)*Math.PI/17
                stone(i===8 ? limestone : ashlar(),x+1.115*Math.cos(a),spring+1.115*Math.sin(a),
                    back-.47,i===8?.44:.29,.201,i===8?.52:.39,.014).rotation.z=a
            }
        }
        delivery(stacked ? 1.13 : 1.41,-1.38)
        function delivery(offset:number,z:number) {
            const x=-offset
            stone(basalt,x,.49,z,1.97,.91,1.23,.07)
            stone(iron,x,.87,z,2.02,.085,1.29)
            stone(basalt,x,1.055,z,2.04,.31,1.3,.09)
            for (const y of [.112,.925,1.18]) stone(bronze,x,y,z,2.06,.062,1.31,.02)
            for (const s of [-1,1]) {
                const strap=x+s*.697
                stone(bronze,strap,.63,z,.177,1.23,1.345)
                for (const edge of [-1,1]) stone(brass,strap+edge*.073,.63,z,.02,1.25,1.36,.008)
                for (const y of [.19,.76,1.08]) drum(brass,strap,y,z-.681,.076,.039).rotation.x=Math.PI/2
            }
            stone(iron,x,.81,z-.667,.24,.73,.09)
            function seal(cx:number,cy:number,cz:number,scale:number) {
                drum(brass,cx,cy,cz,.68*scale,.08).rotation.x=Math.PI/2
                drum(red,cx,cy,cz-.046,.61*scale,.085).rotation.x=Math.PI/2
                place(CreateTorus('wax',{diameter:.53*scale,thickness:.033*scale,tessellation:48},scene),
                    red,cx,cy,cz-.09).rotation.x=Math.PI/2
                for (const s of [-1,1]) {
                    stone(brass,cx,cy+s*.118*scale,cz-.1,.375*scale,.024*scale,.025)
                    stone(brass,cx+s*.18*scale,cy,cz-.1,.022*scale,.24*scale,.025)
                    stone(brass,cx+s*.09*scale,cy+.044*scale,cz-.1,.24*scale,.024*scale,.025).rotation.z=s*.66
                }
            }
            seal(x,.703,z-.732,1)
            stone(basalt,offset,.31,z,2.14,.62,1.66,.06)
            stone(coal,offset,.632,z,1.94,.025,1.44)
            for (const s of [-1,1]) {
                stone(limestone,offset,.749,z+s*.75,2.15,.275,.183)
                stone(limestone,offset+s*.98,.749,z,.19,.275,1.33)
                stone(ember,offset,.692,z+s*.628,1.81,.062,.072)
                stone(ember,offset+s*.856,.692,z,.072,.062,1.26)
                stone(brass,offset,.89,z+s*.75,2.02,.02,.032)
            }
            const plaque=place(block(scene,1.88,.47,.086,.024,true),label,offset,.342,z-.854)
            plaque.name='Recruiter'
            seal(offset,1.01,z+.58,.7)
            lights[2].position.set(offset,1.06,z)
        }
        structure = Array.from(batches.values(), group => {
            const mesh = Mesh.MergeMeshes(group,true,true)!
            mesh.isPickable = false
            mesh.receiveShadows = true
            mesh.freezeWorldMatrix()
            return mesh
        })
        return structure
    }
    const label = inscription('RECRUITER')
    return { tablets, build }
}
