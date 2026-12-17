# Chest and tablets

A redesign concept for Marcus Mills’s portfolio at new.mmills.io.

## Vision & Narrative

**Read Marcus’s portfolio. Pack it for delivery. Roll it into a recruiter’s inbox.**

Open on Marcus’s name, his work and an invitation to play.
A visitor with thirty seconds can download the résumé and leave.
A visitor who stays gets to deliver the same portfolio they just read.

Each article sits on the front of a thin stone tablet.
A narrow bevel catches the light. The back is plain stone with a small maker’s mark.
The article stays upright and scrolls inside the carved border.
Only the selected tablet needs live text.

The container gives the puzzle piece a job.
A rigid, sealed 3D envelope makes the mail metaphor immediate.
A metal-bound stone chest makes the weight of each roll believable.
Either way, a matching seal on the package and the inbox tells visitors where to go.

### What goes inside

| Tablet | Source | Keep within easy reach |
| --- | --- | --- |
| About | `content/about.html` | Marcus’s portrait, current role and location |
| Projects | `content/projects.html` | Project descriptions and enlargeable screenshots |
| Résumé | `content/resume.html` | Download résumé (PDF), experience and education |
| Contact | `content/contact.html` | Email, GitHub and LinkedIn |

Pack all four every time, even if the visitor presses **Play** immediately.
Reading a page should never feel like checking off a required field.

Keep the two bonus pages as collectible tablets on the Browse shelf.
They tell the story of the site and stay behind when the application ships.

- Level 1 reveals **The original board** (`#top`).
- Level 2 reveals **Inside the prism** (`#bottom`). Update its description of six
  projected faces to explain the new shell and the single reading surface.

These come from `showProgress()` in `src/reader.ts`.
Keep the old hashes and locked-page fallback to About.
Use descriptive titles in the menu now that the pages have no fixed position on a box.

### The first delivery

1. Show **Play** with a short hint, “Deliver the portfolio to the red inbox.”
2. On Play, save the current page, scroll position and focus.
   Replace the live article with its engraved icon while the tablet is still facing us.
3. Show four distinct stone edges sliding into the container in quick succession.
   If a bonus is open, leave it on the shelf and draw the four originals from the stack.
4. Close the lid or fold the flap. The seal clicks into place.
5. Pull back to reveal the same sealed object standing on `S`.
   Show the destination briefly, then enable movement.

Aim for about a second from Play to control.
On later levels start sealed. A fall resets the piece without replaying the packing scene.
With reduced motion, cut straight to the sealed piece and show the objective as text.

## Why It Solves the 2D+3D Technical Bottleneck

### How the block works today

`src/main.ts` loads `start()` from `src/App.ts`.
Inside `createScene()`, the reader, camera, tile grid and
`HtmlRectangularPrism` share one scene.

In `src/shapes/HtmlRectangularPrism.ts`, the height-two box is invisible.
It carries four 1×2 side transforms and two 1×1 end transforms.
Each gets a DOM panel through `attachHtmlFace()`.
The split cubes already have visible Babylon meshes and steel materials.

The HTML surface lives in `src/shapes/faces/HtmlFace.ts`.
`scripts/surfaces.mjs` generates texture assets, a separate job.

After camera rendering, `attachHtmlFace()` combines the node’s world matrix
with the scene transform. `cssMatrix()` turns that projection into a CSS transform.
The browser paints selectable text and working links in a separate layer.
Babylon’s depth buffer cannot hide individual pixels of that layer behind a tile.

The current code checks which side faces the camera and whether the face is below
the floor. During a goal drop it even picks which edge to clip based on whether
the panel is upside down. Those tests describe a convex box and a floor.
They cannot account for every overlap with a bridge, a rim or another tablet.

### Give each mode one rendering job

| Moment | Babylon draws | Browser draws |
| --- | --- | --- |
| Browse | Stone, bevels, container and inactive tablets | One article on the unobstructed front |
| Expand | A still backdrop | A full-size, normally laid out reader |
| Pack | All four tablets, their marks and the closing shell | Controls and status only |
| Play | The entire 3D world, including the moving piece and inbox | HUD, menus and controls |
| Pause to read | Frozen board | A conventional article over the board |

