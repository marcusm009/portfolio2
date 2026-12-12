import { expect, it } from 'vitest';
import { transition } from './loading';

it('waits for a frame on startup and recovery', () => {
    const ready = transition('loading', 'frame');
    expect(ready).toBe('ready');
    const lost = transition(ready, 'lost');
    expect(lost).toBe('lost');
    expect(transition(transition(lost, 'frame'), 'timeout')).toBe('ready');
});

it('keeps the static profile after failure or permanent loss', () => {
    expect(transition('loading', 'error')).toBe('fallback');
    const failed = transition('lost', 'timeout');
    expect(failed).toBe('fallback');
    expect(transition(failed, 'frame')).toBe('fallback');
});
