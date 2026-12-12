# Marcus Mills

An interactive 3D portfolio by [Marcus Mills](https://github.com/marcusm009), software engineer.

Home opens on **About** or a requested hash such as `#projects`. Use the six-button net to jump anywhere. Top and Bottom are end caps. The long side runs horizontally in landscape and vertically in portrait. Resize reframes the current page and keeps progress.

Read **About → Projects → Résumé → Contact**. Continue scrolling or swiping at the bottom, or press PageDown or Space. Reverse at the top with PageUp or Shift+Space. **Camera** (default) orbits the prism. **Roll** moves the prism under a fixed camera. The first valid value wins in this order — URL (`?transition=roll#about` or `?transition=camera`), developer override (`localStorage.setItem("portfolio-transition", "roll")` then reload), build flag (`VITE_TRANSITION_MODE=roll npm run build`), then `camera`. Only `camera` and `roll` are valid. Clear the override with `localStorage.removeItem("portfolio-transition")`. URLs never write storage. Reduced motion skips animation.

The fourth distinct portfolio visit opens the board automatically. **Unlock** skips ahead. Roll with WASD or the on-screen arrows, drag to orbit and pinch or scroll to zoom. Unsupported landings reset the block. **Expand** and Escape read a panel in place. Selecting a face from play resets the block and restores full-page reading. Choose **Play** to return to the board.

**Plain view** works during startup and opens the matching document (About by default). Without JavaScript, home lists all sections. A failed entry module or graphics startup reveals the fallback directory and articles. The plain pages share `header.html`, link back via **View in 3D** and include the HTML résumé at `/about/#resume` and PDF at `/resume.pdf`. Vite inserts `content/*.html` into both surfaces.

## Development

Run `npm ci` and `npm run dev` with a current Node.js LTS release. The scene uses Babylon.js 8, Havok WebAssembly and WebGL. The map loads from an external host.

- `npm run typecheck` checks TypeScript.
- `npm test` runs Vitest, including guided state, input thresholds and Babylon camera math using NullEngine.
- `npm run build` checks types and builds the site into `dist/` with Vite.
- `node scripts/check-site.mjs` checks built markup, IDs, navigation and local references. For subdirectory hosting run `VITE_BASE=/portfolio-phase1/ npm run build` followed by `VITE_BASE=/portfolio-phase1/ node scripts/check-site.mjs`.

All four documents use production www canonicals and share images. Non-root `VITE_BASE` builds automatically emit noindex. For a root preview set `VITE_NOINDEX=1` (or `true`) in the build environment. Leave it unset for public production.
