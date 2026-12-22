const rate = 48000, tau = 2 * Math.PI;
type Sample = (seconds: number, progress: number) => number;
type Voice = (variant: number) => Sample;

// Seeded white noise through a tunable band-pass biquad.
function wind(seed: number) {
    let x2 = 0, x1 = 0, y2 = 0, y1 = 0;
    return (hz: number, q: number) => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const x = seed / 2147483648 - 1;
        const w = tau * hz / rate, a = Math.sin(w) / (2*q);
        const y = (a*(x-x2) + 2*Math.cos(w)*y1 - (1-a)*y2) / (1+a);
        x2=x1; x1=x; y2=y1; y1=y;
        return y / Math.sqrt(a);
    };
}

// One continuous contact. The leading noise contracts into a damped pitch glide.
function contact(edge: number, q: number, body: number, weight: number, sweep = 0): Voice {
    return v => {
        const noise = wind(391 + v*173);
        const pitch = [1,.963,1.026,.986][v];
        return (t,u) => {
            const grit = noise(edge*pitch*(1+sweep*Math.sin(8*u)),q);
            const phase = tau*body*pitch*(t+.0018*(1-Math.exp(-600*t)));
            return Math.tanh(grit*Math.exp(-6*u) + weight*Math.sin(phase)*Math.exp(-(4+weight*2.4)*u));
        };
    };
}

function rush(high: number, low: number, q: number, rise: number, curve: number, whistle = 0): Voice {
    return () => {
        const air = wind(high), breath = wind(715);
        let phase = 0;
        return (_t,u) => {
            const hz = low*(high/low)**((1-u)**curve);
            const env = Math.sin(Math.PI/2*Math.min(u/rise,(1-u)/(1-rise)))**1.6;
            phase += tau*(160+790*(1-u)**2)/rate;
            return env*Math.tanh(.78*(air(hz,q) + .32*breath(hz*.51,.6) + whistle*Math.sin(phase)));
        };
    };
}

// MIDI pitches in each step sound together. A moving two-pole low-pass
// shapes the attack of each saw, then softens the sustained note.
function brass(steps: number[][], beat: number, cutoff: number, attack: number, lock=false): Voice {
    return () => {
        const tick = contact(2750,1,220,2)(0);
        const notes = steps.flatMap((chord,i) => chord.map(midi => ({
            start: i*beat+(lock ? .075 : 0), hz: 440*2**((midi-69)/12),
            length: i===steps.length-1 ? .61 : beat*.92,
            phase: 0, a: 0, b: 0
        })));
        const sustain = steps[0].length > 1 || lock ? .59 : .32;
        return (time) => {
            let sum = lock && time<.075 ? tick(time,time/.075) : 0;
            for (const n of notes) {
                const t = time-n.start;
                if (t<0 || t>=n.length) continue;
                const swell = Math.min(1,t/attack);
                const release = Math.min(1,(n.length-t)/Math.min(.18,n.length*.27));
                const f = n.hz*(1-.035*Math.exp(-95*t)+.004*swell*Math.sin(33*t));
                n.phase = (n.phase+f/rate)%1;
                const k = 1-Math.exp(-tau*cutoff*(.3+.7*swell)*(.6+.4*Math.exp(-4*t))/rate);
                n.a += k*(2*n.phase-1-n.a);
                n.b += k*(n.a-n.b);
                sum += n.b*swell*release*(sustain+(1-sustain)*Math.exp(-24*Math.max(0,t-attack)));
            }
            return sum;
        };
    };
}

function slide(low: number, high: number, base: number): Voice {
    return () => {
        const grit = wind(63);
        return (t,u) => Math.sin(Math.PI*u)*(.6*grit(low+(high-low)*u,2)
            +Math.sin(tau*base*t*(1+.35*u))) + Math.sin(tau*base*t)*u**12;
    };
}

// The mixer plays at unity, so bake in the picker's normalization and gain.
const auditionPeak = .8 * .04;
function sound(ms: number, voice: Voice, peak = auditionPeak) {
    return { ms, voice, peak };
}

const pressurePlate = sound(125, contact(860,.6,128,2.3,-.35));
const rail = sound(350, slide(550,3100,145));
const sounds = {
    motor: sound(620, slide(380,920,95), .018),
    powerDown: sound(360, rush(4200,180,2,.08,1.6,.85), .023),
    latch: sound(110, contact(2100,1.3,160,2), .027),
    roll: sound(36, contact(6500,1.2,1180,.38)), // Flint
    fall: sound(730, rush(5200,550,1,.2,1,.54)), // Freefall
    complete: sound(970, brass([[62],[65],[69]],.18,2100,.028)), // Victory call
    light: pressurePlate,
    heavy: pressurePlate,
    extend: rail,
    retract: rail,

    // Single contacts with a softer edge for secondary actions.
    tap: sound(28, contact(3200,.85,720,.8), .014),
    face: sound(58, contact(1750,1,345,1.1), .019),
    unlock: sound(90, contact(3400,2,880,1.5,.45), .019),
    crack: sound(42, contact(7600,.75,460,.16,-.55), .023),
    split: sound(75, contact(3100,2,620,.6,.8), .021),
    merge: sound(83, contact(2500,2,310,1.2,-.72), .021),
    swap: sound(47, contact(4200,1.6,830,.65,-.4), .017),
    thud: sound(115, contact(510,.7,98,1.8,-.25), .026),
    reset: sound(72, contact(1450,.9,245,1,-.5), .018),
    intro: sound(110, contact(1150,1.5,294,1.3,.65), .018),
    open: sound(44, contact(2100,1.4,660,1,.55), .014),
    close: sound(44, contact(2100,1.4,440,1,-.55), .014),
    tick: sound(19, contact(4900,1.7,1450,.65), .011),
    select: sound(39, contact(2900,1.3,990,1.2), .016),
};
export type Cue = keyof typeof sounds;

export function impact(ctx: BaseAudioContext, cue: Cue, variant: number) {
    const { ms, voice, peak } = sounds[cue];
    const buffer = ctx.createBuffer(1, ms * rate / 1000, rate);
    const data = buffer.getChannelData(0), sample = voice(variant % 4);
    let maximum = 0;
    for (let i = 0; i < data.length; i++) {
        const fade = Math.min(1, i / 18, (data.length - 1 - i) / 160);
        data[i] = sample(i / rate, i / data.length) * fade;
        maximum = Math.max(maximum, Math.abs(data[i]));
    }
    for (let i = 0; i < data.length; i++) data[i] *= peak / maximum;
    return buffer;
}
