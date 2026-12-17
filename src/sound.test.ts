import { it, expect, vi } from 'vitest';
import { soundtrack } from './score';
import { impact } from './impacts';
import { audioSession, mixer, resume } from './sound';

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

function fakeSession() {
    const contexts: Fake[] = [];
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
