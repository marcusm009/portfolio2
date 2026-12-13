import "./gallery";
import { legacyTarget } from './legacy';
import { faces, parseFace, plainPath, syncFace } from './faces';

import { transition, type State } from './loading';

const legacy = legacyTarget(location.search);
if (legacy) history.replaceState(history.state, '', import.meta.env.BASE_URL + legacy);

const plain = document.querySelector<HTMLAnchorElement>('#plain')!;
function updatePlain() {
    plain.href = import.meta.env.BASE_URL + plainPath(parseFace(location.hash));
}
updatePlain();
window.addEventListener('hashchange', updatePlain);
const scene = document.querySelector<HTMLElement>('.scene')!;
const entryExpired = document.body.dataset.state === 'fallback';
document.body.dataset.state = 'loading';
const canvas = document.querySelector('canvas')!;
const status = document.getElementById('status')!;
let state: State = 'loading';
const deadline = window.setTimeout(() => notify('startup'), 20000);
function notify(event: Parameters<typeof transition>[1]) {
    if (disposed) return;
    state = transition(state, event);
    if (state === 'ready') clearTimeout(deadline);
    document.body.dataset.state = state;
    scene.inert = state !== 'ready';
    status.textContent = state === 'lost' ? 'Restoring graphics…' : '';
    if (state === 'fallback') {
        document.querySelector<HTMLDialogElement>('#hints')?.close();
        dispose();
        const card = document.getElementById('fallback')!;
        card.hidden = false;
        card.focus();
        const scrollToFace = () => {
            const index = parseFace(location.hash);
            // replaceState can change the fragment without updating CSS :target.
            card.querySelector('[aria-current]')?.removeAttribute('aria-current');
            updatePlain();
            if (index === undefined) return;
            syncFace(index);
            const section = document.getElementById('section-' + faces[index])!;
            section.setAttribute('aria-current', 'location');
            section.scrollIntoView({ block: 'start' });
        };
        scrollToFace();
        window.addEventListener('hashchange', scrollToFace);
        stop = () => window.removeEventListener('hashchange', scrollToFace);
        window.addEventListener('pagehide', onPageHide);
    }
}
let disposed = false;
let stop: (() => void) | undefined;
function onPageHide(event: PageTransitionEvent) {
    if (!event.persisted) dispose();
}
function dispose() {
    window.removeEventListener('pagehide', onPageHide);
    window.removeEventListener('hashchange', updatePlain);
    clearTimeout(deadline);
    disposed = true;
    stop?.();
    stop = undefined;
}
window.addEventListener('pagehide', onPageHide);
import.meta.hot?.dispose(dispose);
if (entryExpired) notify('startup');
else import('./App').then(async ({ start }) => {
    if (disposed) return;
    const cleanup = await start(canvas, notify, () => disposed);
    if (!cleanup) return;
    if (disposed) cleanup();
    else stop = cleanup;
}).catch(error => {
    console.error(error);
    notify('error');
});
