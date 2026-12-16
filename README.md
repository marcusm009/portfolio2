# Marcus Mills

An interactive 3D portfolio by [Marcus Mills](https://github.com/marcusm009), software engineer.

Home opens on **About** or a requested hash such as `#projects`. Use the face menu to read any of the four portfolio pages. With a face button focused, use the arrow keys to move across the grid and Enter or Space to read. Escape returns focus to the current face button. The four side faces wrap around the prism in menu order, one quarter turn apart. The bonus pages Top and Bottom appear above and below About as you clear levels. The long side runs horizontally in landscape and vertically in portrait. Resize reframes the current page and keeps progress.

Press Right or swipe left for the next page. Press Left or swipe right for the previous page. Pages wrap in menu order (**Top**, **About**, **Projects**, **Résumé**, **Contact**, **Bottom**), skipping locked pages. Vertical scrolling and paging keys stay within the article. **Camera** (default) orbits the prism. **Roll** moves the prism under a fixed camera. The first valid value wins in this order — URL (`?transition=roll#about` or `?transition=camera`), developer override (`localStorage.setItem("portfolio-transition", "roll")` then reload), build flag (`VITE_TRANSITION_MODE=roll npm run build`), then `camera`. Only `camera` and `roll` are valid. Clear the override with `localStorage.removeItem("portfolio-transition")`. URLs never write storage. Reduced motion skips animation.

Visiting the fourth distinct portfolio page through the menu opens the board automatically. Reader arrows and swipes keep the article open. **Play** skips ahead. Roll with WASD, the arrow keys, or the on-screen arrows, drag to orbit and pinch or scroll to zoom. Unsupported landings reset the block. **Expand** and Escape read a panel in place. Selecting a face from play resets the block and restores full-page reading. Choose **Play** to return to the board.

With the board focused, physical arrow keys orbit the camera. About 1.5 seconds after you release a drag, pinch or arrow key, or stop scrolling, the camera returns to the level view. **Swipe on** locks the current angle for rolling. Switch it off to resume camera control and recentering.

To unlock every level in Play, enter ↑ ↑ ↓ ↓ ← → ← → on the pad or with swipes, then tap **B** (Help) and **A** (Sound) while those letters are visible. Keep each gap under three seconds. The keyboard version ends with **B A** after the same arrows. The final A is consumed only on a match. Otherwise A rolls left.

In **Menu → Levels**, each numbered tile in the personal bests row lights up when you finish that puzzle. Unlocking levels with the code leaves your records intact.

Stand upright on the red ring to finish a level. Level 1 opens **Top** (the original board format) and **Play L2**. Level 2 opens **Bottom** (how the prism works). Locked pages are hidden from the menu. Loading a locked hash opens About. **Menu** (P or Esc) opens Levels, Reset Block, Graphics (High or battery-saving Low) and Swipe on phones. **Reset Block** restarts the current puzzle. Use **Help → Reset level progress** to relock both caps. In Play, use **Sound** between **Menu** and **Help** to toggle cues and ambient audio. Ambient audio stops when you return to the portfolio. The browser stores completed levels and sound separately in `portfolio-levels-v1` and `portfolio-sound-v1` when storage is available.

Without JavaScript, home shows the full articles and links to the standalone pages. A failed entry module or graphics startup reveals the fallback directory and articles. The standalone pages share `header.html`, link back via **View in 3D** and include the HTML résumé at `/about/#resume` and PDF at `/resume.pdf`. Vite inserts `content/*.html` into both surfaces.

## Development

Run `npm ci` and `npm run dev` with a current Node.js LTS release. The scene uses Babylon.js 8, Havok WebAssembly and WebGL. The static horizon uses CSS gradients. Fonts resolve locally.

- `npm run typecheck` checks TypeScript.
- `npm test` runs Vitest, including guided state, input thresholds and Babylon camera math using NullEngine.
- `npm run build` checks types and builds the site into `dist/` with Vite.
- `node scripts/check-site.mjs` checks built markup, IDs, navigation and local references. For subdirectory hosting run `VITE_BASE=/portfolio-phase1/ npm run build` followed by `VITE_BASE=/portfolio-phase1/ node scripts/check-site.mjs`.

All four documents use production www canonicals and share images. Non-root `VITE_BASE` builds automatically emit noindex. For a root preview set `VITE_NOINDEX=1` (or `true`) in the build environment. Leave it unset for public production.

## Live-site E2E tests

After `npm ci`, install Chromium once. Both the desktop and Pixel 7 projects use Chromium. The suite targets https://new.mmills.io by default.

```sh
npx playwright install chromium
npm run test:e2e
npm run test:e2e:desktop
npm run test:e2e:mobile
SITE_URL=https://clanks-mac-mini.tailee67e6.ts.net/portfolio-phase1/ npm run test:e2e
npx playwright show-report playwright-report
```

For a local build, run `npm run build && npx vite preview --port 4173` in one terminal and `SITE_URL=http://localhost:4173/ npm run test:e2e` in another. Vite serves the homepage for unknown HTML routes, so the local check requests the raw missing-path status and verifies `404.html` separately.

The startup checks accept a readable fallback. The face navigation test requires working WebGL and exercises the automatic board reveal. Use trusted deployments because Chromium runs with software WebGL enabled.

### Videos and GitHub Actions

Playwright records every test in both projects at `test-results/<test>/video.webm`. Open a WebM in Chrome or run `npx playwright show-report playwright-report` and select a test to watch its video. For a full walkthrough, look for **navigate the face net and return from the board**. Save any recordings you want to keep before the next run. Traces and screenshots are kept only for failures.

The [Portfolio E2E workflow](.github/workflows/e2e.yml) runs on pull requests targeting `main`. It builds the PR at the root path and tests a Vite preview at `http://localhost:4173/`. A single PR comment updates with desktop and mobile results and links to the run and both artifacts. If a fork's token cannot comment, open the run in Actions.

- To test a trusted deployment, choose **Actions → Portfolio E2E → Run workflow** and set `site_url` (default `https://new.mmills.io`).
- The daily run tests `https://new.mmills.io` at 12:00 UTC.
- Runs upload **e2e-videos** and **playwright-report** even after test failures. Both expire after 14 days. Extract the downloaded archive before opening videos or serving the report with `npx playwright show-report <extracted-report-directory>`.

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
