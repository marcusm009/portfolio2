import type { Channel, preferences } from './preferences';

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

export function mixer(ctx: AudioContext, levels = { music: 100, sfx: 100 }) {
    const master = ctx.createGain();
    master.connect(ctx.destination);
    function bus(percent: number) {
        const node = ctx.createGain();
        node.gain.value = percent / 100;
        node.connect(master);
        return node;
    }
    const buses = { music: bus(levels.music), sfx: bus(levels.sfx) };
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
            source.connect(gain).connect(buses.music);
            source.onended = () => { source.disconnect(); gain.disconnect(); };
            source.start();
            bed = { source, gain };
        }
    }
    return {
        ambient,
        volume(channel: Channel, percent: number) {
            buses[channel].gain.setTargetAtTime(percent / 100, ctx.currentTime, .015);
        },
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
            source.connect(buses.sfx);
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
    const levels = { music: 100, sfx: 100 };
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
        audio = mixer(context, levels);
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
        volume(channel: Channel, percent: number) {
            levels[channel] = percent;
            audio?.volume(channel, percent);
        },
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

function setSessionType(type: 'playback' | 'auto') {
    try {
        if ('audioSession' in navigator) {
            const session = navigator.audioSession as { type: string };
            if (session.type !== type) session.type = type;
        }
    } catch { /* Some web views expose a restricted session. */ }
}

function setArtwork() {
    if (!('mediaSession' in navigator) || !('MediaMetadata' in window)) return;
    try {
        navigator.mediaSession.metadata = new MediaMetadata({
            title: 'Marcus Mills',
            artist: 'Red Shale',
            artwork: [192, 512].map(size => ({
                src: `${import.meta.env.BASE_URL}android-chrome-${size}x${size}.png`,
                sizes: `${size}x${size}`,
                type: 'image/png',
            })),
        });
    } catch { /* Restricted media sessions must not interrupt playback. */ }
}

function silentLoop() {
    // One second of mono 8 kHz, 16-bit PCM. The prefix includes the WAV
    // header and first zero byte. Each additional base64 A encodes six zero bits.
    const wav = 'UklGRqQ+AABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YYA+AAAA' + 'A'.repeat(15999 * 8 / 6);
    const loop = new Audio();
    loop.loop = true;
    loop.preload = 'auto';
    loop.setAttribute('playsinline', '');
    loop.src = 'data:audio/wav;base64,' + wav;
    return loop;
}

export function effects(settings: ReturnType<typeof preferences>, options: AddEventListenerOptions) {
    const button = document.querySelector<HTMLButtonElement>('#sound')!;
    let enabled = settings.enabled;
    const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    let loop: HTMLAudioElement | undefined;
    let started = false;
    let pageHidden = false;
    const visible = () => !pageHidden && !document.hidden;
    const session = audioSession(() => new AudioContext(), visible);
    let hiddenAt: number | undefined;
    function unlock() {
        if (!started) setArtwork();
        started = true;
        setSessionType('playback');
        // WebKit can ignore the session type. Start unmuted media in the
        // gesture stack, before any Web Audio resume or score generation.
        if (ios) {
            try {
                loop ??= silentLoop();
                void loop.play()?.catch(() => {});
            } catch { /* Web Audio can still work without media playback. */ }
        }
    }
    function close() {
        loop?.pause();
        if (started) setSessionType('auto');
        started = false;
        session.close();
    }
    function render() {
        button.disabled = !window.AudioContext;
        button.title = enabled ? 'Sound on' : 'Sound off';
        button.setAttribute('aria-label', button.title);
        button.setAttribute('aria-pressed', String(enabled));
    }
    function wake(event: Event) {
        if (event.type === 'pagehide') pageHidden = true;
        if (event.type === 'pageshow') pageHidden = false;
        if (!visible()) {
            loop?.pause();
            hiddenAt ??= Date.now();
            return;
        }
        // Safari can report running even when its output route has died.
        if (hiddenAt !== undefined && Date.now() - hiddenAt > 1000) session.stale();
        hiddenAt = undefined;
        if (started) unlock();
        session.wake();
    }
    function activate() {
        if (enabled && window.AudioContext && visible()) {
            unlock();
            session.activate();
        }
    }
    function play(effect: Cue) {
        try { session.play(effect); } catch { /* Keep navigation and play available. */ }
    }
    for (const channel of ['music', 'sfx'] as const) {
        const slider = document.querySelector<HTMLInputElement>(`#${channel}`)!;
        const output = document.querySelector<HTMLOutputElement>(`output[for="${channel}"]`)!;
        function update() {
            const percent = slider.valueAsNumber;
            session.volume(channel, percent);
            output.value = `${percent}%`;
            slider.style.setProperty('--level', output.value);
            slider.setAttribute('aria-valuetext', `${slider.labels![0].textContent} volume ${output.value}`);
        }
        slider.valueAsNumber = settings.volume(channel);
        update();
        slider.addEventListener('input', () => {
            update();
            settings.saveVolume(channel, slider.valueAsNumber);
        }, options);
        if (channel === 'sfx') slider.addEventListener('change', () => {
            if (enabled && slider.valueAsNumber > 0) play('tap');
        }, options);
    }
    render();
    button.addEventListener('click', () => {
        enabled = !enabled;
        settings.saveSound(enabled);
        render();
        if (!enabled) close();
        else activate();
    }, options);
    document.addEventListener('visibilitychange', wake, options);
    document.addEventListener('resume', wake, options);
    for (const event of ['pagehide', 'pageshow', 'focus']) window.addEventListener(event, wake, options);
    for (const event of ['keydown', 'pointerdown', 'touchend', 'click']) {
        window.addEventListener(event, activate, { ...options, capture: true, passive: true });
    }
    document.addEventListener('click', event => {
        if (event.target instanceof Element && event.target.closest('#quality,#help,#sound,#dismiss,#clear,#home')) play('tap');
    }, options);
    options.signal?.addEventListener('abort', close, { once: true });
    return Object.assign(play, { render, ambient: session.ambient });
}

// The deck has no music bus controls. Zero is the silent detent.
export function deckEffects(settings: ReturnType<typeof preferences>) {
    const session = audioSession(() => new AudioContext(), () => !document.hidden);
    let volume = settings.volume('sfx');
    let muted = !settings.enabled || !volume;
    const level = () => muted ? 0 : volume;
    session.volume('sfx', level());
    function activate() {
        if (!muted && window.AudioContext) session.activate();
    }
    function play(cue: Cue) {
        if (!muted) {
            try { session.play(cue); } catch { /* Audio is optional. */ }
        }
    }
    function set(next: number) {
        muted = next === 0;
        if (!muted) volume = next;
        settings.saveSound(!muted);
        settings.saveVolume('sfx', volume);
        session.volume('sfx', level());
        activate();
        play('tick');
    }
    return {
        activate, play, level, close: session.close,
        turn: () => set(level() >= 100 ? 0 : Math.min(100, level() + 25)),
        mute: () => set(muted ? volume || 100 : 0),
    };
}
