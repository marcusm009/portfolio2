import './style.css';


const canvas = document.querySelector('canvas')!;
const status = document.getElementById('status')!;
let disposed = false;
let stop: (() => void) | undefined;
function onPageHide(event: PageTransitionEvent) {
    if (!event.persisted) dispose();
}
function dispose() {
    window.removeEventListener('pagehide', onPageHide);
    disposed = true;
    stop?.();
    stop = undefined;
}
window.addEventListener('pagehide', onPageHide);
import.meta.hot?.dispose(dispose);
import('./App').then(async ({ start }) => {
    if (disposed) return;
    const cleanup = await start(canvas, status);
    if (disposed) cleanup();
    else stop = cleanup;
}).catch(error => {
    console.error(error);
    status.textContent = 'Could not start the 3D scene. Check WebGL support and reload to retry loading physics.';
});
