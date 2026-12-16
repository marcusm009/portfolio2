import type { preferences } from './preferences';

type Voice = { notes: number[]; to?: number; duration?: number; wave?: OscillatorType; delay?: number };
const voices = {
    tap: { notes: [520] }, roll: { notes: [145, 98] }, face: { notes: [330, 440] },
    complete: { notes: [392, 494, 587, 784], duration: .32 },
    unlock: { notes: [784, 988, 1175], delay: .32 },
    crack: { notes: [1610, 830, 370], wave: 'sawtooth', duration: .046, to: 90 },
    light: { notes: [1250], wave: 'triangle', duration: .05, to: 610 },
    heavy: { notes: [190, 85], wave: 'triangle', to: 48 },
    extend: { notes: [105], wave: 'triangle', duration: .42, to: 420, delay: .1 },
    retract: { notes: [420], wave: 'triangle', duration: .42, to: 105, delay: .1 },
    split: { notes: [392, 784], duration: .23 }, merge: { notes: [784, 392], duration: .23 },
    swap: { notes: [660, 550], duration: .08 },
    fall: { notes: [720], duration: .55, to: 64 }, thud: { notes: [110], to: 38 },
    reset: { notes: [80], wave: 'triangle', to: 850, duration: .32 },
    intro: { notes: [196, 294, 392], duration: .56 },
    open: { notes: [330, 495] }, close: { notes: [495, 330] },
    tick: { notes: [740], duration: .045 }, select: { notes: [494, 740] },
} satisfies Record<string, Voice>;
export type Cue = keyof typeof voices;

function isRunning(ctx: AudioContext) {
    return ctx.state === 'running';
}

export async function resume(ctx: AudioContext) {
    if (ctx.state === 'running') return true;
    if (ctx.state === 'closed') return false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        await Promise.race([ctx.resume(), new Promise(resolve => { timer = setTimeout(resolve, 250); })]);
    } catch { /* Check the actual state even on rejection. */ }
    finally { clearTimeout(timer); }
    return isRunning(ctx);
}

export function mixer(ctx: AudioContext) {
    const master = ctx.createGain();
    master.connect(ctx.destination);
    const last = new Map<Cue, number>();
    let bed: GainNode | undefined;
    let count = 0;
    function ambient(active: boolean) {
        if (active === !!bed) return;
        if (!active) {
            bed!.gain.setTargetAtTime(0, ctx.currentTime, .08);
            bed = undefined;
            return;
        }
        const pad = bed = ctx.createGain();
        pad.connect(master);
        pad.gain.value = 0;
        pad.gain.setTargetAtTime(.006, ctx.currentTime, .5);
        // Slight detuning gives a slow pulse without a loop boundary.
        for (const hz of [98, 98.16, 147]) {
            const tone = ctx.createOscillator();
            tone.frequency.value = hz;
            tone.connect(pad);
            tone.start();
            tone.onended = () => tone.disconnect();
            pads.push(tone);
        }
    }
    const pads: OscillatorNode[] = [];
    function silence() {
        ambient(false);
        for (const tone of pads.splice(0)) tone.stop(ctx.currentTime + .65);
    }
    return {
        ambient(active: boolean) { if (active) ambient(true); else silence(); },
        play(effect: Cue) {
            resume(ctx);
            const now = ctx.currentTime;
            if (now - (last.get(effect) ?? -1) < .075 || count >= 16) return;
            last.set(effect, now);
            const { notes, delay = 0, duration = .14, to, wave = 'sine' }: Voice = voices[effect];
            notes.forEach((frequency, i) => {
                const start = now + delay + i * .08;
                const tone = ctx.createOscillator();
                const gain = ctx.createGain();
                tone.type = wave;
                tone.frequency.setValueAtTime(frequency, start);
                if (to) tone.frequency.exponentialRampToValueAtTime(to, start + duration);
                gain.gain.setValueAtTime(0, start);
                gain.gain.linearRampToValueAtTime(.035, start + .006);
                gain.gain.exponentialRampToValueAtTime(.0001, start + duration);
                tone.connect(gain).connect(master);
                tone.onended = () => { count--; tone.disconnect(); gain.disconnect(); };
                count++;
                tone.start(start);
                tone.stop(start + duration + .01);
            });
        },
        close() {
            silence();
            master.gain.setTargetAtTime(0, ctx.currentTime, .015);
            setTimeout(() => void ctx.close().catch(() => {}), 130);
        },
    };
}

