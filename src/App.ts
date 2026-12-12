import { createPanels, readerFor } from './reader';
import { explore, faces, plainPath, syncFace, parseFace } from './faces';
import { qualityPreference } from './quality';
import { faceSelection, faceView, navigatorFor, home, maxBeta } from './navigation';
import * as BABYLON from './babylon';
import HavokPhysics from '@babylonjs/havok';
import { HtmlRectangularPrism } from './shapes/HtmlRectangularPrism';
import { TileGrid } from './ground/TileGrid';
import { hud, type Phase } from './gameState';
import { frame, follow, hardwareScale } from './viewport';

export async function start(canvas: HTMLCanvasElement, notify: (event: 'frame' | 'lost' | 'timeout' | 'error') => void) {
    if (!BABYLON.Engine.isSupported()) throw new Error('WebGL is unavailable');
    const havok = await HavokPhysics();
    const engine = new BABYLON.Engine(canvas, true);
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
        const { camera, background } = createScene(scene, options);
        const preference = qualityPreference(() => window.localStorage);
        let low = preference.lowPower();
        const quality = document.getElementById('quality')!;
        const applyQuality = () => {
            quality.setAttribute('aria-pressed', String(low));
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
                scene.render();
                if (awaitingFrame && !lost) {
                    awaitingFrame = false;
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
            clearTimeout(recovery);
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
    camera.upperRadiusLimit = 10;
    camera.upperBetaLimit = maxBeta;
    camera.panningSensibility = 0;
    camera.attachControl(false);
    scene.onDisposeObservable.addOnce(() => camera.detachControl());

    scene.clearColor = new BABYLON.Color4(.04, .1, .15, 1);
    let dome: BABYLON.PhotoDome | undefined;
    function background(enabled: boolean) {
        highlights = enabled;
        refreshTiles();
        if (enabled && !dome) {
            dome = new BABYLON.PhotoDome(
                "world",
                "https://s3.us-east-1.amazonaws.com/mmills.io-resources/3840px-World_elevation_map.png",
                { resolution: 32, size: 1000 },
                scene
            );
            dome.material.primaryColor = new BABYLON.Color3(.63, .75, .86);
        }
        dome?.setEnabled(enabled);
    }
    const light = new BABYLON.HemisphericLight("light",
        new BABYLON.Vector3(.4, 1, -.3),
        scene
    );
    light.intensity = .88;
    light.groundColor = new BABYLON.Color3(.15, .21, .28);

    // Create tile grid instead of ground
    const tileGrid = new TileGrid(scene);
    const tilePattern = [
        [0.1, 0.1, 0.1, 0.1, 0.1],
        [0.1, 0.1, 0.1, 0.1, 0.1],
        [0.1, 0.1, 0.1, 0.1, 0.1],
        [0.1, 0.1, 0.1, null, 0.1],
        [0.1, 0.1, 0.1, 0.1, 0.1]
    ];

    // Create tiles from pattern (null values create empty spaces)
    tileGrid.createPattern(tilePattern, -2, -2);
    tileGrid.build();
    const feedback = document.getElementById('feedback')!;
    const controls = document.querySelector<HTMLFieldSetElement>('#controls')!;
    const arrows = controls.querySelectorAll('button[data-roll]');
    const view = document.querySelector<HTMLFieldSetElement>('#view')!;
    const jump = document.querySelector<HTMLSelectElement>('#jump')!;
    const nav = navigatorFor(camera);
    let timer: number | undefined;
    let highlights = false;
    let settled: BABYLON.Vector3 | undefined = new BABYLON.Vector3(0, 1, 0);
    const refreshTiles = () => tileGrid.highlight(highlights ? settled : undefined);
    const update = (phase: Phase) => {
        if (phase !== 'rolling') {
            settled = phase === "falling" ? undefined : box.mesh.position.clone();
            refreshTiles();
        }
        const state = hud(phase);
        nav.cancel();
        arrows.forEach(button => button.setAttribute('aria-disabled', String(!state.canRoll)));
        window.clearTimeout(timer);
        feedback.textContent = state.message;
        panels.forEach(panel => { panel.querySelector('button')!.disabled = !state.canRoll; });
        selection.setMoving(!state.canRoll);
        if (phase === 'reset' || phase === 'recovered') {
            timer = window.setTimeout(() => { feedback.textContent = ''; }, 1800);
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
    const panels = createPanels();
    const reader = readerFor(panels, reading => {
        if (reading) {
            camera.detachControl();
            camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0;
        } else {
            camera.attachControl(false);
        }
    }, options);
    const box = new HtmlRectangularPrism(scene, panels, tileGrid, update, (index, local) => {
        const next = explore(visited, index, local);
        if (visited === next) return;
        visited = next;
        showCount();
    });
    const canvas = scene.getEngine().getRenderingCanvas()!;
    for (const event of ['pointerdown', 'wheel']) canvas.addEventListener(event, nav.cancel, options);
    canvas.addEventListener('keydown', event => {
        if (event.key.startsWith('Arrow')) nav.cancel();
    }, options);
    const focus = (goal: typeof home) => {
        camera.inertialAlphaOffset = camera.inertialBetaOffset = camera.inertialRadiusOffset = 0;
        nav.focus(goal);
    };
    const selection = faceSelection(index => faceView(box.normal(index), camera.alpha), () => box.reset(), focus);
    const plain = document.querySelector<HTMLAnchorElement>('#plain')!;
    const focusFace = (index: number) => {
        reader.close();
        syncFace(index);
        plain.href = import.meta.env.BASE_URL + plainPath(index);
        selection.pick(index);
    };
    faces.forEach((slug, index) => {
        document.querySelector(`[data-face="${slug}"]`)!.addEventListener('click', () => focusFace(index), options);
        panels[index].addEventListener('click', event => {
            if (!reader.expanded && event.target instanceof Element && !event.target.closest('a,button') && !window.getSelection()?.toString()) {
                focusFace(index);
            }
        }, options);
    });
    const followHash = () => {
        const index = parseFace(location.hash);
        if (index !== undefined) focusFace(index);
    };
    window.addEventListener('hashchange', followHash, options);
    followHash();
    jump.addEventListener('change', () => {
        const index = Number(jump.value);
        jump.value = '';
        focusFace(index);
    }, options);
    document.getElementById('home')!.addEventListener('click', () => { reader.close(); focus(home); }, options);
    const help = document.getElementById('help')!;
    const hints = document.getElementById('hints')!;
    help.addEventListener('click', () => {
        hints.hidden = !hints.hidden;
        help.setAttribute('aria-expanded', String(!hints.hidden));
    }, options);
    view.disabled = controls.disabled = false;
    scene.onDisposeObservable.addOnce(() => {
        view.disabled = controls.disabled = true;
        window.clearTimeout(timer);
        feedback.textContent = '';
    });
    document.getElementById('reset')!.addEventListener('click', () => { reader.close(); box.reset(); }, options);

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    scene.onAfterAnimationsObservable.add(() => {
        reader.refresh();
        if (reader.expanded) return;
        const target = camera.target;
        const position = box.mesh.position;
        const dt = scene.getEngine().getDeltaTime();
        nav.advance(dt, reduced.matches);
        target.set(
            follow(target.x, position.x, dt, reduced.matches),
            follow(target.y, Math.max(.5, position.y), dt, reduced.matches),
            follow(target.z, position.z, dt, reduced.matches),
        );
    });

    window.addEventListener('keydown', event => {
        if (reader.reading || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
            (event.target instanceof HTMLElement && event.target.closest('input,select,textarea,[contenteditable]'))) return;
        const key = event.key.toLowerCase();
        if (key === 'w' || key === 'a' || key === 's' || key === 'd') {
            event.preventDefault();
            box.move(key);
        }
    }, options);
    for (const key of ['w', 'a', 's', 'd'] as const) {
        document.getElementById(key)!.addEventListener('click', () => { if (!reader.expanded) box.move(key); }, options);
    }
    return { camera, background };
}
