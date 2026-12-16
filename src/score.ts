// "Red Shale" — 40 bars in D minor, 4/4 at 75 bpm.
// Pitch numbers are MIDI notes, with the lowest voice played by the bass.
const chords = {
    d: [38, 53, 57, 64], b: [34, 53, 57, 62], f: [41, 52, 57, 60],
    c: [36, 52, 55, 62], g: [43, 50, 58, 65], a: [33, 52, 55, 62],
    e: [40, 55, 58, 62], l: [36, 53, 57, 64],
};
type Bar = [keyof typeof chords, ...number[]];
// Each row is a four-bar phrase. Zero leaves space for the previous note.
const score: Bar[][] = [
    [['d',69,0,65], ['b',64,62], ['f',60,0,64], ['c',67]],
    [['d',69,72,0,65], ['g',67,0,62], ['b',65,64], ['a',62,0,60]],
    [['b',62,65,69], ['c',67,0,64], ['d',65,0,72,69], ['d',64]],
    [['g',70,69,67], ['l',65,0,64], ['e',62,67], ['a',64,0,69]],
    [['f',72,0,69,67], ['c',64,67], ['g',70,69,0,65], ['b',62,0,65]],
    [['d',76,0,72], ['l',69,67,65], ['b',64,0,62,65], ['c',67,64]],
    [['g',62], ['e',0,0,58], ['b',57,0,53], ['a',52]],
    [['d',57,0,65], ['c',64,62], ['b',0,65,69], ['a',67,0,64]],
    [['d',69,0,65,64], ['b',62,0,69], ['f',72,69,64], ['c',67,0,62]],
    [['g',70,0,65], ['b',69,65], ['a',64,0,67], ['a',62,0,0,64]],
];

const rate = 16000;
const beat = rate * .8;
let recording: AudioBuffer | undefined;

export function soundtrack(ctx: BaseAudioContext) {
    if (recording) return recording;
    const buffer = ctx.createBuffer(1, score.length * 16 * beat, rate);
    const track = buffer.getChannelData(0);
    const samples = new Map<string, Float32Array>();

    // A shared sine table keeps synthesis off the expensive trig path
    // during the first gesture. The mask wraps fractional cycles.
    const sine = Float32Array.from({ length: 16384 }, (_, i) => Math.sin(i * 2 * Math.PI / 16384));
    const wave = (phase: number) => sine[phase & 16383];

    // Reuse each pitched sample across the arrangement. A dull felt strike
    // loses its upper partials faster than its fundamental.
    function note(at: number, pitch: number, level: number, sustained = false) {
        if (!pitch) return;
        const key = pitch + '/' + sustained;
        let sample = samples.get(key);
        if (!sample) {
            sample = new Float32Array(rate * (sustained ? 5 : 3));
            const step = sine.length * 440 * 2 ** ((pitch - 69) / 12) / rate;
            const release = Math.exp(-(sustained ? .64 : 1.85) / rate);
            let decay = 1;
            for (let i = 0; i < sample.length; i++, decay *= release) {
                const t = i / rate, phase = i * step;
                const attack = Math.min(1, t / (sustained ? .48 : .012));
                const body = wave(phase) + .32 * wave(phase * 2.002);
                const color = sustained ? .48 * wave(phase * 1.004)
                    : decay * (.23 * wave(phase * 3.01) + .09 * wave(phase * 5.06));
                sample[i] = (body + color) * attack * decay * Math.min(1, (sample.length - i) / rate * 2);
            }
            samples.set(key, sample);
        }
        // Mix releases and echoes modulo the exact phrase length.
        const start = Math.round(at * beat);
        const offset = start % track.length;
        const end = Math.min(sample.length, track.length - offset);
        for (let i = 0; i < end; i++) track[offset + i] += sample[i] * level;
        for (let i = end; i < sample.length; i++) track[i - end] += sample[i] * level;
    }

    score.forEach((phrase, section) => phrase.forEach(([chord, ...melody], bar) => {
        const at = section * 16 + bar * 4;
        const [bass, ...harmony] = chords[chord];
        note(at, bass, .00165, true);
        harmony.forEach((pitch, i) => note(at + i * .055, pitch, .00095, true));
        const rhythm = section >= 2 && section <= 5 ? [0, .75, 2, 2.75] : [0, 1.5, 2.5, 3.5];
        melody.forEach((pitch, i) => {
            note(at + rhythm[i], pitch, i ? .0022 : .0028);
            note(at + rhythm[i] + .75, pitch, .00052);
        });
        if (section === 6 || at === 156) return;
        note(at, bass + 12, .0016);
        note(at + 1.5, harmony[1], .001);
        note(at + 2, bass, .0013);
        if (section >= 2 && section <= 5) {
            note(at + .5, harmony[0], .00085);
            note(at + 3.5, harmony[2], .0011);
        }
    }));
    recording = buffer;
    return buffer;
}
