import type { Direction } from './Utilities';

export function swipeDirection(dx: number, dy: number): Direction | undefined {
    const x = Math.abs(dx), y = Math.abs(dy);
    if (Math.max(x, y) < 28) return;
    if (x >= 1.5 * y) return dx > 0 ? 'd' : 'a';
    if (y >= 1.5 * x) return dy > 0 ? 's' : 'w';
}

// Home looks along +X. Each positive quarter turn puts board west at screen top.
export function boardDirection(key: Direction, alpha: number): Direction {
    const clockwise: Direction[] = ['w', 'd', 's', 'a'];
    const turns = Math.round((alpha - Math.PI) / (Math.PI / 2));
    return clockwise[(clockwise.indexOf(key) + 4 - turns % 4) % 4];
}

type Point = Pick<Touch, 'clientX' | 'clientY'>;

export function playSwipe() {
    let origin: Point | undefined;
    return {
        get active() { return !!origin; },
        cancel() { origin = undefined; },
        start(point?: Point) { origin = point && { clientX: point.clientX, clientY: point.clientY }; },
        end(point?: Point) {
            const start = origin;
            origin = undefined;
            if (start && point) return swipeDirection(point.clientX - start.clientX, point.clientY - start.clientY);
        },
    };
}
