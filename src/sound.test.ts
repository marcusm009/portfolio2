import { it, expect, vi } from 'vitest';
import { mixer, resume } from './sound';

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
