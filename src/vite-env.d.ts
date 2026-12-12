/// <reference types="vite/client" />

declare type MouseWheelEvent = WheelEvent;

interface ImportMetaEnv {
    readonly VITE_TRANSITION_MODE?: string;
}
