import { Color3, Scene, StandardMaterial } from './babylon';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';

export function finishes(scene: Scene) {
    let seed = 83;
    const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    function material(name: string, color: string, shine = .08) {
        const m = new StandardMaterial(name, scene);
        m.diffuseColor = Color3.FromHexString(color);
        m.specularColor = new Color3(shine, shine * .9, shine * .75);
        m.specularPower = 36;
        return m;
    }

    function grain(name: string, color: string, wood = false) {
        const m = material(name, color, wood ? .19 : .045);
        const size = 512;
        const t = new DynamicTexture(name, size, scene, true);
        const ctx = t.getContext() as CanvasRenderingContext2D;
        const pixels = ctx.createImageData(size, size);
        for (let y = 0; y < size; y++) {
            const band = random() * 14;
            for (let x = 0; x < size; x++) {
                const u = x * Math.PI * 2 / size;
                const v = y + 4 * Math.sin(u + y / 65) + 1.3 * Math.sin(3 * u + y / 23);
                const rings = Math.sin(.34 * v + 2 * Math.sin(.07 * v));
                const light = wood
                    ? 205 + band + rings * 15 + Math.sin(v * 2) * 7 + random() * 20
                    : 222 + random() * 33;
                const i = 4 * (size * y + x);
                pixels.data[i] = pixels.data[i+1] = pixels.data[i+2] = light;
                pixels.data[i+3] = 255;
            }
        }
        ctx.putImageData(pixels, 0, 0);
        t.update();
        m.diffuseTexture = t;
        return m;
    }

    function ink(text: string, ratio: number, color: string, font: string) {
        const m = material(text, '#ffffff', 0);
        const width = 1024;
        const height = Math.round(width / ratio);
        const t = new DynamicTexture(text, { width, height }, scene, true);
        const ctx = t.getContext() as CanvasRenderingContext2D;
        ctx.font = font.replace('SIZE', String(Math.floor(height * .78)));
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, width / 2, height * .53, width * .97);
        t.hasAlpha = true;
        t.update();
        m.diffuseTexture = t;
        m.useAlphaFromDiffuseTexture = true;
        m.transparencyMode = StandardMaterial.MATERIAL_ALPHATEST;
        return m;
    }
    return { material, grain, ink };
}
