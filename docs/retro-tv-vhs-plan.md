# M. Mills · Complete Reel — retro TV and VHS implementation plan

Build a believable studio mailroom that people can operate by touch. Approve the room, equipment, tape handling and phone experience together before putting a single live article on the glass. Delivery comes last.

**Precedence.** Marcus’s latest direction supersedes [Chest and tablets](chest-and-tablets-concept.md), including its reading stand, navigation bars, Expand panel and automatic game entry. Phases 1–4 have one visible surface, the 100vw × 100vh Babylon canvas. No separate HTML UI, HtmlMesh, canvas HUD, floating labels, portfolio integration or game work. Printed lettering and test signals are textures on physical objects. Phase 5 explicitly tests the boundary between this rule and live HTML.

## The story

It’s late in the shift at studio mail dispatch station 04. Under the amber work light sits a walnut CRT on a matching video deck. Marcus Mills has recorded his application on four cassettes. The rigid sleeve beside the deck reads **M. MILLS · COMPLETE REEL**.

ABOUT is playing. Its empty bay bears the same number and stripe as the deck’s illuminated title strip. PROJECTS, RÉSUMÉ and CONTACT are within reach. Pull one and the machine returns the previous tape to its own bay before loading the selection. A visitor can go straight to the résumé and leave with the PDF.

For anyone who wants to get Marcus hired, **EJECT / SEND** packs the last reel. The workbench opens onto button-switched sorting catwalks. Across the gaps, a red recruiter’s screening slot waits for the complete set to drop in upright. Delivery is fictional. Nothing is transmitted, and nobody has to read all four tapes or play to reach the portfolio.

A single cassette is about 7.4 × 4 × 1 inches. Stack four along their thin axis and the core measures 7.4 × 4 × 4, or **1.85 × 1 × 1**. Keep true cassette proportions. Use a rigid shell with end padding and a flush retaining lip to bring the outside to 2:1:1. For example, a 4.25-inch square cross section gives an 8.5-inch length, with 1.1 inches total for end construction and padding. Map the square end to one tile. The long side spans exactly two. The audience sees the same object from shelf to landing.

## Starting point on poc/retro-tv at bb10745

| Area | Keep | Gap to close |
| --- | --- | --- |
| Entry | `index.html` already fills the viewport with one focusable, labeled canvas. `src/main.ts` imports only `./retro-tv/main`. | No root article fallback, hash handling or active game startup. Update the canvas instructions as actions change. |
| Scene | `src/retro-tv/main.ts` uses modular core imports, FreeCamera, warm directional key, hemispheric fill, amber rim, pilot light and 2048 PCF shadows. | Shadow selection partly depends on world coordinates. The pilot is independently positioned. Moving the TV will break alignment without shared anchors. |
| Receiver | `television.ts` has a layered walnut cabinet, aerials, brass trim, recessed bezel, ridged dials, speaker and lamp. Keep the flat 3.84 × 2.88 plane at local (−0.57, 2.35, −1.32). | A 1024 × 768 emissive DynamicTexture paints hardcoded channel cards, scanlines and sheen. No live links. VOLUME is fixed. No deck, case or tapes exist. |
| Set | `workshop.ts` builds rounded lofts, rods and printed labels with StandardMaterial and procedural grain, brushed metal and paper. `dispatch.ts` provides planked oak, teal sorting drawers and MAIL DISPATCH / 04. | The tied parcel and RECRUITER INBOX tray occupy the useful foreground and suggest a second package and destination. Repeated drawers and dial ridges cost many meshes. |
| Input and fit | `main.ts` distinguishes taps from drags at six CSS pixels, picks metadata, eases orbit and focus, turns the knob and pulses the lamp. `state.ts` wraps four presets and fits projected bounds. | CHANNEL advances, ± steps, arrows and 1–4 tune instantly. Glass toggles focus, Enter/Space/F focus, Escape or unmarked taps reset. One wide fit includes aerials, plaque and props even in portrait. Keeping everything visible can shrink targets. Close fit uses 90% of the limiting dimension. |

## Review process

Each phase ends with a live, version-identified preview and the captures below. Marcus reviews the visible result before the next phase starts. Use matching 1440 × 900 desktop and 390 × 844 portrait views, plus a 320 × 568 stress check. Record real-time interactions with the pointer or touch visible in the recording only. Include the previous approved angle alongside changed shots. These are future review deliverables.