**Play becomes 100% native WebGL for the 3D scene.**
Use an opaque visible shell attached to the existing rolling transform.
Keep the footprint, edge pivots, fall behavior and collider dimensions.
Let the same depth test handle stone, rails, the shell and the goal cover.
Use solid geometry for the backs and ends. No article turns edge-on, changes
aspect ratio mid-roll or needs a CSS cutout as it goes through the floor.

The shell should fit inside the original 1×1×2 bounds.
Inset hinges and straps so a flat landing looks flush.
On a split tile, substitute two matching one-unit cases using the existing
active red and idle gray cube treatment. Rejoin along the center band.
Neither half needs its own collection of readable pages.

### What still needs care

- **Reading angle.** Attach one reusable front node in Browse.
  Let `attachHtmlFace()` project only when the tablet is stationary and clear.
  Disable the node and remove its panel from focus before any overlap or turn.
  Bring text back after the next tablet settles. Never slide a lid over live HTML.
- **Framing.** `revealCamera()` in `src/reveal-camera.ts` currently knows the
  poses of the prism faces. Give it a reading pose and a board pose instead.
  Revisit `framing()` and `handoff()` in `src/reveal-state.ts` for the new aperture.
  A portrait article needs room to reflow even when the game piece is narrow.
- **Mobile alignment.** The reported flat, displaced rectangles lose their role
  in Play. A projected front can still drift on resize or browser chrome changes.
  Check the bezel against the article after rotation, zoom and font loading.
  If the fit fails, dock the article in normal page layout.
- **Ownership.** `HtmlRectangularPrism` also runs rolls, falls and completion.
  Separate its visual children from those responsibilities. Keep one source of
  puzzle state through packing, pausing, splitting and resetting.
- **Cost.** Budget for shell art, a believable hinge, camera movement and input
  timing. Reuse stone and metal textures. Keep silhouettes legible on Low graphics.

## Three options for the pre-game / Browse scene

All three open on About or the requested unlocked hash.
The sketches show a desktop arrangement. Phone layouts keep the same reading order.
Effort estimates include the Browse scene and packing choreography.
All options share the Play shell and inbox work.

### A. Reading stand (S)

A single tablet fills the view. An open chest waits beside it.
The first impression is a readable portfolio with a small puzzle invitation.

```text
 Marcus Mills                         [Play]
 About    Projects    Résumé    Contact

 +---------------------------+      /----/
 | About            [Expand] |     /____/
 | Portrait   Role, location |     |    |
 | Article continues         |     |____|
 +---------------------------+    Inbox ↗
```

**Desktop.** Keep the stone face parallel to the screen.
Place the chest in the right margin with its open lid pointing toward the stand.
Three exposed edges behind the selected page suggest the rest of the set.

**Portrait.** Use nearly the full width for text.
Show a shallow lip of stone and a small open-case icon beside Play.
Reveal the full chest only once the visitor starts packing.
Keep the PDF link high on the Résumé page.

**Read and switch.** Choose a title or swipe horizontally.
The old engraving fades, the next front settles and its article appears.
Vertical gestures scroll the article. Expand removes the stone margins.
Close returns to the same paragraph.

**Pack.** The camera widens as the stand tips toward the open chest.
The other three slabs slip in first. The selected one lands on top.
Close the lid and rotate the case onto its short end at spawn.

**Why choose it.** The visitor can read immediately. One fixed reading pose
also gives the clearest test of projection on a phone.

**Trade-off.** The chest is easy to miss in portrait.
The Play hint and seal have to explain the delivery before the pullback.

### B. Archivist’s worktable (M)

Look down at four engraved tablets laid out like a physical application packet.
The visitor can see the scope of the portfolio at a glance.

```text
 +---------+ +----------+    +-----------+
 | About   | | Projects |    | Selected  |
 +---------+ +----------+    | article   |
 +---------+ +----------+    |           |
 | Résumé  | | Contact  |    | [Expand]  |
 +---------+ +----------+    +-----------+
       [Open case]                [Play]
```

**Desktop.** Put four shallow recesses on the left and a reading pad on the right.
Start with About lifted onto the pad. Its labeled recess stays selectable.
Show icons and short titles in the recesses, never four miniature websites.

**Portrait.** Put a compact two-by-two index above the reading pad.
Scroll the index away with the article. Keep the page picker in the top bar.
A deep link lands directly at the chosen heading with the index above it.

