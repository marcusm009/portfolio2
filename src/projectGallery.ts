import { slide } from './gallery-state';

export function gallery(root:HTMLElement, aperture?:HTMLElement) {
    const images = Array.from(root.querySelectorAll<HTMLImageElement>('article figure img'));
    images.forEach((image, index) => {
        const trigger = document.createElement('button');
        trigger.className = 'preview';
        trigger.dataset.slide = String(index);
        trigger.setAttribute('aria-haspopup', 'dialog');
        trigger.setAttribute('aria-label', 'Enlarge ' + image.alt);
        image.replaceWith(trigger);
        trigger.append(image);
    });

    const dialog = document.createElement('dialog');
    dialog.className = 'gallery';
    dialog.setAttribute('aria-label', 'Project screenshots');
    dialog.innerHTML = `
        <header><strong role="status"></strong><button autofocus>Close</button></header>
        <div tabindex="0" role="region" aria-label="Screenshot" aria-describedby="gallery-caption"><img alt=""></div>
        <p id="gallery-caption"></p>
        <footer>
            <button>← Previous</button>
            <button aria-pressed="false">Zoom 2×</button>
            <button>Next →</button>
        </footer>`;
    (aperture ?? document.body).append(dialog);
    const [close, previous, zoom, next] = dialog.querySelectorAll('button');
    const frame = dialog.querySelector('div')!;
    const photo = dialog.querySelector('img')!;
    let current = 0;

    function magnify(on: boolean) {
        zoom.setAttribute('aria-pressed', String(on));
        frame.classList.toggle('zoomed', on);
        frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
        frame.scrollTop = (frame.scrollHeight - frame.clientHeight) / 2;
    }

    function show(index: number) {
        current = index;
        const source = images[index];
        photo.src = source.src;
        photo.alt = source.alt;
        const article = source.closest('article')!;
        const title = article.querySelector('h2')!.textContent;
        dialog.querySelector('p')!.textContent = article.querySelector('figcaption')!.textContent;
        dialog.querySelector('strong')!.textContent = `${index + 1} / ${images.length} · ${title}`;
        magnify(false);
    }

    root.onclick = event => {
        const trigger = event.target instanceof Element && event.target.closest<HTMLButtonElement>('.preview');
        if (!trigger) return;
        // WebKit does not focus tapped buttons before native dialog restoration.
        trigger.focus({ preventScroll: true });
        show(Number(trigger.dataset.slide));
        if (aperture) {
            // Stay inside the clipped HtmlMesh instead of using the top layer.
            root.inert = true;
            dialog.show();
            close.focus({ preventScroll: true });
        } else dialog.showModal();
        magnify(false);
    };
    function dismiss() {
        if (!dialog.open) return false;
        dialog.close();
        if (aperture) {
            root.inert = false;
            images[current].parentElement!.focus({ preventScroll: true });
        }
        return true;
    }
    close.onclick = dismiss;
    previous.onclick = () => show(slide(current, -1, images.length));
    next.onclick = () => show(slide(current, 1, images.length));
    zoom.onclick = () => magnify(!frame.classList.contains('zoomed'));
    dialog.addEventListener('keydown', event => {
        if (aperture && event.key === 'Escape') {
            event.preventDefault();
            dismiss();
        }
        event.stopPropagation();
        if (event.target === frame && frame.classList.contains('zoomed')) return;
        if (event.key === 'ArrowLeft') previous.click();
        if (event.key === 'ArrowRight') next.click();
    });
    return {dialog, dismiss};
}