export function audioSession(create: () => AudioContext, visible: () => boolean) {
    let context: AudioContext | undefined;
    let audio: ReturnType<typeof mixer> | undefined;
    let playing = false;
    let rebuild = false;
    let pending: Cue | undefined;

    function close() {
        context?.removeEventListener('statechange', wake);
        const old = audio;
        audio = context = undefined;
        pending = undefined;
        rebuild = false;
        old?.close();
    }
    function replace() {
        const cue = pending;
        close();
        pending = cue;
        context = create();
        audio = mixer(context);
        context.addEventListener('statechange', wake);
        audio.ambient(playing);
    }
    function flush() {
        if (pending && context?.state === 'running') {
            const cue = pending;
            pending = undefined;
            audio?.play(cue);
        }
    }
    async function recover(gesture: boolean) {
        if (!visible()) return;
        try {
            if (!context || context.state === 'closed' || (gesture && rebuild)) replace();
            const current = context!;
            if (current.state === 'running') return flush();
            const running = await resume(current);
            if (context !== current || !visible()) return;
            if (!running && gesture && !isRunning(current)) {
                replace();
                await resume(context!);
            }
            flush();
        } catch { rebuild = true; }
    }
    function wake() {
        if (context) void recover(false);
    }
    return {
        wake, close,
        activate() { void recover(true); },
        stale() { if (context) rebuild = true; },
        ambient(active: boolean) {
            playing = active;
            audio?.ambient(active);
        },
        play(effect: Cue) {
            if (!context) return;
            if (context.state !== 'running') pending = effect;
            else audio?.play(effect);
        },
    };
}

export function effects(settings: ReturnType<typeof preferences>, options: AddEventListenerOptions) {
    const button = document.querySelector<HTMLButtonElement>('#sound')!;
    let enabled = settings.enabled;
    const session = audioSession(() => new AudioContext(), () => !document.hidden);
    let hiddenAt: number | undefined;
    function render() {
        button.disabled = !window.AudioContext;
        button.title = enabled ? 'Sound on' : 'Sound off';
        button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-pressed', String(enabled));
    }
    function wake() {
        if (document.hidden) {
            hiddenAt ??= Date.now();
            return;
        }
        // Safari can report running even when its output route has died.
        if (hiddenAt !== undefined && Date.now() - hiddenAt > 1000) session.stale();
        hiddenAt = undefined;
        session.wake();
    }
    function activate() {
        if (enabled && window.AudioContext) session.activate();
    }
    function play(effect: Cue) {
        try { session.play(effect); } catch { /* Keep navigation and play available. */ }
    }
    render();
    button.addEventListener('click', () => {
        enabled = !enabled;
        settings.saveSound(enabled);
        render();
        if (!enabled) session.close();
        else activate();
    }, options);
    document.addEventListener('visibilitychange', wake, options);
    document.addEventListener('resume', wake, options);
    for (const event of ['pageshow', 'focus']) window.addEventListener(event, wake, options);
    for (const event of ['keydown', 'pointerdown', 'touchend', 'click']) {
        window.addEventListener(event, activate, { ...options, capture: true, passive: true });
    }
    document.addEventListener('click', event => {
        if (event.target instanceof Element && event.target.closest('#quality,#help,#sound,#dismiss,#clear,#home')) play('tap');
    }, options);
    options.signal?.addEventListener('abort', session.close, { once: true });
    return Object.assign(play, { render, ambient: session.ambient });
}