Use [poc2.mmills.io](https://poc2.mmills.io/) as the baseline. Publish an isolated build to an assigned *.mmills.io preview host, keeping other experiments untouched. Build at root with `VITE_BASE=/` and `VITE_NOINDEX=1`, verify the emitted robots tag and serve the Vite output with the existing nginx routing. If using `Dockerfile`, first pass the noindex variable into its build stage. It currently declares only VITE_BASE. Keep the last approved build available for comparison and rollback.

## Phase 1 — Establish the room and camera

**Deliver.** Recompose `dispatch.ts` around the TV slightly left of center. Clear the parcel and tray. Keep the station plaque low, drawers in softer shadow and a single red routing mark in the distance. Add a practical task lamp, cable run and a few dated paper routing slips. Reserve a deck footprint under the feet, a case footprint at front right and an unobstructed transfer lane in front of both. Use dimensioned stand-ins for this pass.

Group cabinet parts under a TransformNode, move the screen target and pilot with it and derive framing from transformed corners in `state.ts`. Start near the current slight rightward, downward view. Let the viewer see depth without hiding the deck mouth. Establish a tighter portrait shot with the case forward and angled toward the lens. Crop peripheral furniture and aerial tips first.

**Review and exit.** Show desktop home and both orbit limits, portrait home and a close-up of the lit bench. Approve when the eye goes to the CRT first, the right-hand space reads as part of the workstation and neither camera looks through furniture or below the bench.

## Phase 2 — Build the equipment and complete set

**Deliver.** Add `src/retro-tv/vcr.ts` and `tapes.ts`. Pick a common scale from a proposed 17-inch deck width and size the support shelf to catch all four TV feet. Model a recessed spring flap, cassette guides, smoked display, transport keys, rubber feet, fine horizontal brushing and a guarded EJECT / SEND key. Match the TV’s cream lettering, nickel and amber indicators.

Build one reusable cassette with matte injection-molded ribs, reel windows, hubs, hinged edge, screws and paper spine. Stack horizontally in four fixed rows with long spines facing forward. Give each a number, distinct stripe and large high-contrast title. Print the set name on a broad top panel and repeat it on the front rail. Keep a labeled backstop visible through the vacancy. Define local bay, fully extracted, deck-mouth and seated poses. Check that a flat tape enters long edge first with room for the flap.

**Review and exit.** Show the full four-spine case as a staging shot, normal three-spine home on desktop and phone, a side profile and macro shots of the slot and empty bay. Approve when the deck supports the TV convincingly, all four titles including RÉSUMÉ are correct, and the same cassette fits every bay and the deck without clipping.

## Phase 3 — Make the workstation operable

**Deliver.** In `state.ts` replace card copy with tape IDs, titles and signal colors. In `television.ts` show an idle test field with a small recorded tape ID. Add a transport controller and route typed pick actions through `main.ts`. Use one active ID and one pending destination. Every control selects through the same sequence.

| Physical action | Result |
| --- | --- |
| Tap a visible spine | Select that tape directly. On narrow phones a first tap on the case frames the stack if individual targets are too small. |
| Turn CHANNEL one detent or tap it | Step backward or forward by drag direction, tap for next. Couple the four numbered stops to deck selection. |
| Press TV − / + or use left/right | Previous or next tape, wrapping at both ends. Keys 1–4 select directly with canvas focus. |
| Tap glass or press Enter, Space or F | Square up to the screen. Tap test glass again, press the physical bezel return key or Escape to pull back. Keep the key visible in close view. |
| Drag bare scenery | Orbit within limits in overview. A drag never activates the object beneath release. Escape restores home. |
| VOLUME and EJECT / SEND | Show mechanical travel only for now. Keep SEND visibly locked and unlit until delivery works. Volume controls sound in Phase 7. |

Animate signal loss, flap opening, ejection, straight clearance, lateral travel, return to the vacant row, extraction of the requested tape and insertion. Use a short guided slide along the bench with a lifting carriage for row height. Never pass through the case wall. Commit the title, detent, lamp and stable signal together on seating. Aim for about 1.2 seconds. Ignore repeat selection, coalesce rapid requests to the last target and finish an in-flight swap before changing camera mode. Reduced motion snaps to the valid end state.

**Review and exit.** Record desktop ABOUT → RÉSUMÉ → CONTACT → ABOUT, a portrait case selection and glass return, and a slow close-up of the flap and carriage. Approve when a first-time viewer can find Résumé without instructions, the empty bay always matches playback at rest and rapid taps or canceled drags never duplicate a tape.

## Phase 4 — Finish surfaces, light, motion and phone ergonomics

**Deliver.** Extend `workshop.ts` beyond its StandardMaterial-only helper type. Use selective Babylon PBR materials with a shared environment reflection, aligned walnut veneer, fine roughness variation on metal, subdued plastic highlights, paper fibers and wear at contact edges. Keep bevel highlights narrow. Use warm side light, cool fill and restrained contact shadows under feet and inside bays. Avoid uniformly glossy props. Keep simulated glass curvature in the bezel and edge reflection so the reading plane stays flat.

Add subtle phosphor persistence on signal changes, a brief tracking disturbance and gentle lamp decay. No perpetual flicker or camera drift. Suppress pulses and travel for reduced motion. Recompute home, case and glass poses on resize, rotation and browser chrome changes without losing selection. Keep canvas dimensions full bleed. Inset essential geometry from safe areas. Aim for 44 CSS pixel targets with nonoverlapping pick proxies in the relevant close view. Show keyboard focus by lighting the actual control.

Retain modular Babylon imports. Instance drawer hardware, batch static ridges per dial, atlas labels, reuse cassette resources and update textures only on change. Replace positional shadow heuristics with explicit caster lists. Profile the existing device ratio cap of 2 against 1.5 and 1024 shadows on mobile. Record frame times, draw calls and texture memory during a swap. Target sustained 30 fps on a named midrange phone and 60 on the review desktop.

**Review and exit.** Compare identical desktop and portrait frames at both quality levels, macro shots of wood, glass and tape edges, and clips of rotation mid-swap, thumb operation and reduced motion. Apply the milestone gate below.

### Definition of done for the pre-game 3D scene

- Marcus approves home, orbit, case and glass views on desktop and portrait. The mailroom, loaded title and remaining choices read without added instructions.
- Canvas alone fills the viewport. No live content, HtmlMesh, separate controls or game startup. All labels stay attached to objects.
- All four selections work by pointer, touch and keyboard. Focus, return, interrupted input, resize and reduced motion preserve one physical copy of each tape.
- Extend `state.test.ts` for projected bounds, wrap and transport invariants. Update `television.test.ts` NullEngine rays for world-space anchors, deck and spine hits, replacing the current parentless-screen assumption. Check actual device reach and frame targets alongside passing tests, typecheck and build.

## Phase 5 — Prove one live screen

**Boundary decision.** HtmlMesh projects real DOM through CSS. It cannot satisfy a literal canvas-only rendering rule. Seek approval for one article confined to stationary CRT glass after Phase 4. Keep every navigation control physical. If the rule remains absolute, retain the procedural screen and provide access to existing standalone pages through physical controls opening those routes. Defer live embedding.

**Deliver.** Both `@babylonjs/core` and `@babylonjs/addons` are declared at ^8.11.0 and installed here at 8.11.0. Vite already separates the add-ons chunk. Prototype a lazy `retro-tv/reader.ts` importing HtmlMeshRenderer and HtmlMesh from `@babylonjs/addons/htmlMesh`. Use one renderer and one non-overlay mesh. Test `setContent(element, width, height)` with Résumé first, sized inside the rounded aperture. Set CSS pixel dimensions with `setContentSizePx` from projected bounds. Check canvas alpha, depth masking, layering and bezel corners with the opaque placeholder disabled.

Only enable live input after focus settles. In overview keep a recorded title frame. Hide and inert the article, release pointer capture and restore the texture before any movement. The installed add-on can change body pointer events. Test explicit capture with `captureOnPointerEnter: false`, touch release, cancellation and disposal. Keep the return key outside the article. Verify alignment after font load, page zoom, rotation and device-ratio changes.

**Review and exit.** Show desktop and phone focused Résumé, magnified bezel corners and a scroll → PDF → return recording. Proceed only if readable text and hit positions agree, the first view exposes the PDF and no invisible layer traps input. If unreliable, use the standalone route and document the failing device.

## Phase 6 — Connect all four articles and routes

**Deliver.** Reuse the `vite.config.ts` content substitutions in inert templates in `index.html`. Mount only the selected fragment with a semantic heading. Scope `src/portfolio.css` to the screen. Use `reader.ts` scroll and focus ideas without its required #reader template, six panels or Expand buttons.

| Root hash | Fragment and first useful action | Standalone equivalent |
| --- | --- | --- |
| #about | `content/about.html` · portrait and introduction | /about/ |
| #projects | `content/projects.html` · screenshots and source links | /projects/ |
| #resume | `content/resume.html` · %BASE_URL%resume.pdf from `public/resume.pdf` | /about/#resume |
| #contact | `content/contact.html` · email, GitHub and LinkedIn | /contact/ |

Use `src/faces.ts` aliases and `legacy.ts` query conversion. Bare root opens the room, valid deep links start already loaded and focused. Unknown or locked bonus hashes fall back to About. Push deliberate selections once, replace canonicalized URLs and replay Back/Forward without adding entries. Preserve per-tape scroll and focus. No fourth-visit launch.

Allow native scrolling, selection, Tab and link activation inside the glass. Suspend global tuning and orbit while reading. Adapt `gallery.ts` to enlarge within the aperture, with Escape closing the image first. Use a single column with roughly 16 CSS pixel effective text, responsive images and no horizontal scrolling. Let the short 4:3 viewport scroll vertically. Provide a conventional page link inside the article for zoom or more space.

Label the canvas with keyboard instructions and current selection. Move focus to the heading on entry and back to the canvas on exit. Test screen reader order and visible focus. Add root noscript links and an equivalent startup failure path replacing the unavailable scene, with normal document scrolling restored. Preserve the three existing standalone index files, including Résumé inside About.

**Review and exit.** Capture all four focused views on desktop and phone, a project image close-up, keyboard traversal, Back/Forward and the no-JS landing. Verify real links, PDF, rotation and scroll restoration on touch and desktop. Exit when a visitor can reach every article without playing or using a mouse.

## Phase 7 — Send the set and return to the CRT

**Deliver.** Enable SEND from any settled tape. Save selection, reading position, focus and camera. Release the article, collapse the phosphor to a white horizontal line and extinguish it. Whir, eject, seat the fourth tape and latch the sleeve. Pull up to isometric as bench panels separate into Level 1 tiles. Stand the case on S and reveal the glowing recruiter’s screening slot at G. Enable input only after landing, with zero moves charged. Reduced motion cuts directly to spawn.

Extract board setup from `src/App.ts` behind a shared engine and input owner. Its start path expects legacy DOM and creates its own scene setup. Avoid a second render loop. Separate the native case visual from face attachment in `src/shapes/HtmlRectangularPrism.ts`. Keep pivots and collision bounds, `puzzle.ts`, `levels.ts` and [switch and split rules](bloxorz-mechanics.md). Use two sealed half-case visuals for split levels. Test solver replays before changing any board.

In `ground/TileGrid.ts` replace the small goal mark with a retracting full-tile cover and dark shaft. Only the intact upright set opens it. Follow the running `gameState.ts` goal drop despite the mechanics note about remaining visible. Award progress once. Falls reset without repacking.

Use `pause.ts` and App input guards to finish a landing, freeze time and return to the bench with the previous tape loaded. Keep board state independent of the browse model. Relight the deck key as RESUME to restore camera, moves, switches, broken tiles and split positions. Keep Reset separate. Finish any pending delivery before returning. Use `sound.ts` for gesture-enabled motor, detent, latch, power-down and landing sounds with mute and persistent volume. Never depend on audio to convey state.

**Review and exit.** Record desktop and portrait SEND through first roll, close-ups of the fourth spine and upright drop, plus a paused split run → Contact → resume. Check muted and reduced-motion cuts. Exit when the package stays recognizable, flat passes cannot win and return loses no progress or duplicates a receipt.

## Decisions for Marcus

1. **Selection.** Recommend direct spine picks plus synchronized CHANNEL presets. Judge in Phase 3 whether the numbered dial feels natural enough to keep as a second selector.
2. **Live glass.** Approve the single projected article exception after the scene milestone, or keep the scene strictly canvas-only and open standalone pages. Phone readability and reliable pointer release are the decisive tests.
