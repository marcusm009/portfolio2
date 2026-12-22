import * as BABYLON from './babylon';
import { home, maxBeta } from './navigation';
import { HtmlRectangularPrism, type PieceVisual } from './shapes/HtmlRectangularPrism';
import { TileGrid } from './ground/TileGrid';
import type { Phase } from './gameState';
import type { TileCue } from './puzzle';

export function acceptsBoardKey(event: KeyboardEvent) {
    return !event.defaultPrevented && !event.isComposing && !event.ctrlKey && !event.altKey && !event.metaKey &&
        !(event.target instanceof HTMLElement && event.target.closest('.face,input,select,textarea,[contenteditable]'));
}

export function boardKey(event: KeyboardEvent) {
    const arrows = { w: 'ArrowUp', s: 'ArrowDown', a: 'ArrowLeft', d: 'ArrowRight' };
    return (['w','a','s','d'] as const).find(id => event.key.toLowerCase() === id || event.key === arrows[id]);
}

// The host supplies physics, the render loop and the active input surface.
export function boardScene(scene: BABYLON.Scene) {
    const camera = new BABYLON.ArcRotateCamera('camera', home.alpha, home.beta, home.radius, new BABYLON.Vector3(0, 1, 0), scene);
    camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');
    camera.wheelDeltaPercentage = .01;
    camera.minZ = 0.1;
    camera.maxZ = 1000;
    camera.upperRadiusLimit = 15;
    camera.upperBetaLimit = maxBeta;
    camera.panningSensibility = 0;
    scene.onDisposeObservable.addOnce(() => camera.detachControl());

    // The transparent canvas reveals a static CSS horizon behind the board.
    scene.clearColor = new BABYLON.Color4(0, 0, 0, 0);
    const light = new BABYLON.HemisphericLight("light",
        new BABYLON.Vector3(.4, 1, -.3),
        scene
    );
    light.intensity = .88;
    light.groundColor = new BABYLON.Color3(.25, .22, .22);

    const tileGrid = new TileGrid(scene);
    function createPiece(visual: PieceVisual, update: (phase: Phase, message?: string) => void,
        cue: (cue: TileCue) => void, now: () => number) {
        return new HtmlRectangularPrism(scene, visual, tileGrid, update, cue, now);
    }
    return { camera, tileGrid, createPiece };
}
