# Surface maps

All WebPs are original procedural artwork with no third-party inputs.
Run `node scripts/surfaces.mjs` with Playwright Chromium installed to regenerate
the diffuse maps from a fixed seed.

- Steel-lit (512 × 512) combines fine gray grain with a broad baked sheen.
  CSS layers it over the HTML at 12% opacity. Steel (512 × 512) precomposes
  that same 12% finish over white for the split cubes' diffuse multiplier.
- Slate 0–5 (256 × 256 each) use independent multiscale noise, warped veins
  and fine mineral grain. Grid parity separates neighboring cuts, and a
  coordinate hash selects the cut and quarter turn within each set.
- Relief (512 × 512) is the original slate tangent-space normal map. All
  slabs share it at reduced strength for fine surface detail.
