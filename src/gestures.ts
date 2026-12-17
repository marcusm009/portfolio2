import { swipe } from './page-navigation';

export function gestures(scene: HTMLElement, step: (direction: -1 | 1) => void, options: AddEventListenerOptions) {
    const current = () => !document.querySelector('dialog[open]') && scene.querySelector<HTMLElement>('#window #page');
    const passive = { ...options, passive: true };
    let start: { page: HTMLElement; x: number; y: number; time: number } | undefined;
    // Listen globally so a second finger outside the article also cancels.
    window.addEventListener('touchstart', e => {
        const page = current();
        const touch = e.touches[0];
        start = page && e.touches.length === 1 && page.contains(e.target as Node)
            ? { page, x: touch.clientX, y: touch.clientY, time: e.timeStamp } : undefined;
    }, passive);
    window.addEventListener('touchcancel', () => { start = undefined; }, passive);
    window.addEventListener('touchend', e => {
        const origin = start;
        start = undefined;
        if (!origin || e.touches.length || e.changedTouches.length !== 1 || current() !== origin.page) return;
        const end = e.changedTouches[0];
        const direction = swipe(end.clientX - origin.x, end.clientY - origin.y, e.timeStamp - origin.time);
        if (direction) step(direction);
    }, passive);
    window.addEventListener('keydown', e => {
        const page = current();
        if (!page || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey) return;
        if (e.target instanceof HTMLElement && (e.target.isContentEditable || e.target.closest('input,textarea,select'))) return;
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            if (e.shiftKey || e.repeat || e.isComposing) return;
            e.preventDefault();
            step(e.key === 'ArrowRight' ? 1 : -1);
            return;
        }
        if (e.key === ' ' && e.target instanceof HTMLButtonElement) return;
        const down = e.key === 'PageDown' || (e.key === ' ' && !e.shiftKey);
        const up = e.key === 'PageUp' || (e.key === ' ' && e.shiftKey);
        if (!down && !up && !['Home','End','ArrowDown','ArrowUp'].includes(e.key)) return;
        e.preventDefault();
        if (down || up) {
            const direction = down ? 1 : -1;
            // Keep some overlap even when the navigation covers the top of the article.
            const covered = parseFloat(getComputedStyle(page).scrollPaddingTop) || 0;
            page.scrollTop += direction * (page.offsetHeight - covered) * .9;
        } else if (e.key === 'Home' || e.key === 'End') {
            page.scrollTop = e.key === 'Home' ? 0 : page.scrollHeight;
        } else page.scrollTop += e.key === 'ArrowDown' ? 48 : -48;
    }, options);
}
