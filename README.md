# Marcus Mills

An interactive 3D portfolio by [Marcus Mills](https://github.com/marcusm009), software engineer.

Home opens on **About** or a requested hash such as `#projects`. Use the six-button net to read any of the four portfolio pages. Top and Bottom contain bonus notes. The long side runs horizontally in landscape and vertically in portrait. Resize reframes the current page and keeps progress.

Read **About → Projects → Résumé → Contact**. Continue scrolling or swiping at the bottom, or press PageDown or Space. Reverse at the top with PageUp or Shift+Space. **Camera** (default) orbits the prism. **Roll** moves the prism under a fixed camera. The first valid value wins in this order — URL (`?transition=roll#about` or `?transition=camera`), developer override (`localStorage.setItem("portfolio-transition", "roll")` then reload), build flag (`VITE_TRANSITION_MODE=roll npm run build`), then `camera`. Only `camera` and `roll` are valid. Clear the override with `localStorage.removeItem("portfolio-transition")`. URLs never write storage. Reduced motion skips animation.

The fourth distinct portfolio visit opens the board automatically. **Play** skips ahead. Roll with WASD or the on-screen arrows, drag to orbit and pinch or scroll to zoom. Unsupported landings reset the block. **Expand** and Escape read a panel in place. Selecting a face from play resets the block and restores full-page reading. Choose **Play** to return to the board.

Stand upright on the red ring to finish a level. Level 1 opens **Top** (the original board format) and **Play L2**. Level 2 opens **Bottom** (how the prism works). Locked hashes show instructions. **Reset Block** restarts the current puzzle. Use **? → Reset level progress** to relock both caps. **Sound off** toggles optional Web Audio cues. The browser stores completed levels and sound separately in `portfolio-levels-v1` and `portfolio-sound-v1` when storage is available.

**Plain view** works during startup and opens the matching document (About by default). Without JavaScript, home lists all sections. A failed entry module or graphics startup reveals the fallback directory and articles. The plain pages share `header.html`, link back via **View in 3D** and include the HTML résumé at `/about/#resume` and PDF at `/resume.pdf`. Vite inserts `content/*.html` into both surfaces.

## Development

Run `npm ci` and `npm run dev` with a current Node.js LTS release. The scene uses Babylon.js 8, Havok WebAssembly and WebGL. The static horizon uses CSS gradients. Fonts resolve locally.

- `npm run typecheck` checks TypeScript.
- `npm test` runs Vitest, including guided state, input thresholds and Babylon camera math using NullEngine.
- `npm run build` checks types and builds the site into `dist/` with Vite.
- `node scripts/check-site.mjs` checks built markup, IDs, navigation and local references. For subdirectory hosting run `VITE_BASE=/portfolio-phase1/ npm run build` followed by `VITE_BASE=/portfolio-phase1/ node scripts/check-site.mjs`.

All four documents use production www canonicals and share images. Non-root `VITE_BASE` builds automatically emit noindex. For a root preview set `VITE_NOINDEX=1` (or `true`) in the build environment. Leave it unset for public production.

## Release checklist for Marcus

- [ ] Confirm roles, dates, project order, résumé PDF currency, public email and media rights. Review mobile startup, keyboard and screen reader access, reduced motion, zoom and touch behavior.
- [ ] On the release SHA run `npm ci`, `npm run typecheck`, `npm test`, then `npm run build && scripts/check-site.sh`. Repeat the build and check with `VITE_BASE=/portfolio-phase1/` set for both commands. Rebuild for production at root with no noindex flag.
- [ ] Rehearse that SHA in Compose and on a noindex Pages preview. Verify quotas, build command, output directory, access and preview exclusions. Run `scripts/check-site.sh https://preview.example` with matching local dist, environment and origin. The script compares bodies byte for byte, checks WASM MIME and requests a missing route. It reads the private redirect manifest from dist.
- [ ] Inspect actual 302 Location headers for every rule in `public/_redirects`, including both slash variants. Check ordinary queries precede fragments, section fragments win and root redirects inherit fragments. Verify the old query fixture `?/projects&a=b~and~c=d#part` becomes `?a=b&c=d#projects` after root startup. If Pages loses queries or fragments, prepare a narrowly scoped edge rule before release.
- [ ] Cold refresh all documents. Check four hashes and aliases (#babylon-js, #new-horizons, #form, #video), no-JS links, unlock, roll, expand, close, roll again, mailto, images, PDF body and MIME. Test failed graphics and retry. Entry loading and subsequent scene startup each have a 20-second deadline. Context recovery has 10 seconds. Record a passing deployment and rehearse reversal.

## Manual cutover and rollback for Marcus only

Wait for explicit launch approval.

1. Export A, AAAA, CNAME, proxy flags, TTLs, CAA, TLS coverage, redirect/cache rules and GitHub domain and HTTPS settings. Lower adjustable TTLs one prior lifetime ahead. Preserve mail, verification, unrelated services, old GitHub binding, CNAME, build, S3 media and any old bundles needed during cache drain.
2. Review conflicting records in Pages custom-domain setup. Activate www and verify TLS first, then apex. Temporarily redirect HTTP and apex to HTTPS www preserving path and query, excluding HTTPS www. Check validation paths and Access exclusions. Purge stale HTML and redirects. Revalidate HTML and PDF and cache fingerprinted assets immutably.
3. From two networks repeat release checks immediately, at 24 hours and at 72 hours. Monitor TLS, redirect chains, 404s, 5xx errors and asset bodies. Verify the actual selected faces.
4. Reverse immediately on TLS failure, loops, challenges, broken reading or persistent asset failures. Restore the proven Pages deployment for code regressions. For origin failure or no good deployment, disable new rules, restore recorded GitHub DNS, proxy and TTL settings, purge and verify apex → www → old portfolio, HTTPS and old bundles.
5. After sign-off, the observation window and prior cache lifetime, promote stable redirects to 301. Verify DNS has left GitHub before retiring its binding. Keep verification, update the landing link and retest GitHub project links. Later GitHub recovery requires rebinding and checking certificates.
