import { headroom } from './headroom';
import { adjacent } from './page-navigation';
import { net, route } from './reveal-state';
import { gestures } from './gestures';

export function guide(panels: HTMLElement[], collapse: () => void,
    play: () => void, transition: () => void, options: AddEventListenerOptions) {
    const scene = document.querySelector<HTMLElement>('.scene')!;
    const toolbar = document.getElementById('toolbar')!;
    const slot = document.getElementById('window')!;
    const paused = document.getElementById('paused-pages')!;
    const stones = document.getElementById('stones')!;
    const room = document.getElementById('mailroom')!;
    const buttons = net.map(([slug]) => document.querySelector<HTMLButtonElement>(`[data-face="${slug}"]`)!);
    const tabs = net.map(([,label],i) => {
        const tab = document.createElement('button');
        tab.textContent = label;
        tab.onclick = () => select(i);
        paused.querySelector('nav')!.append(tab);
        return tab;
    });
    const bodies = panels.map(panel => panel.querySelector<HTMLElement>('.reading')!);
    slot.append(...panels);
    const tablets = net.slice(0,4).map(([,label],i) => {
        const slab = document.createElement('b');
        slab.textContent = label[0];
        slab.style.setProperty('--i',String(i));
        stones.append(slab);
        return slab;
    });
    let current = 0;
    let header = { hidden: false, anchor: 0 };
    function showHeader() {
        header = { hidden: false, anchor: bodies[current].scrollTop };
        document.body.classList.remove('header-hidden');
    }
    document.getElementById('brand')!.addEventListener('focusin',showHeader,options);
    toolbar.addEventListener('focusin',showHeader,options);
    for (const body of bodies) {
        body.addEventListener('scroll', () => {
            if (scene.dataset.view !== 'page' || body !== bodies[current] || toolbar.contains(document.activeElement)) return;
            document.body.style.setProperty('--header', toolbar.offsetHeight + 'px');
            header = headroom(header, body.scrollTop, toolbar.offsetHeight);
            document.body.classList.toggle('header-hidden',header.hidden);
        },options);
    }
    function select(index: number, startup = false) {
        if (index < 0 || buttons[index].hidden) index = 0;
        if (!startup && index !== current) transition();
        collapse();
        current = index;
        panels.forEach((panel,i) => {
            panel.hidden = i !== index;
            panel.inert = i !== index;
            if (i === index) bodies[i].id = 'page';
            else bodies[i].removeAttribute('id');
            for (const item of [buttons[i],tabs[i]]) {
                if (i === index) item.setAttribute('aria-current','page');
                else item.removeAttribute('aria-current');
            }
        });
        tablets.forEach((slab,i) => {
            slab.style.setProperty('--offset',String(index >= 4 ? i-4 : i <= index ? i-index : i-index-4));
            slab.classList.toggle('selected',i === index);
        });
        document.getElementById('stop')!.textContent = net[index][1] + (index < 4 ? ` · ${index+1}/4` : ' · Bonus');
        const hash = '#' + net[index][0];
        if (location.hash !== hash && (!startup || location.hash)) history.replaceState(history.state,'',hash);
        showHeader();
        if (!startup) bodies[index].focus({preventScroll:true});
    }
    function step(direction: -1 | 1) {
        const next = adjacent(current,direction,i => !buttons[i].hidden);
        if (next !== undefined) select(next);
    }
    gestures(scene,step,options);
    document.getElementById('prev')!.addEventListener('click',() => step(-1),options);
    document.getElementById('next')!.addEventListener('click',() => step(1),options);
    buttons.forEach((button,i) => {
        button.addEventListener('click',() => select(i),options);
        button.addEventListener('keydown',event => {
            if (!['ArrowLeft','ArrowRight'].includes(event.key)) return;
            event.preventDefault();
            const row = Array.from(toolbar.querySelectorAll<HTMLButtonElement>('[data-face]:not([hidden])'));
            row[(row.indexOf(button) + (event.key === 'ArrowLeft' ? -1 : 1) + row.length) % row.length].focus();
        },options);
    });
    document.getElementById('brand')!.addEventListener('click',event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        if (scene.dataset.view === 'play') {
            document.getElementById('pause')!.click();
            if (!document.querySelector('#pause-menu[open]')) return;
            document.getElementById('portfolio')!.click();
        }
        select(0);
        bodies[0].scrollTop = 0;
    },options);
    window.addEventListener('hashchange',() => {
        if (scene.dataset.view === 'page') select(route(location.hash));
    },options);
    scene.addEventListener('keydown',event => {
        if (event.key === 'Escape' && scene.dataset.view === 'page' && !slot.querySelector('.expanded')) {
            (document.getElementById('topbar-button') ?? buttons[current]).focus();
        }
    },options);
    document.getElementById('portfolio')!.addEventListener('click',() => {
        tabs.forEach((tab,i) => tab.hidden = buttons[i].hidden);
        if (buttons[current].hidden) select(0);
        paused.hidden = false;
        bodies[current].focus({preventScroll:true});
    },options);
    scene.dataset.view = 'page';
    select(route(location.hash),true);
    let started = 0;
    document.getElementById('unlock')!.addEventListener('click',() => {
        if (scene.dataset.view !== 'page') return;
        collapse();
        showHeader();
        transition();
        scene.dataset.view = 'packing';
        room.inert = toolbar.inert = true;
        // Keep the reading window fixed while its controls retract.
        document.getElementById('topbar-button')?.setAttribute('aria-expanded','false');
        started = performance.now();
    },options);
    return {
        get playing() { return scene.dataset.view === 'play'; },
        launchHeight(reduced: boolean) {
            if (scene.dataset.view !== 'packing') return 0;
            const elapsed = performance.now() - started;
            if (!reduced && elapsed < 1200) return 1.6 * (1 - Math.max(0,(elapsed-900)/300)**2);
            paused.append(...panels);
            scene.dataset.view = 'play';
            play();
            return 0;
        },
    };
}
