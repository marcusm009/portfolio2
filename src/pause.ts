export function pauseMenu(canOpen: () => boolean, changed: (paused: boolean) => void, options: AddEventListenerOptions) {
    const menu = document.querySelector<HTMLDialogElement>('#pause-menu')!;
    const button = document.getElementById('pause')!;
    const resume = document.getElementById('resume-game')!;
    let started = 0;
    let pausedMs = 0;

    function open() {
        if (!canOpen()) return;
        started = performance.now();
        menu.showModal();
        menu.scrollTop = 0;
        resume.focus();
        changed(true);
    }
    function close() {
        if (!menu.open) return;
        pausedMs += performance.now() - started;
        menu.close();
        button.focus({ preventScroll: true });
        changed(false);
    }
    button.addEventListener('click', open, options);
    resume.addEventListener('click', close, options);
    menu.addEventListener('cancel', event => {
        event.preventDefault();
        close();
    }, options);
    window.addEventListener('keydown', event => {
        if (event.isComposing || event.altKey || event.ctrlKey || event.metaKey) return;
        if (menu.open && event.key === 'Tab') {
            const items = Array.from(menu.querySelectorAll<HTMLElement>('button:not([hidden]):enabled, input:enabled'));
            const index = items.indexOf(document.activeElement as HTMLElement);
            event.preventDefault();
            items[(index + (event.shiftKey ? -1 : 1) + items.length) % items.length].focus();
        } else if ((event.key === 'Escape' || event.key.toLowerCase() === 'p') && (menu.open || canOpen())) {
            event.preventDefault();
            event.stopImmediatePropagation();
            if (!event.repeat) menu.open ? close() : open();
        }
    }, { ...options, capture: true });
    options.signal?.addEventListener('abort', close, { once: true });
    return {
        close,
        get paused() { return menu.open; },
        now: () => (menu.open ? started : performance.now()) - pausedMs,
    };
}

// A request closes input immediately. Only a stable landing can yield the
// canvas, so a goal drop and its completion callback always finish together.
export function benchPause() {
    let pending = false;
    let stopped: number | undefined;
    let excluded = 0;
    return {
        request() { pending = true; },
        get locked() { return pending || stopped !== undefined; },
        settle(ready: boolean) {
            if (!pending || !ready) return false;
            pending = false;
            stopped = performance.now();
            return true;
        },
        resume() {
            if (stopped !== undefined) excluded += performance.now() - stopped;
            stopped = undefined;
        },
        now: () => (stopped ?? performance.now()) - excluded,
    };
}
