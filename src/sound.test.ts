import { it, expect, vi } from 'vitest';
import { soundtrack } from './score';
import { impact } from './impacts';
import { preferences } from './preferences';
import { audioSession, effects, mixer, resume } from './sound';

it.each(['suspended', 'interrupted', 'running'])('handles %s audio without propagating rejection', async state => {
    const retry = vi.fn().mockRejectedValue(new Error('needs gesture'));
    resume({ state, resume: retry } as unknown as AudioContext);
    expect(retry).toHaveBeenCalledTimes(state === 'running' ? 0 : 1);
    await Promise.resolve();
});

function createBuffer(_: number, length: number) {
    const data = new Float32Array(length);
    return { getChannelData: () => data };
}

it('wraps the score without a silent gap or a step and keeps rolls above it', () => {
    const ctx = { createBuffer } as unknown as BaseAudioContext;
    const music = soundtrack(ctx).getChannelData(0);
    expect(music.length).toBe(128 * 16000);
    expect(Math.abs(music[0] - music[music.length - 1])).toBeLessThan(.001);
    const rms = (samples: Float32Array) => Math.sqrt(samples.reduce((sum, x) => sum + x * x, 0) / samples.length);
    expect(rms(music.slice(-1600))).toBeGreaterThan(.0005);
    expect(rms(music.slice(0, 1600))).toBeGreaterThan(.0005);
    const level = rms(music);
    const rolls = [0, 1, 2, 3].map(i => impact(ctx, 'roll', i).getChannelData(0));
    rolls.forEach((roll, i) => {
        expect(rms(roll)).toBeGreaterThan(2 * level);
        expect(rms(roll.slice(-240))).toBeLessThan(.0002);
        const next = rolls[(i + 1) % rolls.length];
        expect(rms(roll.map((x, j) => x - next[j]))).toBeGreaterThan(.001);
    });
});

it('keeps the audition lengths, playback peak and silent endpoints', () => {
    const ctx = { createBuffer } as unknown as BaseAudioContext;
    const picks = { roll: 36, fall: 730, complete: 970, light: 125, heavy: 125, extend: 350, retract: 350 };
    for (const cue of Object.keys(picks) as (keyof typeof picks)[]) {
        const data = impact(ctx, cue, 0).getChannelData(0);
        expect(data.length).toBe(picks[cue] * 48);
        expect(data.reduce((peak, x) => Math.max(peak, Math.abs(x)), 0)).toBeCloseTo(.032, 6);
        expect(Math.abs(data[0])).toBe(0);
        expect(Math.abs(data[data.length - 1])).toBe(0);
    }
});

it('starts one loop, schedules a fade and limits duplicate voices', () => {
    const start = vi.fn(), stop = vi.fn(), fade = vi.fn();
    const param = { setTargetAtTime: fade };
    const node = { gain: param, start, stop, connect: () => node };
    const ctx = { currentTime: 1, state: 'interrupted', resume: vi.fn().mockResolvedValue(undefined),
        createBuffer, createGain: () => node, createBufferSource: () => node };
    const audio = mixer(ctx as unknown as AudioContext);
    expect(start).not.toHaveBeenCalled();
    audio.ambient(true);
    audio.ambient(true);
    expect(start).toHaveBeenCalledTimes(1);
    audio.ambient(false);
    expect(fade).toHaveBeenLastCalledWith(0,1,.08);
    expect(stop).toHaveBeenCalledTimes(1);
    audio.play('intro');
    audio.play('intro');
    expect(ctx.resume).toHaveBeenCalledTimes(2);
    expect(start).toHaveBeenCalledTimes(2);
});

class Fake extends EventTarget {
    state = 'running';
    currentTime = 1;
    resume = vi.fn(async () => { this.state = 'running'; });
    close = vi.fn(async () => { this.state = 'closed'; });
    start = vi.fn();
    createBuffer = createBuffer;
    createGain() {
        const param = { setTargetAtTime: vi.fn() };
        const node = { gain: param, start: this.start, stop: vi.fn(), connect: () => node };
        return node;
    }
    createBufferSource() { return this.createGain(); }
}