**Read and switch.** Tap a recess or use the keyboard grid.
Return the old stone to its outline and lift the new one onto the pad.
Expand fills the viewport. Close restores the pad and selected outline.
Unlocked bonus tablets sit in a separate row below the four.

**Pack.** Return the selected stone to its recess.
The case opens in the middle of the table. Each stone slides inward
and drops one slot. The tabletop pulls away to expose the board.

**Why choose it.** The four pieces of the application are explicit.
Visitors looking for a specific document can jump straight to it.

**Trade-off.** The index takes space from the article.
Moving between a grid and a reading pad needs separate desktop and phone paths.
Keep the visible labels and keyboard focus in sync as stones move.

### C. Inbox sorting rail (L)

Start inside a miniature mailroom. A rail runs past a reading window
to an open carrier, with the red inbox visible across a gap.

```text
 [Stone] --> +----------------+ --> [Case]    [Red inbox]
             | Projects       |                  ◎
             | Article        |     [Play]
             +----------------+
             [Prev]  2/4  [Next]
```

**Desktop.** Frame the active tablet head-on at the center.
Let the rail recede on either side. A single gap between the carrier
and the inbox foreshadows the puzzle without showing the whole solution.

**Portrait.** Run the rail across a narrow strip above the article.
Show the selected stop and the destination seal. Crop the scenery first.
Keep Previous and Next reachable without dragging the 3D scene.

**Read and switch.** Step the rail with arrows or swipes.
A menu jump advances directly to the requested stop.
Never auto-advance while someone reads. Expand hides the machinery.
Close returns to the same stop. Bonus pages use a side shelf off the rail.

**Pack.** The reading window retracts. The rail feeds all four stones
through the case mouth, then the carrier rolls onto the launch tile.
Match the last shot to the actual level camera before accepting input.
Treat the launch movement as scenery so it costs no moves.

**Why choose it.** Visitors see the destination before pressing Play.
The same machinery explains both loading and delivery.

**Trade-off.** The rail needs additional art, moving parts and camera clearance.
The scenery could be mistaken for playable tiles. A phone loses much of the vista.
Prototype the smallest portrait view before building the full set.

### Shared reading and navigation behavior

Keep the public navigation contract in `README.md` except for the proposed
changes to automatic Play and reading during a run.

- `guide()` in `src/reveal.ts` coordinates page selection, docking and Play.
  Keep direct hashes, reader swipes and wrapping through unlocked pages.
  Adapt `net` and `neighbor()` in `src/reveal-state.ts` to the visible menu layout.
  Keep arrow navigation, Enter or Space to read and Escape to restore focus.
- Today `visit()` can open the board on the fourth distinct core menu visit.
  Reader paging keeps the article open. Prefer **explicit Play** everywhere.
  On the fourth visit, highlight Play once and leave the requested page readable.
- Keep `createPanels()` and the scroll and focus behavior of `readerFor()`
  in `src/reader.ts`. Reuse the article for Expand. Keep the project screenshot
  dialog in `src/gallery.ts`, where `show()` and `magnify()` handle image viewing.
  The dialog gets first use of Escape and horizontal gestures while open.
- Use the slim Option A preview as the portrait starting point.
  `setupTopbar()` in `src/topbar.ts` currently enables it with `?topbar=slim`
  in portrait up to 849px wide. Rename **Faces** to **Pages**.
  Keep one row and the safe-area spacing in `src/topbar.css`.
- Preserve `headroom()` in `src/headroom.ts` so scrolling down frees reading space
  and scrolling up restores navigation. Let `src/portfolio.css` handle article
  reflow and portrait images. Use `frame()` in `src/viewport.ts` for board framing.
  Rotation should preserve the selected page, reading position and puzzle state.
- Keep the fallback articles and standalone links available through the startup
  path in `src/main.ts`. Packing should never be required to reach content.

## Container comparison

