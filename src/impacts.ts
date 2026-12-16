type Contact = [onset: number, stoneHz: number, force: number, duration: number, metal: number];
const contacts = {
    tap: [[0, 238, .64, .075, .85]],
    roll: [[0, 148, .28, .115, 1.15], [.128, 88, .85, .28, 1]],
    face: [[0, 135, .62, .18, .7], [.12, 177, .66, .17, 1.1]],
    complete: [[0, 112, .68, .19, .8], [.15, 73, .89, .46, 1.24]],
    unlock: [[.32, 267, .6, .09, 1.2], [.39, 146, .84, .22, 1]],
    crack: [[0, 353, .88, .048, 1.4], [.034, 227, .56, .062, 1.3], [.098, 409, .32, .08, 1.2]],
    light: [[0, 285, .6, .085, 1], [.038, 212, .34, .07, .9]],
    heavy: [[0, 180, .64, .1, 1], [.058, 86, 1, .24, .7]],
    extend: [[.1, 124, .38, .13, .75], [.205, 173, .46, .14, 1], [.33, 109, .86, .21, 1]],
    retract: [[.1, 191, .69, .14, 1], [.15, 119, .42, .16, .85], [.41, 143, .58, .12, .7]],
    split: [[0, 216, .78, .1, 1.2], [.066, 144, .62, .16, .9], [.145, 181, .54, .16, 1]],
    merge: [[0, 152, .42, .15, 1], [.04, 171, .38, .12, 1], [.15, 101, 1, .24, .87]],
    swap: [[0, 196, .45, .09, 1], [.057, 154, .61, .13, .9]],
    fall: [[0, 159, .52, .14, 1], [.135, 111, .68, .19, 1.15],
        [.33, 69, 1, .32, .85], [.415, 142, .31, .12, 1]],
    thud: [[0, 77, 1, .31, .55], [.095, 133, .32, .14, .8]],
    reset: [[0, 112, .47, .21, .65], [.19, 132, .78, .2, 1]],
    intro: [[0, 81, .76, .34, .7], [.17, 123, .52, .24, .9], [.29, 104, .77, .37, 1]],
    open: [[0, 198, .54, .085, 1], [.05, 139, .42, .19, .9]],
    close: [[0, 148, .36, .12, .9], [.09, 117, .72, .15, .65]],
    tick: [[0, 311, .48, .052, 1.1]],
    select: [[0, 249, .48, .07, 1], [.042, 165, .66, .13, .9]],
} satisfies Record<string, Contact[]>;
export type Cue = keyof typeof contacts;

// Frequency ratio, amplitude, time to decay by 60 dB as a fraction of the hit.
const stone = [[1, 1, 1], [1.68, -.55, .79], [2.83, .4, .58]];
// Closely spaced low modes beat briefly. The upper modes die away into the body.
const steel = [
    [1, .36, .88], [1.083, -.32, .81], [1.71, .31, .68], [2.64, .29, .52],
    [4.19, -.26, .37], [6.37, .25, .24], [9.53, -.24, .14], [14.28, .21, .08],
];

export function impact(ctx: BaseAudioContext, cue: Cue, variant: number) {
    const rate = 48000;
    const hits = contacts[cue];
    const length = Math.max(...hits.map(([at,,, duration]) => at + duration));
    const buffer = ctx.createBuffer(1, Math.ceil(rate * length), rate);
    const data = buffer.getChannelData(0);
    const pitch = [1, .976, 1.014, .987][variant];
    for (const [at, hz, force, duration, metal] of hits) {
        const start = Math.round(at * rate);
        const frames = Math.round(duration * rate);
        function resonate(modes: number[][], base: number, gain: number, attack: number) {
            for (const [ratio, amplitude, decay] of modes) {
                const step = 2 * Math.PI * base * pitch * ratio / rate;
                const damping = Math.pow(.001, 1 / (frames * decay));
                let level = .016 * force * gain * amplitude;
                for (let i = 0; i < frames; i++) {
                    const edge = Math.min(1, i / (rate * attack), (frames - i) / (rate * .002));
                    data[start + i] += level * edge * Math.sin(i * step);
                    level *= damping;
                }
            }
        }
        // The sharp edge speaks before the load builds up in the slab.
        resonate(stone, hz, 1, .0025);
        resonate(steel, 420 + hz * 1.25, metal, .00012);
    }
    return buffer;
}
