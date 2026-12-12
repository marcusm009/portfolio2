import { adjacent, initial, modeFor, neighbor, net, route, unlock, visit } from './reveal-state';
import { gestures } from './gestures';
import { plainPath } from './faces';
import type { revealCamera } from './reveal-camera';

export function guide(panels: HTMLElement[], camera: ReturnType<typeof revealCamera>,
    play: (active: boolean) => void, transition: () => void, options: AddEventListenerOptions) {
    const scene = document.querySelector<HTMLElement>('.scene')!;
    const page = document.getElementById('page')!;
    const button = document.getElementById('unlock')!;
    const plain = document.querySelector<HTMLAnchorElement>('#plain')!;
    const buttons = net.map(([slug,,x,y]) => {
        const cell = document.querySelector<HTMLButtonElement>(`[data-face="${slug}"]`)!;
        cell.style.gridArea = `${y} / ${x}`;
        return cell;
    });
    const key = 'portfolio-transition';
    let saved = null;
    try { saved = localStorage.getItem(key); } catch { /* Storage may be disabled. */ }
    const mode = modeFor(location.search, saved, import.meta.env.VITE_TRANSITION_MODE);

    let state = initial;
    let target = 0;
    let pending: number | undefined;
    let motion: 'read' | 'open' | undefined;
    const pause = gestures(page, direction => {
        const next = adjacent(state.face,direction);
        if (next !== undefined) select(next);
    }, options);

    function display(kind: 'read' | 'open' | 'play' | 'page') {
        scene.dataset.view = kind;
        page.hidden = kind !== 'page';
        panels.forEach(panel => { panel.inert = kind !== 'play'; });
        button.hidden = kind === 'play' || kind === 'open';

        buttons.forEach((cell,i) => {
            if (i === target && (kind === 'read' || kind === 'page')) cell.setAttribute('aria-current','page');
            else cell.removeAttribute('aria-current');
        });
    }
    function open() {
        transition();
        state = unlock(state);
        motion = 'open';
        display(motion);
        camera.open();
    }
    function landed(focus: boolean) {
        motion = undefined;
        if (pending !== undefined) {
            const next = pending;
            pending = undefined;
            state = { ...state, face: target };
            select(next);
            return;
        }
        state = visit(state,target);
        if (state.playing) return open();
        const source = panels[target].querySelector('.reading')!;
        page.replaceChildren(...Array.from(source.children, child => child.cloneNode(true)));
        page.setAttribute('aria-label',net[target][1]);
        display('page');
        page.scrollTop = 0;
        if (focus) page.focus({preventScroll:true});
    }
    function select(index: number, startup = false) {
        if (motion) {
            pending = index;
            return;
        }
        if (!startup && index !== state.face) transition();
        target = index;
        const hash = '#' + net[index][0];
        if (location.hash !== hash && (!startup || location.hash)) history.replaceState(history.state,'',hash);
        plain.href = import.meta.env.BASE_URL + plainPath(index);
        const snap = startup || state.playing || index === state.face;
        if (state.playing) play(false);
        motion = 'read';
        display(motion);
        camera.read(index,state.face,mode,snap);
        if (snap) landed(!startup);
        else pause();
    }
    buttons.forEach((cell,i) => {
        cell.addEventListener('click', () => select(i), options);
        cell.addEventListener('keydown', event => {
            if (!event.key.startsWith('Arrow') || event.metaKey || event.altKey || event.ctrlKey) return;
            event.preventDefault();
            buttons[neighbor(i, event.key)]?.focus();
        }, options);
    });
    page.addEventListener('keydown', event => {
        if (event.key === 'Escape') buttons[target].focus();
    }, options);
    button.addEventListener('click', () => {
        pending = undefined;
        open();
    }, options);
    window.addEventListener('hashchange', () => {
        const id = route(location.hash);
        if (id >= 0) select(id);
    }, options);
    select(Math.max(0,route(location.hash)),true);
    return {
        select,
        get playing() { return scene.dataset.view === 'play'; },
        resize() {
            if (!motion && !state.playing) camera.read(target,target,mode,true);
        },
        advance(dt: number, reduced: boolean) {
            if (!camera.advance(dt,reduced)) return;
            if (motion === 'read') landed(true);
            else {
                motion = undefined;
                display('play');
                play(true);
                if (pending !== undefined) {
                    const next = pending;
                    pending = undefined;
                    select(next);
                }
            }
        },
    };
}
