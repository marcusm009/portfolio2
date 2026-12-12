import type { preferences } from './preferences';

const tones = {
    tap: [520], roll: [145, 98], face: [330, 440],
    complete: [392, 494, 587], unlock: [784, 988, 1175],
};

export function effects(settings: ReturnType<typeof preferences>, options: AddEventListenerOptions) {
    const button = document.querySelector<HTMLButtonElement>('#sound')!;
    let enabled = settings.enabled;
    let context: AudioContext | undefined;
    function render() {
        button.textContent = enabled ? 'Sound on' : 'Sound off';
        button.setAttribute('aria-pressed', String(enabled));
    }
    function activate() {
        if (!enabled || !window.AudioContext) return;
        try {
            context ??= new AudioContext();
            if (context.state === 'suspended') void context.resume().catch(() => {});
        } catch { /* Audio is optional. */ }
    }
    function play(effect: keyof typeof tones) {
        const ctx = context;
        if (!enabled || !ctx) return;
        try {
            tones[effect].forEach((frequency, i) => {
                const start = ctx.currentTime + (effect === 'unlock' ? .28 : 0) + i * .08;
                const oscillator = ctx.createOscillator();
                const gain = ctx.createGain();
                oscillator.frequency.value = frequency;
                gain.gain.setValueAtTime(0, start);
                gain.gain.linearRampToValueAtTime(.045, start + .006);
                gain.gain.exponentialRampToValueAtTime(.0001, start + .12);
                oscillator.connect(gain).connect(ctx.destination);
                oscillator.start(start);
                oscillator.stop(start + .13);
            });
        } catch { /* Never interrupt navigation or play. */ }
    }
    function close() {
        void context?.close().catch(() => {});
        context = undefined;
    }
    render();
    button.disabled = !window.AudioContext;
    button.addEventListener('click', () => {
        enabled = !enabled;
        settings.saveSound(enabled);
        render();
        if (!enabled) close();
    }, options);
    document.addEventListener('keydown', activate, options);
    document.addEventListener('pointerdown', activate, options);
    document.addEventListener('click', event => {
        activate();
        if (event.target instanceof Element && event.target.closest('button:not([data-roll]):not([data-face])')) play('tap');
    }, options);
    options.signal?.addEventListener('abort', close, { once: true });
    return play;
}
