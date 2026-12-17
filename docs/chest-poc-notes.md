# Inbox rail PoC

Browse uses a textured CSS rail and a single visible HTML article. Play packs all four core tablets, then places a native Babylon chest on Level 1 for zero moves. Saved levels remain available under Menu → Levels. The in-game portfolio uses the existing pause clock and dialog. Delivery is fictional and sends nothing.

## Try it

1. Run `npm run dev` and open `/#resume`. Try the PDF, Expand, Prev/Next, the Projects gallery and page jumps. In portrait at 849px or narrower, check that Play sits beside Faces.
2. Press Play, dismiss the intro and roll right, up, right. Check the receipt and Level 2 transition. Repeat with reduced motion.
3. Mid-run, open Menu → Portfolio, read Contact or Résumé and resume. Check moves and position. Repeat after toggling a bridge and on Level 6 with the chest split.

## Limits

The rail uses initials and a short fade into the 3D launch. The inbox flap opens and closes instantly. Pause freezes even a roll in progress and continues it on resume. Browser layout, touch targets and animation timing still need Marcus’s review. Verification was limited to Vitest and the production build.
