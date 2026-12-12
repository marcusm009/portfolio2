import * as BABYLON from '../babylon'

export interface Tile {
    x: number;
    z: number;
    height: number;
    material?: BABYLON.Material;
}