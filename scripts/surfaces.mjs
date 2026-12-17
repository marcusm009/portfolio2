// Run from the project root. Use Chromium's canvas encoder for WebP.
import { chromium } from 'playwright';
import { writeFile } from 'node:fs/promises';

const browser = await chromium.launch();
try {
    const page = await browser.newPage();
    const maps = await page.evaluate(() => {
        let seed = 75643;
        const noise = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 2**31 - 1;
        const mix = (a, b, t) => a + (b - a) * t*t*(3 - 2*t);
        function field(n) {
            const grid = Array.from({ length: (n+1)**2 }, noise);
            return (u, v) => {
                const x = u*n, y = v*n;
                const i = Math.floor(y)*(n+1) + Math.floor(x);
                const row = j => mix(grid[j], grid[j+1], x%1);
                return mix(row(i), row(i+n+1), y%1);
            };
        }
        const output = {};
        function paint(name, size, sample) {
            const canvas = document.createElement('canvas');
            canvas.width = canvas.height = size;
            const ctx = canvas.getContext('2d');
            const pixels = ctx.createImageData(size, size);
            for (let i = 0; i < size*size; i++) {
                const value = sample(i%size / size, Math.floor(i/size) / size);
                pixels.data.set([value, value, value, 255], i*4);
            }
            ctx.putImageData(pixels, 0, 0);
            output[name] = canvas.toDataURL('image/webp', .86).split(',')[1];
        }
        const brush = field(512);
        function steel(x, y) {
            return 115 + 45*Math.exp(-12*(x + .45*y - .64)**2) + 27*brush(x/8,y) + 14*noise();
        }
        const grain = [];
        paint('steel-lit', 512, (x,y) => {
            const tone = steel(x,y);
            grain.push(tone);
            return tone;
        });
        // Precompose the same finish on white for Babylon's diffuse multiplier.
        paint('steel', 512, (x,y) => .88*255 + .12*grain[y*512*512 + x*512]);
        for (let cut = 0; cut < 6; cut++) {
            const fields = [3,7,15,31,63,127].map(field);
            const slope = noise(), base = 191 + noise()*5;
            paint('slate-' + cut, 256, (x,y) => {
                const [cloud, warp, patch, grit, fine, dust] = fields.map(f => f(x,y));
                const vein = Math.abs(y - .5 + slope*(x-.5) + .13*cloud + .05*warp + .015*patch);
                return base + 15*cloud + 12*warp + 11*patch + 10*grit + 10*fine + 9*dust
                    + 19*noise() - 14*Math.exp(-vein*70);
            });
        }
        return output;
    });
    for (const [name, data] of Object.entries(maps)) {
        await writeFile('src/textures/' + name + '.webp', Buffer.from(data, 'base64'));
    }
} finally {
    await browser.close();
}
