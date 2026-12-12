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

it('bounds startup independently of context recovery and ignores late frames', () => {
    const expired = transition('loading', 'startup');
    expect(expired).toBe('fallback');
    expect(transition(expired, 'frame')).toBe('fallback');
    expect(transition('ready', 'startup')).toBe('ready');
    expect(transition('lost', 'startup')).toBe('lost');
    expect(transition('loading', 'timeout')).toBe('loading');
});
