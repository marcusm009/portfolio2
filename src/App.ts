import { bridgeColors } from './bridgeColors';
import { autoSnap } from './auto-snap';
import { resumeState } from './continue';
import { recordHud } from './record-hud';
import { levelScreens } from './level-screens';
import { boardDirection, playSwipe } from './play-swipe';
import { pauseMenu } from './pause';
import { advance, initial, timeout } from './konami';
import { complete, completeAll, levels } from './levels';
import { finished } from './puzzle';
import { preferences } from './preferences';
import { effects } from './sound';
import { guide } from './reveal';
import { revealCamera } from './reveal-camera';
import { createPanels, readerFor, showProgress } from './reader';
import { explore, faces } from './faces';
import { qualityPreference } from './quality';
import { navigatorFor, home, maxBeta } from './navigation';
import * as BABYLON from './babylon';
import HavokPhysics from '@babylonjs/havok';
import { HtmlRectangularPrism } from './shapes/HtmlRectangularPrism';
import { TileGrid } from './ground/TileGrid';
import { hud, type Phase } from './gameState';
import { frame, follow, hardwareScale } from './viewport';

export async function start(canvas: HTMLCanvasElement, notify: (event: 'frame' | 'lost' | 'timeout' | 'error') => void, cancelled: () => boolean) {
    if (!BABYLON.Engine.isSupported()) throw new Error('WebGL is unavailable');
    const havok = await HavokPhysics();
    if (cancelled()) return;
    const engine = new BABYLON.Engine(canvas, true, { alpha: true });
    const events = new AbortController();
    const options = { signal: events.signal };
    const scene = new BABYLON.Scene(engine);
    let recovery: number | undefined;
    const dispose = () => {
        clearTimeout(recovery);
        events.abort();
        engine.stopRenderLoop();
        scene.dispose();
        engine.dispose();
    };
    try {
        scene.enablePhysics(new BABYLON.Vector3(0, -9.81, 0), new BABYLON.HavokPlugin(true, havok));
        const { camera, background, tour, pause } = createScene(scene, options);
        const preference = qualityPreference(() => window.localStorage);
        let low = preference.lowPower();
        const quality = document.getElementById('quality')!;
        const applyQuality = () => {
            quality.querySelector('strong')!.textContent = low ? 'Low' : 'High';
            scene.shadowsEnabled = scene.postProcessesEnabled = !low;
            background(!low);
        };
        applyQuality();
        quality.addEventListener('click', () => {
            low = !low;
            preference.save(low);
            applyQuality();
            resize();
        }, options);
        const resize = () => {
            const scale = hardwareScale(window.devicePixelRatio, low);
            if (engine.getHardwareScalingLevel() !== scale) engine.setHardwareScalingLevel(scale);
            else engine.resize();
            const framing = frame(engine.getAspectRatio(camera));
            camera.fov = framing.fov;
            camera.fovMode = framing.horizontal
                ? BABYLON.Camera.FOVMODE_HORIZONTAL_FIXED : BABYLON.Camera.FOVMODE_VERTICAL_FIXED;
            tour.resize();
        };
        const observer = new ResizeObserver(resize);
        observer.observe(canvas);
        scene.onDisposeObservable.addOnce(() => observer.disconnect());
        window.addEventListener('resize', resize, options);
        let lost = false;
        let awaitingFrame = true;
        const render = () => {
            try {
                if (engine.getHardwareScalingLevel() !== hardwareScale(window.devicePixelRatio, low)) resize();
                if (pause.paused && !awaitingFrame) return;
                scene.render();
                if (awaitingFrame && !lost) {
                    awaitingFrame = false;
                    clearTimeout(recovery);
                    notify('frame');
                }
            } catch (error) {
                console.error(error);
                notify('error');
            }
        };
        const resume = () => {
            if (lost || document.hidden) engine.stopRenderLoop(render);
            else {
                resize();
                engine.runRenderLoop(render);
            }
        };
        document.addEventListener('visibilitychange', resume, options);
        engine.onContextLostObservable.add(() => {
            lost = true;
            awaitingFrame = true;
            notify('lost');
            clearTimeout(recovery);
            recovery = window.setTimeout(() => notify('timeout'), 10000);
            resume();
        });
        engine.onContextRestoredObservable.add(() => {
            lost = false;
            resume();
        });
        resume();
        return dispose;
    } catch (error) {
        dispose();
        throw error;
    }
}

