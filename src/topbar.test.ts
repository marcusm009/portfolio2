import { afterEach, expect, it, vi } from 'vitest';
import { setupTopbar } from './topbar';

afterEach(() => { vi.unstubAllGlobals(); });

it('moves the original Play button on rotation and restores it on teardown', () => {
    const portrait = Object.assign(new EventTarget(), { matches: false });
    const faces = Object.assign(new EventTarget(), { setAttribute: vi.fn(), remove: vi.fn() });
    const play = Object.assign(new EventTarget(), { parentElement: null as unknown });
    function append(this: unknown, child: typeof play) {
        child.parentElement = this;
    }
    const jump = Object.assign(new EventTarget(), { append, contains: () => false });
    const toolbar = { prepend: vi.fn(), append };
    jump.append(play);
    vi.stubGlobal('matchMedia', () => portrait);
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('document', Object.assign(new EventTarget(), {
        createElement: () => faces,
        getElementById: (id: string) => ({ jump, unlock: play })[id],
    }));

    const controller = new AbortController();
    setupTopbar(toolbar as unknown as HTMLElement, { signal: controller.signal });
    expect(play.parentElement).toBe(jump);
    for (const matches of [true, false, true]) {
        portrait.matches = matches;
        portrait.dispatchEvent(new Event('change'));
        expect(play.parentElement).toBe(matches ? toolbar : jump);
    }
    faces.setAttribute.mockClear();
    play.dispatchEvent(new Event('click'));
    expect(faces.setAttribute).toHaveBeenCalledWith('aria-expanded', 'false');
    controller.abort();
    expect(play.parentElement).toBe(jump);
});
