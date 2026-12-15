import { it, expect, vi } from 'vitest';
import { audioSession, mixer, resume } from './sound';

it.each(['suspended', 'interrupted', 'running'])('handles %s audio without propagating rejection', async state => {
    const retry = vi.fn().mockRejectedValue(new Error('needs gesture'));
    resume({ state, resume: retry } as unknown as AudioContext);
    expect(retry).toHaveBeenCalledTimes(state === 'running' ? 0 : 1);
    await Promise.resolve();
});

it('starts one pad, schedules a fade and limits duplicate voices', () => {
    const start = vi.fn(), stop = vi.fn(), fade = vi.fn();
    const param = { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
        exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: fade };
    const node = { gain: param, frequency: param, start, stop, connect: () => node };
    const ctx = { currentTime: 1, state: 'interrupted', resume: vi.fn().mockResolvedValue(undefined),
        createGain: () => node, createOscillator: () => node };
    const audio = mixer(ctx as unknown as AudioContext);
    expect(start).not.toHaveBeenCalled();
    audio.ambient(true);
    audio.ambient(true);
    expect(start).toHaveBeenCalledTimes(3);
    audio.ambient(false);
    expect(fade).toHaveBeenLastCalledWith(0,1,.08);
    expect(stop).toHaveBeenCalledTimes(3);
    audio.play('intro');
    audio.play('intro');
    expect(ctx.resume).toHaveBeenCalledTimes(2);
    expect(start).toHaveBeenCalledTimes(6);
});

function fakeSession() {
    const contexts: Fake[] = [];
    class Fake extends EventTarget {
        state = 'running';
        currentTime = 1;
        resume = vi.fn(async () => { this.state = 'running'; });
        close = vi.fn(async () => { this.state = 'closed'; });
        start = vi.fn();
        createGain() {
            const param = { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(),
                exponentialRampToValueAtTime: vi.fn(), setTargetAtTime: vi.fn() };
            const node = { gain: param, frequency: param, start: this.start, stop: vi.fn(), connect: () => node };
            return node;
        }
        createOscillator() { return this.createGain(); }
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
    expect(first.start).toHaveBeenCalledTimes(4);
    expect(contexts).toHaveLength(1);
});

it.each(['closed', 'stale', 'reject', 'hang', 'unchanged'])('restores pad and gesture cue after %s', async failure => {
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
        expect(contexts[1].start).toHaveBeenCalledTimes(4);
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
