import { explore, faces, nextHash, parseFace } from './faces';
import { qualityPreference } from './quality';
import { faceView, navigatorFor, home, maxBeta } from './navigation';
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
        jump.disabled = !state.canRoll;
        nav.cancel();
        arrows.forEach(button => button.setAttribute('aria-disabled', String(!state.canRoll)));
        window.clearTimeout(timer);
        feedback.textContent = state.message;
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
    const box = createHtmlBox(scene, tileGrid, update, (index, local) => {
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
    const focusFace = (index: number) => {
        const goal = () => faceView(box.normal(index), camera.alpha);
        // A face underneath the block cannot be reached by orbiting.
        if (jump.disabled || !goal()) box.reset();
        focus(goal()!);
    };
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
        const hash = nextHash(index, location.hash);
        if (hash) history.replaceState(history.state, '', hash);
    }, options);
    document.getElementById('home')!.addEventListener('click', () => focus(home), options);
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
    document.getElementById('reset')!.addEventListener('click', () => box.reset(), options);

    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    scene.onAfterAnimationsObservable.add(() => {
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
        if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey ||
            (event.target instanceof HTMLElement && event.target.closest('input,select,textarea,[contenteditable]'))) return;
        const key = event.key.toLowerCase();
        if (key === 'w' || key === 'a' || key === 's' || key === 'd') {
            event.preventDefault();
            box.move(key);
        }
    }, options);
    for (const key of ['w', 'a', 's', 'd'] as const) {
        document.getElementById(key)!.addEventListener('click', () => box.move(key), options);
    }
    return { camera, background };
}

function createHtmlBox(scene: BABYLON.Scene, grid: TileGrid, update: (phase: Phase) => void,
    onView: (index: number, camera: BABYLON.Vector3) => void) {
    // FRONT
    const iframeSite = document.createElement('iframe');
    const siteUrl = 'https://www.babylonjs.com/';
    iframeSite.title = 'Babylon.js';
    iframeSite.src = siteUrl;

    // LEFT
    const iframePdf = document.createElement('iframe');
    const pdfUrl = 'https://cdn.glitch.com/3da1885b-3463-4252-8ded-723332b5de34%2FNew_Horizons.pdf#zoom=200?v=1599831745689'
    iframePdf.title = 'New Horizons PDF';
    iframePdf.src = pdfUrl;

    // BACK
    const div = document.createElement('div');
    div.innerHTML = `
        <form><h2>Sample form</h2>
            <label for="name">Name:</label>
            <input type="text" id="name" name="name" required>

            <label for="country">Country:</label>
            <select id="country" name="country">
                <option value="USA">USA</option>
                <option value="Canada">Canada</option>
                <option value="UK">UK</option>
                <option value="Australia">Australia</option>
            </select>

            <fieldset><legend>Hobbies</legend>
            <input type="checkbox" id="hobby1" name="hobbies" value="Reading">
            <label for="hobby1">Reading</label><br>
            <input type="checkbox" id="hobby2" name="hobbies" value="Gaming">
            <label for="hobby2">Gaming</label><br>
            <input type="checkbox" id="hobby3" name="hobbies" value="Sports">
            <label for="hobby3">Sports</label>
        </fieldset></form>
    `;

    // RIGHT
    const youtubeVideo = document.createElement('iframe');
    const videoId = 'zELYw2qEUjI';
    const videoUrl = [ 'https://www.youtube.com/embed/', videoId, '?rel=0&enablejsapi=1&disablekb=1&controls=0&fs=0&modestbranding=1' ].join( '' );
    youtubeVideo.title = 'YouTube video';
    youtubeVideo.src = videoUrl;

    return new HtmlRectangularPrism(scene, [iframeSite, iframePdf, div, youtubeVideo], grid, update, onView);
}
