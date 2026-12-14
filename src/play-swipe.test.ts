import { expect, it } from 'vitest';
import { boardDirection, playSwipe, swipeDirection } from './play-swipe';

it('requires 28 pixels and a dominant axis, accepting equality', () => {
    expect(swipeDirection(28, 0)).toBe('d');
    expect(swipeDirection(-30, 20)).toBe('a');
    expect(swipeDirection(20, -30)).toBe('w');
    expect(swipeDirection(0, 28)).toBe('s');
    for (const [x, y] of [[0,0], [27.99,0], [0,-27], [50,-50], [30,21], [-21,30]]) {
        expect(swipeDirection(x, y)).toBeUndefined();
    }
});

it('consumes the start once and discards cancelled or multi-touch gestures', () => {
    const gesture = playSwipe();
    const start = { clientX: 50, clientY: 20 };
    const end = { clientX: 300, clientY: 25 };
    gesture.start(start);
    expect(gesture.end(end)).toBe('d');
    expect(gesture.end(end)).toBeUndefined();
    gesture.start(start);
    gesture.start();
    expect(gesture.end(end)).toBeUndefined();
});

it('maps screen directions to the nearest camera quarter turn across wraparound', () => {
    for (const [turn, expected] of [[0,'wdsa'], [1,'awds'], [-1,'dsaw'], [2,'sawd'], [4.49,'wdsa'], [-5,'dsaw']] as const) {
        const keys = ['w','d','s','a'] as const;
        expect(keys.map(key => boardDirection(key, Math.PI + turn * Math.PI / 2)).join('')).toBe(expected);
    }
});

it('snapshots coordinates even when a touch object is reused', () => {
    const gesture = playSwipe();
    const finger = { clientX: 25, clientY: 50 };
    gesture.start(finger);
    finger.clientY = 10;
    expect(gesture.end(finger)).toBe('w');
});
