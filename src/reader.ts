import { net } from './reveal-state';

export function createPanels() {
    return net.map(([slug,label]) => {
        const panel = document.createElement('section');
        const source = document.getElementById('section-' + slug) ?? document.createElement('section');
        if (!source.childElementCount) {
            const title = document.createElement('h2');
            title.textContent = label;
            const hint = document.createElement('p');
            hint.textContent = 'Choose a section above to read the portfolio.';
            source.append(title, hint);
        }
        const toggle = document.createElement('button');
        toggle.textContent = 'Expand';
        toggle.setAttribute('aria-expanded', 'false');
        const body = document.createElement('div');
        body.className = 'reading';
        body.tabIndex = 0;
        body.setAttribute('role', 'region');
        body.setAttribute('aria-label', source.querySelector('h2')!.textContent!);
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