function createScene(scene: BABYLON.Scene, options: AddEventListenerOptions) {
    const camera = new BABYLON.ArcRotateCamera('camera', home.alpha, home.beta, home.radius, new BABYLON.Vector3(0, 1, 0), scene);
    camera.wheelDeltaPercentage = .01;
    camera.minZ = 0.1;
    camera.maxZ = 1000;
    camera.lowerRadiusLimit = 3.3;
    camera.upperRadiusLimit = 15;
    camera.upperBetaLimit = maxBeta;
    camera.panningSensibility = 0;
    scene.onDisposeObservable.addOnce(() => camera.detachControl());

    // The transparent canvas reveals a static CSS horizon behind the board.
    scene.clearColor = new BABYLON.Color4(0, 0, 0, 0);
    function background(enabled: boolean) {
        highlights = enabled;
        refreshTiles();
    }
    const light = new BABYLON.HemisphericLight("light",
        new BABYLON.Vector3(.4, 1, -.3),
        scene
    );
    light.intensity = .88;
    light.groundColor = new BABYLON.Color3(.25, .22, .22);

    const counters = recordHud();
    const settings = preferences(() => window.localStorage);
    const sound = effects(settings, options);
    let cleared = settings.cleared;
    let level = resumeState(cleared).index;
    const tileGrid = new TileGrid(scene);
    const colorBlind = document.getElementById('color-blind')!;
    function showLetters(enabled: boolean) {
        colorBlind.setAttribute('aria-pressed', String(enabled));
        colorBlind.querySelector('strong')!.textContent = enabled ? 'On' : 'Off';
        tileGrid.showLetters(enabled);
    }
    showLetters(settings.colorBlind);
    colorBlind.addEventListener('click', () => {
        const enabled = colorBlind.getAttribute('aria-pressed') !== 'true';
        showLetters(enabled);
        settings.saveColorBlind(enabled);
    }, options);
    tileGrid.build(levels[level]);
    const panels = createPanels();
    const objective = document.getElementById('objective')!;
    const swap = document.querySelector<HTMLButtonElement>('#swap')!;
    const { A: teal, B: amber, C: violet } = bridgeColors;
    document.getElementById('bridge-colors')!.textContent = [teal.name, amber.name, violet.name].join(', ');
    const hintsByLevel = ['Stand upright on the red ring','Stand upright on the red ring',
        'Cross cracks lying flat','Touch the circle to build a bridge','Stand on X to toggle the bridge',
        'Stand on twin bars to split','Touch the circle · Cross cracks flat','Stand on X · Avoid weak spots',
        'Send a cube to the circle','Toggle the bridge · Rejoin to finish',
        `Match colors · ${teal.name} and ${amber.name}`, `Open ${teal.name} · Stand on ${amber.name} X`,
        `Avoid the ${amber.name} circle on return`, 'One circle for each cube', `Open ${teal.name} · Toggle ${amber.name} · Reach ${violet.name}`];
    function refreshProgress() {
        showProgress(panels, cleared);
        screens.refresh(level, cleared);
        document.getElementById('pause-level')!.textContent = `Level ${level + 1} · ${levels[level].name}`;
        objective.textContent = `Level ${level + 1} · ${hintsByLevel[level]}`;
    }
    const feedback = document.getElementById('feedback')!;
    const controls = document.querySelector<HTMLFieldSetElement>('#controls')!;
    const arrows = controls.querySelectorAll('button[data-roll]');
    const view = document.querySelector<HTMLFieldSetElement>('#view')!;
    const nav = navigatorFor(camera);
    const defaultView = () => {
        // A steeper view keeps the span behind the starting block visible.
        if (level >= 10) return { ...home, beta: .36, radius: levels[level].radius };
        return { ...home, radius: level < 2 ? (level ? 10.5 : 7.5) : levels[level].radius };
    };
    const pause = pauseMenu(playing, paused => {
        resetCode();
        held.clear();
        gesture.cancel();
        cameraInput(reader.reading);
        if (!paused && locked()) nav.advance(0, true);
    }, options);
    const snap = autoSnap(camera, defaultView, pause.now);
    let dropping = false;
    let feedbackUntil = Infinity;
    let codeUntil = 0;
    let highlights = false;
    let settled: BABYLON.Vector3 | undefined = new BABYLON.Vector3(0, 1, 0);
    const refreshTiles = () => tileGrid.highlight(highlights ? settled : undefined);
    function saveUnlock(next: number, audible = true) {
        if (next === cleared) return false;
        cleared = next;
        settings.saveProgress(cleared);
        refreshProgress();
        if (audible) sound('unlock');
        return true;
    }
    const update = (phase: Phase, message?: string) => {
        dropping = phase === 'dropping';
        counters.update(phase);
        if (phase === 'ready' && finished(level, box.state)) {
            box.drop();
            return;
        }
        if (phase === 'complete') {
            if (!screens.active && !hints.open && level + 1 < levels.length) {
                loadLevel(level + 1);
            } else {
                // Leave a playable board behind the catalog or an open dialog.
                box.reset();
                counters.start();
                feedbackUntil = Infinity;
                feedback.textContent = '';
                if (!screens.active && !hints.open) screens.open();
            }
            return;
        }
        if (phase !== 'rolling') {
            settled = box.split || phase === 'falling' || phase === 'dropping' ? undefined : box.mesh.position.clone();
            refreshTiles();
        }
        const state = hud(phase);
        swap.hidden = !box.split;
        swap.disabled = !state.canRoll;
        arrows.forEach(button => button.setAttribute('aria-disabled', String(!state.canRoll)));
        // A roll or fall can finish just after a fast code succeeds.
        const announcing = feedbackUntil === codeUntil && phase !== 'dropping';
        if (!announcing) {
            feedbackUntil = Infinity;
            feedback.classList.remove('win');
            feedback.textContent = phase === 'ready'
                ? message || (box.split ? 'Red cube moves · Space or Swap' : state.message)
                : state.message;
        }
        if (phase === 'rolling') sound('roll');
        if (phase === 'falling') sound('fall');
        if (phase === 'recovered') sound('thud');
        if (phase === 'dropping') {
            sound('complete');
            feedback.classList.add('win');
            feedback.textContent = `Level ${level + 1} complete`;
            const improved = counters.finish(level);
            if (saveUnlock(complete(cleared, level))) {
                feedback.textContent += level === 0 ? ' · Top unlocked!'
                    : level === 1 ? ' · Bottom unlocked!' : level + 1 === levels.length ? ' · All clear!' : ' · Next level unlocked';
            } else if (improved) screens.refresh(level, cleared);
        }
        panels.forEach(panel => { panel.querySelector('button')!.disabled = !state.canRoll; });

        if (!announcing && (phase === 'reset' || phase === 'recovered')) {
            feedbackUntil = pause.now() + 1800;
        }
    };
    const progress = document.getElementById('explored')!;
    let visited = 0;
    const showCount = () => {
        const count = faces.filter((_, i) => visited & (1 << i)).length;
        progress.textContent = `Faces explored: ${count}/${faces.length}`;
        progress.classList.toggle('complete', count === faces.length);
    };
    showCount();
    const phone = matchMedia('(pointer: coarse) and ((max-width: 849px) or (max-height: 600px))');
    const gesture = playSwipe();
    const toggle = document.getElementById('swipe')!;
    let swiping = settings.swipe;
    const locked = () => phone.matches && swiping;
    function stopInertia() {
        camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0;
    }
    function cameraInput(reading: boolean) {
        if (pause.paused || reading || screens.active || locked() || !tour.playing) {
            camera.detachControl();
            stopInertia();
        } else {
            camera.attachControl(false);
        }
    }
    const reader = readerFor(panels, cameraInput, options);
    const box = new HtmlRectangularPrism(scene, panels, tileGrid, update, sound, (index, local) => {
        const next = explore(visited, index, local);
        if (visited === next) return;
        visited = next;
        showCount();
    }, pause.now);
    const canvas = scene.getEngine().getRenderingCanvas()!;
    // The intro can transfer focus automatically, even on touch-only visits.
    window.addEventListener('keydown', event => {
        if (!event.metaKey && !event.ctrlKey && !event.altKey) canvas.classList.add('keyboard');
    }, { ...options, capture: true });
    // Count from release, including Babylon's inertia in the quiet period.
    const held = new Set<number | string>();
    function interact() {
        nav.cancel();
        snap.interact();
    }
    function release(input: number | string) {
        if (held.delete(input)) snap.interact();
    }
    canvas.addEventListener('pointerdown', event => {
        if (pause.paused || locked() || !tour.playing) return;
        held.add(event.pointerId);
        interact();
    }, options);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) {
        window.addEventListener(type, event => release(event.pointerId), { ...options, capture: true });
    }
    canvas.addEventListener('wheel', () => {
        if (!pause.paused && !locked() && tour.playing) interact();
    }, options);
    canvas.addEventListener('keydown', event => {
        if (!pause.paused && !locked() && event.key.startsWith('Arrow')) {
            held.add(event.key);
            interact();
        }
    }, options);
    window.addEventListener('keyup', event => release(event.key), options);
    window.addEventListener('blur', () => held.forEach(release), options);
    canvas.addEventListener('blur', () => {
        for (const key of held) if (typeof key === 'string') release(key);
    }, options);
    if (navigator.webdriver) {
        Object.defineProperty(window, '__board', { configurable: true, get: () => ({
            letters: scene.meshes.filter(mesh => mesh.isVisible && mesh.name.startsWith('letter-')).map(mesh => mesh.name),
            billboards: scene.meshes.filter(mesh => mesh.billboardMode).map(mesh => mesh.name),
            materials: scene.materials.map(material => material.name),
            textures: scene.textures.map(texture => texture.name),
        }) });
        Object.defineProperty(window, '__camera', { configurable: true, get: () => ({
            alpha: camera.alpha, beta: camera.beta, radius: camera.radius,
            phase: snap.phase, due: snap.due, target: defaultView(),
        }) });
    }
    const focus = () => {
        stopInertia();
        snap.clear();
        nav.focus(defaultView());
        if (!pause.paused && locked()) nav.advance(0, true);
    };
    const help = document.getElementById('help')!;
    const hints = document.querySelector<HTMLDialogElement>('#hints')!;
    const soundButton = document.querySelector<HTMLButtonElement>('#sound')!;
    let sequence = initial;
    let expiry: number | undefined;
    function showCode(next: typeof initial) {
        clearTimeout(expiry);
        if (next.armed) expiry = window.setTimeout(resetCode, timeout);
        if (next.armed !== sequence.armed) {
            view.toggleAttribute('data-armed', next.armed);
            help.title = next.armed ? 'B' : 'Help';
            help.setAttribute('aria-label', help.title);
            if (next.armed) {
                soundButton.title = 'A';
                soundButton.setAttribute('aria-label', 'A');
                soundButton.removeAttribute('aria-pressed');
                soundButton.disabled = false;
            } else sound.render();
        }
        sequence = next;
    }
    function resetCode() { showCode(initial); }
    // Touch releases are synchronous. Suppress their compatibility clicks,
    // while preserving mouse and keyboard activation (detail zero).
    const touched = new WeakMap<Element, number>();
    window.addEventListener('pointerdown', event => {
        canvas.classList.remove('keyboard');
        if (event.pointerType === 'mouse' && event.target instanceof Element) {
            const button = event.target.closest('button');
            if (button) touched.delete(button);
        }
    }, { ...options, capture: true });
    window.addEventListener('touchend', event => {
        if (!playing() || event.touches.length || event.changedTouches.length !== 1 ||
            !(event.target instanceof Element)) return;
        const button = event.target.closest('button');
        if (!button || button.disabled) return;
        const direction = button.matches('[data-roll]');
        if (!direction && !(sequence.armed && (button === help || button === soundButton))) {
            touched.delete(button); // A new, ordinary Help or Sound tap owns its click.
            return;
        }
        const point = event.changedTouches[0];
        if (!button.contains(document.elementFromPoint(point.clientX, point.clientY))) return;
        event.preventDefault();
        touched.set(button, event.timeStamp);
        if (direction) arrow(button.id as keyof typeof arrowKeys);
        else enter(button === help ? 'b' : 'a', false);
    }, { ...options, capture: true, passive: false });
    // Consume letter taps before either control or the document's tap sound fires.
    window.addEventListener('click', event => {
        if (!(event.target instanceof Element)) return;
        const button = event.target.closest('button');
        if (!button) return;
        if (event.detail && event.timeStamp - (touched.get(button) ?? -Infinity) < 800) {
            event.preventDefault();
            event.stopImmediatePropagation();
            return;
        }
        if (!sequence.prefix || button.matches('[data-roll]')) return;
        if (sequence.armed && (button === help || button === soundButton)) {
            event.preventDefault();
            event.stopImmediatePropagation();
            enter(button === help ? 'b' : 'a', false);
        } else resetCode();
    }, { ...options, capture: true });
    const screens = levelScreens(loadLevel, sound, active => {
        resetCode();
        gesture.cancel();
        if (active) camera.detachControl();
        else if (!options.signal?.aborted) cameraInput(reader.reading);
    }, options, counters.best);
    refreshProgress();
    const tour = guide(panels, revealCamera(scene, camera, box.mesh), active => {
        held.clear();
        snap.clear();
        nav.cancel();
        resetCode();
        gesture.cancel();
        sound.ambient(active);
        if (!active) hints.close();
        canvas.tabIndex = active ? 0 : -1;
        controls.disabled = view.disabled = !active;
        if (active) {
            counters.start();
            focus();
            if (resumeState(cleared).complete) screens.open();
            else screens.start(level, hintsByLevel[level]);
        } else {
            screens.hide();
            reader.close();
            camera.detachControl();
            stopInertia();
            box.reset();
            feedbackUntil = Infinity;
            feedback.textContent = '';
        }
    }, () => sound('face'), options);
    const orbitLabel = canvas.getAttribute('aria-label')!;
    function syncSwipe() {
        gesture.cancel();
        toggle.hidden = !phone.matches;
        toggle.querySelector('strong')!.textContent = swiping ? 'On' : 'Off';
        toggle.setAttribute('aria-pressed', String(swiping));
        canvas.setAttribute('aria-label', locked() ? 'Camera locked. Swipe or use WASD to roll' : orbitLabel);
        if (tour.playing) {
            if (!pause.paused && locked()) nav.advance(0, true);
            cameraInput(reader.reading);
        }
    }
    syncSwipe();
    phone.addEventListener('change', syncSwipe, options);
    toggle.addEventListener('click', () => {
        swiping = !swiping;
        settings.saveSwipe(swiping);
        syncSwipe();
    }, options);

    function loadLevel(index: number) {
        resetCode();
        reader.close();
        level = index;
        tileGrid.build(levels[level]);
        box.reset();
        counters.start();
        refreshProgress();
        focus();
        feedbackUntil = Infinity;
        feedback.textContent = '';
        screens.start(level, hintsByLevel[level]);
    }
    swap.addEventListener('click', () => {
        if (!playing()) return;
        box.swap();
        canvas.focus({ preventScroll: true });
    }, options);
    panels.forEach((panel,index) => {
        panel.addEventListener('click', event => {
            if (tour.playing && !reader.expanded && event.target instanceof Element &&
                !event.target.closest('a,button') && !window.getSelection()?.toString()) tour.select(index);
        }, options);
    });
    document.getElementById('dismiss')!.addEventListener('click', () => hints.close(), options);
    hints.addEventListener('close', () => {
        help.setAttribute('aria-expanded', 'false');
        // Clearing progress transfers focus to the intro, then to the board.
        // A queued close event must not reclaim it after a fast dismissal.
        if (hints.returnValue === 'clear') return;
        // Native dialog focus restoration precedes this queued event. The user
        // may already be pressing Space on another control by the time it runs.
        if (playing() && (document.activeElement === document.body || document.activeElement === canvas)) {
            help.focus({ preventScroll: true });
        }
    }, options);
    document.getElementById('clear')!.addEventListener('click', () => {
        cleared = 0;
        settings.saveProgress(0);
        counters.clear();
        hints.close('clear');
        loadLevel(0);
        feedback.textContent = 'Progress reset · Both caps locked';
    }, options);
    help.addEventListener('click', () => {
        hints.returnValue = '';
        hints.showModal();
        help.setAttribute('aria-expanded', 'true');
    }, options);
    scene.onDisposeObservable.addOnce(() => {
        resetCode();
        view.disabled = controls.disabled = true;
        feedbackUntil = Infinity;
        feedback.textContent = '';
    });
    document.getElementById('levels')!.addEventListener('click', () => {
        pause.close();
        screens.open();
    }, options);
    document.getElementById('reset')!.addEventListener('click', () => {
        pause.close();
        reader.close();
        sound('reset');
        box.reset();
    }, options);

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    scene.onAfterAnimationsObservable.add(() => {
        if (!tour.playing) {
            tour.advance(scene.getEngine().getDeltaTime(), reduced.matches);
            return;
        }
        if (pause.now() >= feedbackUntil) {
            feedback.textContent = '';
            feedbackUntil = Infinity;
        }
        reader.refresh();
        if (reader.expanded) return;
        const target = camera.target;
        const position = levels[level].center;
        const dt = scene.getEngine().getDeltaTime();
        nav.advance(dt, reduced.matches);
        if (snap.due !== undefined && !held.size && !dropping && !screens.active && !locked()) {
            snap.advance(reduced.matches, stopInertia);
        }
        const instant = reduced.matches || locked();
        target.set(
            follow(target.x, position.x, dt, instant),
            follow(target.y, .4, dt, instant),
            follow(target.z, position.z, dt, instant),
        );
    });

    function enter(key: string, audible = true) {
        showCode(advance(sequence, key, performance.now()));
        if (!sequence.matched) return false;
        const unlocked = saveUnlock(completeAll(cleared), audible);
        feedback.classList.remove('win');
        feedback.textContent = unlocked ? 'Konami code accepted · All levels unlocked' : 'All levels already unlocked';
        codeUntil = feedbackUntil = pause.now() + 3000;
        return true;
    }
    function playing() {
        return tour.playing && !screens.active && !reader.expanded && !document.querySelector('dialog[open]');
    }
    // Observe arrows before Babylon handles canvas orbit. Leave menu navigation alone.
    window.addEventListener('keydown', event => {
        if (event.repeat) return;
        if (!playing() || event.isComposing || event.shiftKey || event.ctrlKey || event.altKey || event.metaKey ||
            (event.target instanceof HTMLElement && event.target.closest('#jump,.face,input,select,textarea,[contenteditable]'))) {
            if (sequence.armed) resetCode();
            return;
        }
        if (enter(event.key)) event.preventDefault(); // Final A would otherwise roll left.
    }, { ...options, capture: true });

    window.addEventListener('keydown', event => {
        if (!playing() || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
            (event.target instanceof HTMLElement && event.target.closest('.face,input,select,textarea,[contenteditable]'))) return;
        const key = event.key.toLowerCase();
        if (key === ' ' && box.split && (event.target === canvas || event.target === document.body)) {
            event.preventDefault();
            if (!event.repeat) box.swap();
        }
        if (key === 'w' || key === 'a' || key === 's' || key === 'd') {
            event.preventDefault();
            roll(key);
        }
    }, options);
    const arrowKeys = { w: 'ArrowUp', s: 'ArrowDown', a: 'ArrowLeft', d: 'ArrowRight' };
    function roll(key: keyof typeof arrowKeys) {
        box.move(locked() ? boardDirection(key, camera.alpha) : key);
    }
    function arrow(key: keyof typeof arrowKeys) {
        if (!playing()) return;
        enter(arrowKeys[key]);
        roll(key);
    }
    for (const key of ['w', 'a', 's', 'd'] as const) {
        document.getElementById(key)!.addEventListener('click', () => arrow(key), options);
    }

    // A second touch anywhere invalidates the whole gesture, even outside the board.
    const touchOptions = { ...options, passive: true, capture: true };
    window.addEventListener('touchstart', event => {
        const target = event.target;
        const surface = target instanceof Element && target.closest('.scene') && !target.closest('#toolbar,button,a,dialog');
        gesture.start(locked() && playing() && surface && event.touches.length === 1 ? event.touches[0] : undefined);
    }, touchOptions);
    window.addEventListener('touchmove', event => {
        if (gesture.active && locked() && playing() && event.cancelable) event.preventDefault();
    }, { ...touchOptions, passive: false });
    window.addEventListener('touchcancel', gesture.cancel, touchOptions);
    window.addEventListener('touchend', event => {
        const key = gesture.end(!event.touches.length && event.changedTouches.length === 1 ? event.changedTouches[0] : undefined);
        if (locked() && key) {
            if (event.cancelable) event.preventDefault();
            arrow(key);
        }
    }, { ...touchOptions, passive: false });
    return { camera, background, tour, pause };
}
