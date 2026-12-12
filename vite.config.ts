import { defineConfig } from 'vite';

// Keep Havok's new URL("HavokPhysics.wasm", import.meta.url) beside its module in dev.
export default defineConfig({ optimizeDeps: { exclude: ['@babylonjs/havok'] } });
