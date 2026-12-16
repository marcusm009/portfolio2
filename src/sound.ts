import type { preferences } from './preferences';

import { impact, type Cue } from './impacts';
import { soundtrack } from './score';
export type { Cue } from './impacts';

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
    const samples = new Map<string, AudioBuffer>();
    let bed: { source: AudioBufferSourceNode; gain: GainNode } | undefined;
    let count = 0, roll = 0;
    function ambient(active: boolean) {
        if (bed && !active) {
            bed.gain.gain.setTargetAtTime(0, ctx.currentTime, .08);
            bed.source.stop(ctx.currentTime + .65);
            bed = undefined;
        } else if (!bed && active) {
            const source = ctx.createBufferSource();
            source.buffer = soundtrack(ctx);
            source.loop = true;
            const gain = ctx.createGain();
            gain.gain.value = 0;
            gain.gain.setTargetAtTime(1, ctx.currentTime, .5);
            source.connect(gain).connect(master);
            source.onended = () => { source.disconnect(); gain.disconnect(); };
            source.start();
            bed = { source, gain };
        }
    }
    return {
        ambient,
        play(effect: Cue) {
            resume(ctx);
            const now = ctx.currentTime;
            if (now - (last.get(effect) ?? -1) < .075 || count >= 16) return;
            last.set(effect, now);
            const variant = effect === 'roll' ? roll++ % 4 : 0;
            const key = effect + variant;
            const sample = samples.get(key) ?? impact(ctx, effect, variant);
            samples.set(key, sample);
            const source = ctx.createBufferSource();
            source.buffer = sample;
            source.connect(master);
            source.onended = () => { count--; source.disconnect(); };
            source.start();
            count++;
        },
        close() {
            ambient(false);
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
