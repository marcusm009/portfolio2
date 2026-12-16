// Each contact specifies onset (seconds), body resonance (Hz), relative
// force, decay length (seconds) and surface grit.
type Contact = [number, number, number, number, number];
const contacts = {
    tap: [[0, 238, .64, .09, .55]],
    roll: [[0, 163, .48, .13, 1.35], [.079, 96, 1, .23, .48]],
    face: [[0, 135, .7, .25, 1.2], [.12, 177, .63, .16, .5]],
    complete: [[0, 112, .85, .23, .9], [.13, 73, 1, .42, .5],
        [.15, 110, .32, 1.15, .05], [.15, 147, .24, 1.1, .05]],
    unlock: [[.32, 267, .7, .11, .85], [.39, 146, .86, .21, .52]],
    crack: [[0, 353, .76, .065, 1.65], [.034, 227, .6, .095, 1.6], [.098, 409, .32, .11, 2]],
    light: [[0, 285, .64, .1, .72], [.038, 212, .37, .08, .6]],
    heavy: [[0, 180, .72, .12, .85], [.058, 86, 1, .28, .45]],
    extend: [[.1, 124, .42, .42, 2], [.205, 173, .44, .15, 1], [.33, 109, .86, .21, .6]],
    retract: [[.1, 191, .69, .14, .8], [.15, 119, .48, .48, 2], [.41, 143, .58, .13, .7]],
    split: [[0, 216, .82, .12, 1.5], [.066, 144, .64, .19, .8], [.145, 161, .56, .18, .85]],
    merge: [[0, 152, .42, .26, 1.8], [.04, 171, .38, .21, 1.6], [.15, 101, 1, .24, .5]],
    swap: [[0, 196, .48, .11, .8], [.057, 154, .61, .14, .7]],
    fall: [[0, 135, .59, .21, 1.4], [.066, 82, .32, .56, 2.5], [.18, 212, .19, .19, 1.9]],
    thud: [[0, 77, 1, .34, .75], [.095, 133, .39, .17, .9]],
    reset: [[0, 112, .49, .36, 2], [.19, 132, .8, .22, .8]],
    intro: [[0, 81, .76, .65, .61], [.17, 123, .52, .41, .83], [.29, 104, .77, .45, .62]],
    open: [[0, 198, .56, .09, .7], [.05, 139, .42, .24, 1.6]],
    close: [[0, 148, .36, .19, 1.5], [.09, 117, .72, .16, .54]],
    tick: [[0, 311, .39, .06, .89]],
    select: [[0, 249, .51, .075, .68], [.042, 165, .66, .14, .61]],
} satisfies Record<string, Contact[]>;
export type Cue = keyof typeof contacts;

export function impact(ctx: BaseAudioContext, cue: Cue, variant: number) {
    const rate = 24000;
    const hits = contacts[cue];
    const length = Math.max(...hits.map(([at,,, duration]) => at + duration));
    const buffer = ctx.createBuffer(1, Math.ceil(rate * length), rate);
    const data = buffer.getChannelData(0);
    let seed = 71 + variant;
    for (const [at, hz, force, duration, grit] of hits) {
        const start = Math.round(at * rate);
        let low = 0, mid = 0;
        for (let i = 0; i < Math.round(duration * rate); i++) {
            // Subtract two low passes for a band of coarse friction noise.
            seed = Math.imul(1664525, seed) + 1013904223 | 0;
            mid += .55 * (seed / 2147483648 - mid);
            low += .09 * (mid - low);
            const t = i / rate;
            const phase = t * 2 * Math.PI * hz * [1, .957, 1.035, .982][variant];
            const decay = Math.exp(-5.6 * t / duration);
            const body = Math.sin(phase) + .48 * Math.sin(phase * 2.37)
                + decay * (.34 * Math.sin(phase * 3.81) + .22 * Math.sin(phase * 6.16));
            const scrape = (mid - low) * grit * (1 + .32 * Math.sin(t * 153));
            const edge = Math.min(1, t * 1100, (duration - t) * 500);
            data[start + i] += .017 * force * edge * (body * decay + scrape * decay ** .72);
        }
    }
    return buffer;
}
