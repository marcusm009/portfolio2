# Marcus Mills

An interactive 3D portfolio by [Marcus Mills](https://github.com/marcusm009), software engineer.

Roll a block with HTML faces across a tiled board. Use **W A S D** or the on-screen arrows. Drag to orbit and pinch or scroll to zoom. An unsupported landing returns the block to the center. **Reset Block** brings it back at any time.

The shared navigation links to `/about/`, `/projects/`, `/contact/` and `/resume.pdf` without JavaScript. Vite inserts `header.html` into all four pages. Use `VITE_BASE=/portfolio/ npm run build` for subdirectory hosting.

## Development

Run `npm ci` and `npm run dev` with a current Node.js LTS release. The scene uses Babylon.js 8, Havok WebAssembly and WebGL. The map loads from an external host. Face summaries and links come from the home page HTML.

- `npm run typecheck` checks TypeScript.
- `npm test` runs the Vitest unit suite.
- `npm run build` checks types and builds the site into `dist/` with Vite.