it('routes the loop and taps through independent gains and restores levels on reactivation', () => {
    const node = () => ({
        gain: { value: 1, setTargetAtTime: vi.fn() },
        connect: vi.fn(target => target), start: vi.fn(), stop: vi.fn(),
    });
    const ctx = {
        state: 'running', currentTime: 1, createBuffer,
        createGain: vi.fn(node), createBufferSource: vi.fn(node),
        addEventListener: vi.fn(), removeEventListener: vi.fn(), close: vi.fn(async () => {}),
    };
    const session = audioSession(() => ctx as unknown as AudioContext, () => true);
    session.volume('music', 0);
    session.volume('sfx', 45);
    session.activate();
    session.ambient(true);
    session.play('tap');
    const [master, music, sfx, fade] = ctx.createGain.mock.results.map(result => result.value);
    const [loop, tap] = ctx.createBufferSource.mock.results.map(result => result.value);
    expect(loop.connect).toHaveBeenCalledWith(fade);
    expect(fade.connect).toHaveBeenCalledWith(music);
    expect(tap.connect).toHaveBeenCalledWith(sfx);
    for (const bus of [music, sfx]) expect(bus.connect).toHaveBeenCalledWith(master);
    expect(music.gain.value).toBe(0);
    expect(sfx.gain.value).toBe(.45);
    session.volume('music', 60);
    expect(music.gain.setTargetAtTime).toHaveBeenCalledWith(.6, ctx.currentTime, .015);
    expect(sfx.gain.setTargetAtTime).not.toHaveBeenCalled();
    session.close();
    ctx.createGain.mockClear();
    session.activate();
    expect(ctx.createGain.mock.results[1].value.gain.value).toBe(.6);
    expect(ctx.createGain.mock.results[2].value.gain.value).toBe(.45);
});

function fakeSession() {
    const contexts: Fake[] = [];
    const session = audioSession(() => {
        const context = new Fake();
        contexts.push(context);
        return context as unknown as AudioContext;
    }, () => true);
    session.ambient(true);
    session.activate();
    return { session, contexts, first: contexts[0] };
}

it.each(['interrupted', 'suspended'])('retries %s audio on a gesture after statechange fails', async state => {
    const { session, first, contexts } = fakeSession();
    first.state = state;
    first.resume.mockRejectedValueOnce(new Error('blocked'));
    first.dispatchEvent(new Event('statechange'));
    expect(first.resume).toHaveBeenCalledOnce();
    session.activate();
    session.play('tap');
    expect(first.resume).toHaveBeenCalledTimes(2);
    expect(first.start).toHaveBeenCalledTimes(2);
    expect(contexts).toHaveLength(1);
});

it.each(['closed', 'stale', 'reject', 'hang', 'unchanged'])('restores music and gesture cue after %s', async failure => {
    vi.useFakeTimers();
    try {
        const { session, first, contexts } = fakeSession();
        if (failure === 'stale') session.stale();
        else first.state = failure === 'closed' ? 'closed' : 'interrupted';
        if (failure === 'reject') first.resume.mockRejectedValue(new Error('blocked'));
        if (failure === 'hang') first.resume.mockImplementation(() => new Promise(() => {}));
        if (failure === 'unchanged') first.resume.mockResolvedValue(undefined);
        session.activate();
        session.play('tap');
        await vi.advanceTimersByTimeAsync(500);
        expect(contexts).toHaveLength(2);
        expect(contexts[1].start).toHaveBeenCalledTimes(2);
        expect(first.close).toHaveBeenCalledOnce();
        first.dispatchEvent(new Event('statechange'));
        expect(contexts).toHaveLength(2);
    } finally { vi.useRealTimers(); }
});

it('does not resurrect audio after disabling sound during a stalled resume', async () => {
    vi.useFakeTimers();
    try {
        const { session, first, contexts } = fakeSession();
        first.state = 'suspended';
        first.resume.mockImplementation(() => new Promise(() => {}));
        session.activate();
        session.close();
        await vi.advanceTimersByTimeAsync(500);
        expect(contexts).toHaveLength(1);
    } finally { vi.useRealTimers(); }
});

