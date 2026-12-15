import { resumeState } from './continue';
import type { Cue } from './sound';
import { levels, levelStatus } from './levels';

export function levelScreens(load: (index: number) => void, sound: (cue: Cue) => void, pause: (active: boolean) => void,
    options: AddEventListenerOptions, best: (index: number) => number | undefined) {
    const intro = document.getElementById('intro')!;
    const catalog = document.getElementById('catalog')!;
    const resume = document.getElementById('continue')!;
    const bests = document.getElementById('bests')!;
    const grid = document.getElementById('grid')!;
    const canvas = document.getElementById('renderCanvas')!;
    const play = document.querySelectorAll<HTMLElement>('#stage, #view, #controls');
    let timeout: number | undefined;
    function show(screen?: HTMLElement) {
        clearTimeout(timeout);
        intro.hidden = screen !== intro;
        catalog.hidden = screen !== catalog;
        play.forEach(node => node.inert = !!screen);
        pause(!!screen);
    }
    function close() {
        if (!catalog.hidden) sound('close');
        const target = catalog.hidden ? canvas : document.getElementById('pause')!;
        show();
        target.focus({ preventScroll: true });
    }
    function open() {
        sound('open');
        show(catalog);
        const target = resume.hidden ? grid.querySelector<HTMLElement>('[aria-current]')! : resume;
        target.focus();
    }

    catalog.addEventListener('click', event => {
        if (event.target === catalog || event.target === document.getElementById('close-levels')) close();
    }, options);
    intro.addEventListener('click', close, options);
    window.addEventListener('keydown', event => {
        if (intro.hidden && (catalog.hidden || event.key !== 'Escape')) return;
        if (!intro.hidden && event.target instanceof Element && event.target.closest('#toolbar')) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        close();
    }, { ...options, capture: true });
    options.signal?.addEventListener('abort', () => show(), { once: true });
    return {
        get active() { return !intro.hidden || !catalog.hidden; },
        open,
        hide: () => show(),
        refresh(current: number, cleared: number) {
            const { index, label } = resumeState(cleared);
            resume.hidden = !label;
            resume.textContent = label;
            resume.onclick = label ? () => { sound('select'); load(index); } : null;
            const scores = levels.map((_, i) => best(i));
            const count = scores.filter(Boolean).length;
            bests.querySelector('strong')!.textContent = count === levels.length
                ? 'Full set! All ' + count + ' personal bests'
                : `Personal bests · ${count} of ${levels.length}`;
            bests.querySelector('div')!.replaceChildren(...scores.map((moves, i) => {
                const tile = document.createElement('span');
                tile.textContent = String(i + 1);
                tile.classList.toggle('earned', !!moves);
                return tile;
            }));
            grid.replaceChildren(...levels.map(({ name }, index) => {
                const button = document.createElement('button');
                const status = levelStatus(index, cleared);
                button.disabled = status === 'locked';
                const moves = scores[index];
                const label = moves ? `Best ${moves}` : '';
                button.setAttribute('aria-label', `Level ${index + 1}, ${name}, ${label ? label + ', ' : ''}${status}`);
                if (current === index) button.setAttribute('aria-current', 'true');
                const number = document.createElement('b');
                number.textContent = String(index + 1) + (button.disabled ? ' 🔒' : status === 'cleared' ? ' ✓' : '');
                button.append(number, name);
                if (label) {
                    const badge = document.createElement('small');
                    badge.textContent = label;
                    button.append(badge);
                }
                button.addEventListener('click', () => { sound('select'); load(index); });
                button.addEventListener('pointerenter', () => { if (!button.disabled) sound('tick'); });
                return button;
            }));
        },
        start(index: number, hint: string) {
            const label = 'Level ' + (index + 1);
            const name = levels[index].name;
            intro.querySelector('strong')!.textContent = label;
            intro.querySelector('h2')!.textContent = name;
            intro.querySelector('p')!.textContent = hint;
            intro.setAttribute('aria-label', label + ': ' + name);
            sound('intro');
            show(intro);
            intro.focus({ preventScroll: true });
            timeout = window.setTimeout(close, 1700);
        },
    };
}
