import './topbar.css';

export function setupTopbar(toolbar: HTMLElement, options: AddEventListenerOptions) {
    const portrait = matchMedia('(max-width: 849px) and (orientation: portrait)');
    const jump = document.getElementById('jump')!;
    const play = document.getElementById('unlock')!;
    const button = document.createElement('button');
    button.id = 'topbar-button';
    button.setAttribute('aria-controls', 'jump');
    button.textContent = 'Faces';

    function expand(open: boolean) {
        button.setAttribute('aria-expanded', String(open));
    }
    function restore() {
        button.remove();
        if (play.parentElement !== jump) jump.append(play);
    }
    function reset() {
        expand(false);
        if (!portrait.matches) return restore();
        toolbar.prepend(button);
        toolbar.append(play);
    }
    reset();
    portrait.addEventListener('change', reset, options);
    options.signal?.addEventListener('abort', restore);
    button.addEventListener('click', () => {
        const open = button.getAttribute('aria-expanded') !== 'true';
        expand(open);
        if (open) {
            const active = toolbar.querySelector<HTMLElement>('[aria-current]');
            (active ?? toolbar.querySelector<HTMLElement>('#jump button:not([hidden])'))?.focus();
        }
    }, options);

    function close() {
        if (!portrait.matches) return;
        if (jump.contains(document.activeElement)) button.focus({ preventScroll: true });
        expand(false);
    }
    play.addEventListener('click', close, options);
    jump.addEventListener('click', event => {
        if (event.target instanceof HTMLButtonElement) close();
    }, options);
    for (const type of ['pointerdown', 'keyup']) {
        document.addEventListener(type, event => {
            if (!toolbar.contains(event.target as Node)) close();
        }, options);
    }
    window.addEventListener('keydown', event => {
        if (event.key === 'Escape' && button.getAttribute('aria-expanded') === 'true') {
            event.preventDefault();
            event.stopImmediatePropagation();
            close();
        }
    }, { ...options, capture: true });
}
