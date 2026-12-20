import { Color3 } from '@babylonjs/core/Maths/math.color'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import type { Scene } from '@babylonjs/core/scene'

export function finishes(scene: Scene) {
    function surface(name: string, hex: string, shine: number, grain = 'steel') {
        const m = new StandardMaterial(name, scene)
        const t = new DynamicTexture(name, 512, scene, true)
        const c = t.getContext()
        c.fillStyle = hex
        c.fillRect(0, 0, 512, 512)
        const image = c.getImageData(0, 0, 512, 512)
        for (let y = 0; y < 512; y++) {
            const streak = (Math.random() - .5) * 18
            for (let x = 0; x < 512; x++) {
                const ring = y + 5 * Math.sin(x / 59 + y / 22) + 2 * Math.sin(x / 31)
                const noise = (Math.random() - .5) * (grain === 'stone' ? 47 : 17)
                const value = noise + (grain === 'stone' ? 0 : grain === 'wood'
                    ? streak + 12 * Math.sin(ring * .7) + 8 * Math.cos(ring * 2) : streak)
                for (let k = 0; k < 3; k++) image.data[4 * (512 * y + x) + k] += value
            }
        }
        c.putImageData(image, 0, 0)
        t.update()
        m.diffuseTexture = t
        m.specularColor = new Color3(shine, shine, shine)
        m.specularPower = 48
        m.maxSimultaneousLights = 6
        return m
    }

    function stamp(text: string, bg = '#19252b', ink = '#ffda90') {
        const m = new StandardMaterial(text, scene)
        const t = new DynamicTexture(text, { width: 1024, height: 256 }, scene, true)
        const c = t.getContext() as CanvasRenderingContext2D
        c.fillStyle = bg
        c.fillRect(0, 0, 1024, 256)
        c.strokeStyle = ink
        c.lineWidth = 5
        c.strokeRect(14, 14, 996, 228)
        c.font = '900 156px sans-serif'
        c.textAlign = 'center'
        c.fillStyle = '#080b10'
        c.fillText(text, 512, 192, 900)
        c.fillStyle = ink
        c.fillText(text, 512, 186, 900)
        t.update()
        m.diffuseTexture = t
        m.emissiveColor = new Color3(.33, .3, .27)
        m.specularColor = Color3.Black()
        return m
    }
    const bulb = new StandardMaterial('filament', scene)
    bulb.emissiveColor = new Color3(1, .87, .57)
    return {
        stamp, bulb,
        iron: surface('gunmetal', '#30414a', .34),
        steel: surface('brushed steel', '#869397', .75),
        brass: surface('brass', '#cd9145', .6),
        wood: surface('oak', '#995c36', .11, 'wood'),
        wall: surface('concrete', '#444e53', .05, 'stone'),
        panel: surface('satin enamel', '#c2bbab', .09, 'stone'),
        dark: surface('blackened steel', '#141e24', .18),
        red: surface('oxide', '#bc3022', .24),
    }
}
