import './topbar.css';

export function setupTopbar(toolbar: HTMLElement, options: AddEventListenerOptions) {
    const mode = new URLSearchParams(location.search).get('topbar') ?? '';
    if (mode !== 'slim' && mode !== 'toggle') return;

    const portrait = matchMedia('(max-width: 849px) and (orientation: portrait)');
    const button = document.createElement('button');
    button.id = 'topbar-button';
    const slim = mode === 'slim';
    button.setAttribute('aria-controls', slim ? 'jump' : 'brand toolbar view');
    if (slim) {
        button.textContent = 'Faces';
        toolbar.prepend(button);
    } else toolbar.after(button);

    function expand(open: boolean) {
        button.setAttribute('aria-expanded', String(open));
        if (!slim) button.setAttribute('aria-label', open ? 'Hide top bar' : 'Show top bar');
    }
    function reset() {
        expand(!slim);
        if (portrait.matches) document.body.dataset.topbar = mode;
        else delete document.body.dataset.topbar;
    }
    reset();
    portrait.addEventListener('change', reset, options);
    options.signal?.addEventListener('abort', () => {
        button.remove();
        delete document.body.dataset.topbar;
    });
    button.addEventListener('click', () => {
        const open = button.getAttribute('aria-expanded') !== 'true';
        expand(open);
        if (slim && open) {
            const active = toolbar.querySelector<HTMLElement>('[aria-current]');
            (active ?? toolbar.querySelector<HTMLElement>('#jump button:not([hidden])'))?.focus();
        }
    }, options);

    if (!slim) return;
    const jump = document.getElementById('jump')!;
    function close() {
        if (!portrait.matches) return;
        if (jump.contains(document.activeElement)) button.focus({ preventScroll: true });
        expand(false);
    }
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
