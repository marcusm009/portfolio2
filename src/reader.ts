import { net } from './reveal-state';

export function createPanels() {
    const template = document.querySelector<HTMLTemplateElement>('#reader')!;
    return net.map(([slug,label]) => {
        const panel = document.createElement('section');
        const source = document.getElementById('section-' + slug) ?? document.createElement('section');
        const toggle = document.createElement('button');
        toggle.textContent = 'Expand';
        toggle.setAttribute('aria-expanded', 'false');
        const body = template.content.firstElementChild!.cloneNode(false) as HTMLElement;
        body.removeAttribute('id');
        body.setAttribute('aria-label', label);
        body.append(...Array.from(source.children, child => child.cloneNode(true)));
        panel.append(toggle, body);
        return panel;
    });
}

export function readerFor(panels: HTMLElement[], lock: (reading: boolean) => void, options: AddEventListenerOptions) {
    let expanded: HTMLElement | undefined;
    let savedScroll = 0;
    let reading = false;
    const hovering = new Set<HTMLElement>();
    function refresh() {
        const active = !!expanded || panels.some(panel => !panel.hidden &&
            (hovering.has(panel) || panel.contains(document.activeElement)));
        if (reading === active) return;
        reading = active;
        lock(active);
    }
    function toggle(panel: HTMLElement) {
        const button = panel.querySelector('button')!;
        const body = panel.querySelector<HTMLElement>('.reading')!;
        const opening = !expanded;
        if (opening) savedScroll = body.scrollTop;
        const fraction = body.scrollTop / Math.max(1, body.scrollHeight - body.clientHeight);
        expanded = opening ? panel : undefined;
        panel.classList.toggle('expanded', opening);
        panels.forEach(other => { other.inert = opening && other !== panel; });
        button.textContent = opening ? 'Close' : 'Expand';
        button.setAttribute('aria-expanded', String(opening));
        body.scrollTop = opening ? fraction * (body.scrollHeight - body.clientHeight) : savedScroll;
        (opening ? body : button).focus({ preventScroll: true });
        refresh();
    }
    for (const panel of panels) {
        panel.querySelector('button')!.addEventListener('click', () => toggle(panel), options);
        panel.addEventListener('pointerenter', event => {
            if (event.pointerType !== 'touch') hovering.add(panel);
            refresh();
        }, options);
        panel.addEventListener('pointerleave', () => { hovering.delete(panel); refresh(); }, options);
        panel.addEventListener('focusin', refresh, options);
        panel.addEventListener('focusout', () => queueMicrotask(refresh), options);
    }
    function close() { if (expanded) toggle(expanded); }
    window.addEventListener('keydown', event => {
        if (event.key === 'Escape') close();
    }, options);
    return { close, refresh, get reading() { return reading; }, get expanded() { return !!expanded; } };
}


const bonuses = [
    ['The original board', 'The first portfolio stored its puzzles in tab-separated text files. An x marked a tile, s marked the start and g marked the goal. The bridge in Level 2 echoes the narrow crossing on the Projects board.'],
    ['Inside the prism', 'The block rolls around one edge at a time. At each landing its center snaps to a tile or halfway between two tiles. The six pages are ordinary HTML projected onto the block, so you can still select text and follow links.'],
];

export function showProgress(panels: HTMLElement[], cleared: number) {
    bonuses.forEach(([title, copy], i) => {
        const [slug, label] = net[4 + i];
        const button = document.querySelector<HTMLButtonElement>(`[data-face="${slug}"]`)!;
        const locked = cleared <= i;
        const hint = `Beat Level ${i + 1} to unlock`;
        button.textContent = label + (locked ? ' 🔒' : ' ✓');
        button.title = locked ? hint : title;
        button.setAttribute('aria-label', label + ' · ' + button.title);
        const heading = document.createElement('h2');
        const text = document.createElement('p');
        heading.textContent = locked ? label + ' locked' : title;
        text.textContent = locked ? hint + '. Choose Play and land upright on the red ring.' : copy;
        panels[4 + i].querySelector('.reading')!.replaceChildren(heading, text);
    });
    document.getElementById('progress')!.textContent = cleared === 2
        ? 'Both caps unlocked' : `Beat Level ${cleared + 1} to unlock ${cleared ? 'Bottom' : 'Top'}`;
}
