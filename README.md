# Marcus Mills

An interactive 3D portfolio by [Marcus Mills](https://github.com/marcusm009), software engineer.

Roll a block with HTML faces across a tiled board. Use **W A S D** or the on-screen arrows. Drag to orbit and pinch or scroll to zoom. An unsupported landing returns the block to the center. **Reset Block** brings it back at any time.

Home starts in 3D. Tap a face, use a shortcut or choose **Faces** to focus About, Résumé, Contact or Projects. The URL tracks the selection, including on refresh. Scroll inside a face or use **Expand** for a larger reading area. **Close** or Escape returns to the same spot. Move focus and pointer outside the face to resume camera and keyboard controls.

**Plain view** works during startup and opens the matching document (About by default). Without JavaScript, home lists all sections. A failed entry module or graphics startup reveals the fallback directory and articles. The plain pages share `header.html`, link back via **View in 3D** and include the HTML résumé at `/about/#resume` and PDF at `/resume.pdf`. Vite inserts `content/*.html` into both surfaces.

## Development

Run `npm ci` and `npm run dev` with a current Node.js LTS release. The scene uses Babylon.js 8, Havok WebAssembly and WebGL. The map loads from an external host.

- `npm run typecheck` checks TypeScript.
- `npm test` runs the Vitest unit suite.
- `npm run build` checks types and builds the site into `dist/` with Vite.
- `node scripts/check-site.mjs` checks built markup, IDs, navigation and local references. For subdirectory hosting run `VITE_BASE=/portfolio-phase1/ npm run build` followed by `VITE_BASE=/portfolio-phase1/ node scripts/check-site.mjs`.
