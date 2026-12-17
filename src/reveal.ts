import { headroom } from './headroom';
import { adjacent } from './page-navigation';
import { flightMs, handoff, initial, modeFor, neighbor, net, route, unlock, visit } from './reveal-state';
import { gestures } from './gestures';
import type { revealCamera } from './reveal-camera';

export function guide(panels: HTMLElement[], camera: ReturnType<typeof revealCamera>,
    play: (active: boolean) => void, transition: () => void, options: AddEventListenerOptions) {
    const scene = document.querySelector<HTMLElement>('.scene')!;
    const bodies = panels.map(panel => panel.querySelector<HTMLElement>('.reading')!);
    const stage = document.getElementById('stage')!;
    const toolbar = document.getElementById('toolbar')!;
    let headerHeight = 0;
    let header = { hidden: false, anchor: 0 };
    function showHeader() {
        header = { hidden: false, anchor: scene.querySelector('#page')?.scrollTop ?? 0 };
        document.body.classList.remove('header-hidden');
    }
    const brand = document.getElementById('brand')!;
    brand.addEventListener('focusin', showHeader, options);
    brand.addEventListener('click', event => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        bodies[0].scrollTop = 0;
        select(0);
    }, options);
    toolbar.addEventListener('focusin', showHeader, options);
    for (const body of bodies) {
        body.addEventListener('scroll', () => {
            if (body.id !== 'page' || toolbar.contains(document.activeElement)) return;
            // The manual toggle owns visibility while this preview is active.
            if (document.body.dataset.topbar === 'toggle') return;
            const top = Math.min(body.scrollTop, body.scrollHeight - body.clientHeight);
            header = headroom(header, top, headerHeight);
            document.body.classList.toggle('header-hidden', header.hidden);
        }, options);
    }
    // Move the whole projection (canvas and HTML) together. Keep the backing
    // buffer fixed during travel, including when the board has a side rail.
    const layout = new ResizeObserver(() => {
        const bounds = scene.getBoundingClientRect();
        headerHeight = bounds.top + toolbar.offsetHeight;
        document.body.style.setProperty('--header', headerHeight + 'px');
        showHeader();
        const slot = bounds.height - toolbar.offsetHeight;
        stage.style.setProperty('--dx', ((bounds.width-stage.offsetWidth)/2-stage.offsetLeft) + 'px');
        stage.style.setProperty('--dy', (bounds.height-slot/2-stage.offsetHeight/2-stage.offsetTop) + 'px');
        stage.style.setProperty('--fit', String(Math.min(1,slot/stage.offsetHeight)));
    });
    layout.observe(scene);
    layout.observe(stage);
    layout.observe(toolbar);
    options.signal?.addEventListener('abort', () => {
        layout.disconnect();
        document.body.style.removeProperty('--header');
        showHeader();
    });
    let elapsed = 0, flight = 0, source = 0, leaving = false;
    function dock(index: number, value: number) {
        stage.classList.toggle('docking', value > 0);
        scene.style.setProperty('--dock', String(value));
        panels[index].style.setProperty('--dock', String(value));
    }
    function begin(fromPage: boolean) {
        source = target;
        leaving = fromPage;
        elapsed = flight = 0;
    }
    const button = document.querySelector<HTMLButtonElement>('#unlock')!;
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
    let autoPlay = true;
    gestures(scene, direction => {
        const next = adjacent(state.face, direction, i => !buttons[i].hidden);
        if (next !== undefined) select(next, 'reader');
    }, options);

    function display(kind: 'read' | 'open' | 'play' | 'page') {
        scene.dataset.view = kind;
        panels.forEach((panel,i) => {
            const current = kind === 'page' && target === i;
            panel.inert = kind !== 'play' && !current;
            if (current) bodies[i].id = 'page';
            else bodies[i].removeAttribute('id');
        });
        showHeader();
        button.hidden = kind === 'play';
        button.disabled = kind !== 'page';

        buttons.forEach((cell,i) => {
            if (i === target && (kind === 'read' || kind === 'page')) cell.setAttribute('aria-current','page');
            else cell.removeAttribute('aria-current');
        });
    }
    function open() {
        transition();
        state = unlock(state);
        motion = 'open';
        begin(true);
        display(motion);
        camera.open();
    }
    function landed(focus: boolean) {
        motion = undefined;
        if (pending !== undefined) {
            const next = pending;
            pending = undefined;
            state = { ...state, face: target, playing: false };
            select(next);
            return;
        }
        state = visit(state, target, autoPlay);
        if (state.playing) return open();
        const page = bodies[target];
        display('page');
        if (focus) page.focus({preventScroll:true});
    }
    function select(index: number, sourceKind: 'startup' | 'reader' | 'menu' = 'menu') {
        const startup = sourceKind === 'startup';
        if (buttons[index].hidden) {
            if (!startup) return;
            index = 0;
        }
        if (motion) {
            pending = index;
            return;
        }
        if (!startup && index !== state.face) transition();
        autoPlay = sourceKind !== 'reader';
        const board = state.playing;
        motion = 'read';
        begin(!board);
        target = index;
        const hash = '#' + net[index][0];
        if (location.hash !== hash && (!startup || location.hash)) history.replaceState(history.state,'',hash);
        const snap = startup || (!board && index === state.face);
        if (board) {
            camera.approach(index, mode);
            play(false);
            camera.advance(0,false);
        } else {
            if (index !== source) bodies[index].scrollTop = 0;
            camera.read(index,state.face,mode,snap);
        }
        display(motion);
        if (snap) {
            dock(index,1);
            landed(!startup);
        }
    }
    buttons.forEach((cell,i) => {
        cell.addEventListener('click', () => select(i), options);
        cell.addEventListener('keydown', event => {
            if (!event.key.startsWith('Arrow') || event.shiftKey || event.metaKey || event.altKey || event.ctrlKey) return;
            event.preventDefault();
            buttons[neighbor(i, event.key)]?.focus();
        }, options);
    });
    scene.addEventListener('keydown', event => {
        if (event.key !== 'Escape' || event.target !== bodies[target]) return;
        const trigger = document.getElementById('topbar-button');
        if (document.body.dataset.topbar && trigger?.getAttribute('aria-expanded') === 'false') trigger.focus();
        else buttons[target].focus();
    }, options);
    button.addEventListener('click', () => {
        if (motion) return;
        pending = undefined;
        open();
    }, options);
    window.addEventListener('hashchange', () => {
        const id = route(location.hash);
        if (id >= 0) select(id);
    }, options);
    select(Math.max(0,route(location.hash)), 'startup');
    return {
        select,
        get playing() { return scene.dataset.view === 'play'; },
        resize() {
            if (!motion && !state.playing) camera.read(target,target,mode,true);
        },
        advance(dt: number, reduced: boolean) {
            if (!motion) return;
            elapsed += Math.min(dt, reduced ? 24 : 50);
            const frame = handoff(elapsed, leaving, motion === 'read', reduced);
            stage.style.opacity = String(frame.opacity);
            const board = !leaving ? 1 - frame.flight : motion === 'open' ? frame.flight : 0;
            scene.style.setProperty('--board', String(board*board*(3-2*board)));
            if (frame.flight > flight) {
                if (leaving) dock(source,0);
                camera.advance((frame.flight - flight) * flightMs, frame.flight === 1);
                flight = frame.flight;
            }
            if (!flight && leaving) dock(source,frame.dock);
            if (flight === 1 && motion === 'read') dock(target,frame.dock);
            if (!frame.done) return;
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