| Consideration | 3D sealed envelope | Stone/metal chest |
| --- | --- | --- |
| First impression | Personal correspondence. The job application reads immediately. | A valuable collection. The stone belongs with the board. |
| 1×1×2 proportions | A thick dispatch case with folded seams. A paper-thin silhouette would misrepresent the footprint. | Two square compartments under one long flush lid. Natural fit for the puzzle. |
| Tumbling | A diagonal flap and wax seal read from the front. Repeat the seam around the sides so the back stays recognizable. | Bright corner guards and a dark center band show the axis from any angle. |
| Packing | Slide the stack into a sleeve, fold the flap and stamp the seal. | Seat four slabs, swing the lid shut and snap a latch. |
| Split levels | Two sealed packets need a visible joining strap. | Two matching halves separate cleanly at the band. |
| Main risk | A thick envelope can look like a parcel at board scale. | A chest can suggest treasure. Put an envelope stamp on both ends and the goal. |

Use a light brass seal on the player and reserve the red destination ring for
the inbox. Keep the existing red active cube unmistakable during split play.
Check recognition from above, from behind and while lying across two tiles.

## Delivery / Goal Moment

Keep the red ring on `G`. Give it an inset mail flap and the same envelope
stamp as the case. Show “Stand upright on the inbox” on the first board.
A long edge lying across the ring should leave the flap closed.

1. **Qualify.** Keep `step()` and `finished()` in `src/puzzle.ts` and `won()`
   in `src/levels.ts`. Only the intact upright piece wins.
   Either end can lead. A lone cube cannot deliver.
2. **Accept.** In `src/ground/TileGrid.ts`, the current goal inset is only
   0.65 units wide. Treat it as a mark on a full-tile cover.
   Slide the cover aside and mask the descending shell at floor level.
   A solid tile would look closed as the case sinks. Give the opening
   a dark interior and a depth mask below the rim. Keep support rules unchanged.
3. **Drop.** Reuse `goalDrop()` in `src/gameState.ts`.
   The current descent takes 700 ms and completion arrives at 1,600 ms.
   Close the cover after the shell clears it. Reduced motion skips the descent
   and keeps the confirmation readable.
4. **Confirm.** Stamp the flap and show **Portfolio delivered** with
   “Recruiter’s inbox · New application from Marcus Mills.”
   This is a fictional receipt. Nothing is submitted or emailed.
   Leave room for the level result, personal best and any new bonus tablet.

`docs/bloxorz-mechanics.md` describes a visible piece after the win.
This proposal follows the running drop sequence in `HtmlRectangularPrism`.
Keep the completion cue and progress update in `src/App.ts` on entry to
`dropping`. Show the receipt once, then use the existing level flow.

Keep the Konami shortcut in Play. `advance()` in `src/konami.ts` recognizes
↑ ↑ ↓ ↓ ← → ← → B A with a three-second gap limit.
Preserve keyboard, pad and swipe entry, including Help (B) and Sound (A).
The `enter()` path in `src/App.ts` unlocks progress without awarding records.
It should reveal the bonus tablets without generating a delivery receipt.

### Reading during a run

Today selecting a face from Play resets the block.
Offer **Menu → Portfolio** as a pause action instead.
Finish any pending landing, then freeze the board and open a plain reader
at the last page. Keep Résumé and Contact one selection away.

Use the pause clock and input guards in `src/App.ts`.
Suspend rolls, orbit, swipe and code entry while reading.
Close the gallery first, then the reader. **Resume puzzle** restores focus,
camera, move count, switches and both cube positions without repacking.
Keep **Reset Block** separate. During delivery, finish the receipt before opening
the reader so progress cannot be awarded twice.

## Recommendation & Decision Checklist

**Start with A, the reading stand, and a metal-bound stone chest.**
The first screen gives Marcus’s work the most space.
The chest fits the existing roll and split rules, and a stamped envelope
on each end keeps the application story visible even after a tumble.

| Decision for Marcus | Recommended choice | Alternative |
| --- | --- | --- |
| Which first view? | A. Reading stand | B. Worktable for direct discovery or C. Rail for a stronger story |
| What rolls? | Chest with an envelope seal | Rigid sealed envelope |
| What starts packing? | Explicit Play, with a prompt after page four | Keep the fourth-menu-visit trigger |
| How does reading affect a run? | Pause, read and resume in place | Keep the current return to Browse and reset |

For the first prototype, follow one visitor from `#resume` to the PDF link,
through packing and into the first inbox. Repeat in portrait with reduced motion.
Then check a split level and a mid-run visit to Contact.
The concept works if the visitor can find the résumé immediately, recognize
the destination without a tutorial and return from reading without losing a move.