function setupEffects(nav: object) {
    const button = Object.assign(new EventTarget(), { setAttribute: vi.fn() });
    const doc = Object.assign(new EventTarget(), {
        hidden: false,
        querySelector: (id: string) => id === '#sound' ? button : Object.assign(new EventTarget(), {
            style: { setProperty: vi.fn() }, labels: [{}], setAttribute: vi.fn(),
        }),
    });
    const win = Object.assign(new EventTarget(), { AudioContext: Fake });
    const controller = new AbortController();
    class Media {
        src = '';
        loop = false;
        preload = '';
        muted = false;
        setAttribute = vi.fn();
        play = vi.fn().mockResolvedValue(undefined);
        pause = vi.fn();
    }
    const media = new Media();
    const Audio = vi.fn(function () { return media; });
    vi.stubGlobal('Audio', Audio);
    vi.stubGlobal('AudioContext', Fake);
    vi.stubGlobal('navigator', nav);
    vi.stubGlobal('window', win);
    vi.stubGlobal('document', doc);
    effects(preferences(() => ({ getItem: () => null, setItem: vi.fn() })), { signal: controller.signal });
    return { doc, win, media, Audio, toggle: () => button.dispatchEvent(new Event('click')), controller };
}

it.each([
    { userAgent: 'iPhone', audioSession: { type: 'auto' } },
    { userAgent: 'Macintosh', platform: 'MacIntel', maxTouchPoints: 5, audioSession: { type: 'auto' } },
])('unlocks one silent loop on $userAgent and pauses it across page transitions and mute', nav => {
    try {
        const { doc, win, media, Audio, toggle, controller } = setupEffects(nav);
        win.dispatchEvent(new Event('click'));
        expect(Audio).not.toHaveBeenCalled();
        expect(nav.audioSession.type).toBe('auto');
        media.play.mockRejectedValueOnce(new Error('blocked'));
        toggle();
        expect(nav.audioSession.type).toBe('playback');
        expect(media.play).toHaveBeenCalledOnce();
        expect(media).toMatchObject({ loop: true, muted: false, preload: 'auto' });
        expect(media.setAttribute).toHaveBeenCalledWith('playsinline', '');
        const wav = atob(media.src.split(',')[1]);
        expect(wav.slice(0, 4)).toBe('RIFF');
        expect(wav.slice(44)).toBe('\0'.repeat(16000));
        for (const event of ['keydown', 'pointerdown', 'touchend', 'click']) win.dispatchEvent(new Event(event));
        expect(media.play).toHaveBeenCalledTimes(5);
        expect(Audio).toHaveBeenCalledOnce();
        doc.hidden = true;
        doc.dispatchEvent(new Event('visibilitychange'));
        expect(media.pause).toHaveBeenCalledOnce();
        win.dispatchEvent(new Event('keydown'));
        expect(media.play).toHaveBeenCalledTimes(5);
        doc.hidden = false;
        doc.dispatchEvent(new Event('visibilitychange'));
        expect(media.play).toHaveBeenCalledTimes(6);
        win.dispatchEvent(new Event('pagehide'));
        expect(media.pause).toHaveBeenCalledTimes(2);
        win.dispatchEvent(new Event('pageshow'));
        expect(media.play).toHaveBeenCalledTimes(7);
        toggle();
        expect(nav.audioSession.type).toBe('auto');
        expect(media.pause).toHaveBeenCalledTimes(3);
        win.dispatchEvent(new Event('focus'));
        win.dispatchEvent(new Event('click'));
        expect(media.play).toHaveBeenCalledTimes(7);
        toggle();
        controller.abort();
        expect(media.pause).toHaveBeenCalledTimes(4);
    } finally { vi.unstubAllGlobals(); }
});

it.each([
    { userAgent: 'iPhone' },
    { userAgent: 'iPad', audioSession: Object.freeze({ type: 'auto' }) },
    { userAgent: 'Android' },
    { userAgent: 'Macintosh', platform: 'MacIntel', maxTouchPoints: 0 },
])('handles missing or restricted sessions on $userAgent', nav => {
    try {
        const { toggle, media, controller } = setupEffects(nav);
        toggle();
        expect(media.play).toHaveBeenCalledTimes(nav.userAgent.startsWith('iP') ? 1 : 0);
        controller.abort();
    } finally { vi.unstubAllGlobals(); }
});
