# Marcus Mills

An interactive 3D portfolio by [Marcus Mills](https://github.com/marcusm009), software engineer.

Roll a block with HTML faces across a tiled board. Use **W A S D** or the on-screen arrows. Drag to orbit and pinch or scroll to zoom. An unsupported landing returns the block to the center. **Reset Block** brings it back at any time.

## Development

Run `npm ci` and `npm run dev` with a current Node.js LTS release. The scene uses Babylon.js 8, Havok WebAssembly and WebGL. The map and embedded face content load from external hosts.

- `npm run typecheck` checks TypeScript.
- `npm test` runs the Vitest unit suite.
- `npm run build` checks types and builds the site into `dist/` with Vite.
