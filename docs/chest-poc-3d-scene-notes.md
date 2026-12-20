# Stone mailroom scene

Run `npm run dev -- --open=false` from the repository root and visit the local URL printed by Vite. Use the root page for this draft.

The landing page starts `src/workshop.ts` directly. Babylon renders the full viewport. The original articles remain available in the fallback if JavaScript or graphics are unavailable. The workshop has no HtmlMesh, GUI, live articles or game entry.

Four limestone tablets sit on brass and iron tracks in front of a wall of mail slots. The lower dispatch case and red receiving tray share a seal across a break in the track. A directional light casts shadows and a cool sky light fills the shaded faces. The tablets use the repository's procedural slate and relief maps. The flat area inside each border below the metal title is reserved for future content.

## Controls

- Click or tap a tablet to bring it forward. Select it again, tap empty space or press Escape to return it.
- Drag to orbit and tilt within the front of the workshop.
- Keys 1 through 4 select About, Projects, Resume and Contact. Direct links such as `/#projects` open the corresponding slab.
- Reduced motion removes interpolation for focus and orbit.

At viewport aspect ratios below 1.12 the four stops split into two tiers. The camera fits the selected slab using both the horizontal and vertical field of view. Framing, lighting and touch feel still need visual review on real devices.
