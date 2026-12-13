import { intent } from './reveal-state';

export function gestures(scene: HTMLElement, step: (direction: number) => void, options: AddEventListenerOptions) {
    const gate = intent();
    const current = () => scene.querySelector<HTMLElement>('#page');
    function scroll(page: HTMLElement, delta: number) {
        const edge = delta > 0 ? page.scrollTop + page.clientHeight >= page.scrollHeight - 1 : page.scrollTop <= 1;
        const direction = gate.push(performance.now(), delta, edge);
        if (direction) step(direction);
        return edge;
    }
    window.addEventListener('wheel', e => {
        const page = current();
        if (!page) {
            gate.push(performance.now(), 0, false);
            return;
        }
        if (!e.ctrlKey && page.contains(e.target as Node)) scroll(page, e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? page.clientHeight : 1));
    }, { ...options, passive: true });
    let y = 0;
    // A swipe that starts inside the article must finish scrolling it first.
    let atTop = false, atBottom = false;
    scene.addEventListener('touchstart', e => {
        const page = current();
        if (!page || !page.contains(e.target as Node)) return;
        y = e.touches[0].clientY;
        atTop = e.touches.length === 1 && page.scrollTop <= 1;
        atBottom = e.touches.length === 1 && page.scrollTop + page.clientHeight >= page.scrollHeight - 1;
    }, options);
    scene.addEventListener('touchmove', e => {
        const page = current();
        if (!page || !page.contains(e.target as Node)) return;
        const next = e.touches[0].clientY;
        if (next < y ? atBottom : atTop) scroll(page, y - next);
        y = next;
    }, { ...options, passive: true });
    window.addEventListener('keydown', e => {
        const page = current();
        if (!page || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.key === ' ' && e.target instanceof HTMLButtonElement) return;
        const down = e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey);
        const up = e.key === 'PageUp' || (e.key === ' ' && e.shiftKey);
        if (!down && !up && !['Home','End','ArrowDown','ArrowUp'].includes(e.key)) return;
        e.preventDefault();
        if (down || up) {
            const direction = down ? 1 : -1;
            if (!e.repeat && scroll(page, direction * 64)) return;
            // Keep some overlap even when the navigation covers the top of the article.
            const covered = parseFloat(getComputedStyle(page).scrollPaddingTop) || 0;
            page.scrollTop += direction * (page.clientHeight - covered) * .9;
        } else if (e.key === 'Home' || e.key === 'End') {
            page.scrollTop = e.key === 'Home' ? 0 : page.scrollHeight;
        } else page.scrollTop += e.key === 'ArrowDown' ? 48 : -48;
    }, options);
    return () => gate.pause(performance.now());
}
