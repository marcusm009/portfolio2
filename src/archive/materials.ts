import { Texture } from "@babylonjs/core/Materials/Textures/texture"
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { PBRMaterial } from '@babylonjs/core/Materials/PBR/pbrMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import type { Scene } from '@babylonjs/core/scene'

export function workshop(scene: Scene) {
    const size = 512
    function texture(name: string, height = size) {
        const map = new DynamicTexture(name, { width: size, height }, scene, true)
        return { map, ctx: map.getContext() as CanvasRenderingContext2D }
    }

    // Tileable value noise from broad mineral clouds down to individual pits.
    const grain = texture('limestone')
    const bump = texture('pores')
    for (const { map } of [grain,bump]) map.wrapU = map.wrapV = Texture.WRAP_ADDRESSMODE
    const field = new Float32Array(size*size)
    for (let count = 4; count <= size; count *= 2) {
        const grid = Float32Array.from({ length: count*count }, () => Math.random()-.5)
        const sample = (x:number,y:number) => grid[(y%count)*count + x%count]
        for (let i = 0; i < field.length; i++) {
            const x = i%size * count/size, y = Math.floor(i/size)*count/size
            const a = Math.floor(x), b = Math.floor(y)
            const row = (j:number) => sample(a,j)*(1-x+a)+sample(a+1,j)*(x-a)
            field[i] += (row(b)*(1-y+b)+row(b+1)*(y-b)) * (count === size ? 32 : 65/count**.32)
        }
    }
    const rock = grain.ctx.createImageData(size,size)
    const normal = bump.ctx.createImageData(size,size)
    field.forEach((value,i) => {
        const shade = 201+value-(value < -37 ? 34 : 0)
        rock.data.set([shade,shade,shade,255], i*4)
        const dx = field[i%size === size-1 ? i-size+1 : i+1]-value
        const dy = field[(i+size)%field.length]-value
        normal.data.set([128-dx*1.7,128+dy*1.7,248,255], i*4)
    })
    grain.ctx.putImageData(rock,0,0)
    bump.ctx.putImageData(normal,0,0)
    grain.map.update()
    bump.map.update()
    bump.map.level = .55

    function material(color: string, metallic = 0, roughness = .84, glow = 0) {
        const mat = new PBRMaterial(color, scene)
        mat.albedoColor = Color3.FromHexString(color)
        mat.metallic = metallic
        mat.maxSimultaneousLights = 5
        mat.roughness = roughness
        if (glow) mat.emissiveColor = mat.albedoColor.scale(glow)
        else {
            mat.albedoTexture = grain.map
            mat.bumpTexture = bump.map
        }
        return mat
    }

    function inscription(title: string, index?: number) {
        const tablet = index !== undefined
        const h = tablet ? 768 : 128
        const { ctx, map } = texture(title,h)
        ctx.drawImage(grain.ctx.canvas,0,0,size,h)
        ctx.textAlign = 'center'
        ctx.textBaseline = 'middle'
        const ink = '#392f28'
        const highlight = '#fff1cb'
        function cut(draw: () => void) {
            for (const offset of [3,0]) {
                ctx.save()
                ctx.translate(0,offset)
                ctx.fillStyle = ctx.strokeStyle = offset ? highlight : ink
                draw()
                ctx.restore()
            }
        }
        cut(() => {
            ctx.lineWidth = 4
            ctx.strokeRect(23,23,466,h-46)
            ctx.font = tablet ? 'bold 68px Georgia, serif' : 'bold 59px Georgia, serif'
            ctx.fillText(title,256,tablet ? 146 : 66,420)
            if (!tablet) return
            ctx.lineWidth = 1.6
            ctx.strokeRect(32,32,448,h-64)
            ctx.font = 'bold 34px Georgia, serif'
            ctx.fillText(['I','II','III','IV'][index],256,77)
            for (const x of [69,301]) ctx.fillRect(x,211,142,3)
            for (const y of [212,700]) {
                ctx.beginPath()
                for (let i=0;i<16;i++) {
                    const r = i%2 ? 7 : i%4 ? 14 : 26
                    ctx.lineTo(256+Math.cos(i*Math.PI/8)*r,y+Math.sin(i*Math.PI/8)*r)
                }
                ctx.fill()
            }
        })
        map.update()
        const mat = material('#ffe7bf',0,.74)
        mat.albedoTexture = map
        return mat
    }
    return { material, inscription }
}
