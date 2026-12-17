import { net } from './reveal-state';

export function createPanels() {
    const template = document.querySelector<HTMLTemplateElement>('#reader')!;
    return net.map(([slug,label]) => {
        const panel = document.createElement('section');
        panel.setAttribute('aria-label', label);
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

export function readerFor(panels: HTMLElement[], options: AddEventListenerOptions) {
    let expanded: HTMLElement | undefined;
    let savedScroll = 0;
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
    }
    for (const panel of panels) {
        panel.querySelector('button')!.addEventListener('click', () => toggle(panel), options);
    }
    function close() { if (expanded) toggle(expanded); }
    window.addEventListener('keydown', event => {
        if (event.key === 'Escape' && !document.querySelector('.gallery[open]')) close();
    }, options);
    return { close };
}


const bonuses = [
    ['The original board', 'The first portfolio stored its puzzles in tab-separated text files. An x marked a tile, s marked the start and g marked the goal. The bridge in Level 2 echoes the narrow crossing on the Projects board.'],
    ['Inside the prism', 'The block rolls around one edge at a time. At each landing its center snaps to a tile or halfway between two tiles. The rail holds the articles upright in one reading window. Once packed, the stone case and its brass straps are solid 3D shapes.'],
];

export function showProgress(panels: HTMLElement[], cleared: number) {
    bonuses.forEach(([title, copy], i) => {
        const [slug, label] = net[4 + i];
        const button = document.querySelector<HTMLButtonElement>(`[data-face="${slug}"]`)!;
        button.hidden = cleared <= i;
        const panel = panels[4 + i];
        panel.querySelector('button')!.hidden = button.hidden;
        const body = panel.querySelector('.reading')!;
        if (button.hidden) {
            body.replaceChildren();
            return;
        }
        button.textContent = label + ' ✓';
        button.title = title;
        button.setAttribute('aria-label', label + ' · ' + title);
        const heading = document.createElement('h2');
        const text = document.createElement('p');
        heading.textContent = title;
        text.textContent = copy;
        body.replaceChildren(heading, text);
    });
}
