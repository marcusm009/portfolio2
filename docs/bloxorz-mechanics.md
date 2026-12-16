# Rolling puzzles

The [Coolmath Games instructions](https://www.coolmathgames.com/0-bloxorz) describe the original upright exit, weight-sensitive floor and switches, reversible and permanent bridges, and independently controlled cubes. These boards use original layouts and the portfolio’s red ring and rolling prism.

| Tile | Rule here |
| --- | --- |
| G | The red ring represents the exit hole. Only the intact upright prism wins. It stays visible to allow continued exploration. |
| F | Orange cracked glass retracts under a standing prism. A flat prism or single cube can cross. |
| O | Any newly arriving piece presses a round switch, even one end of a flat prism. |
| X | Only the upright full prism presses the cross. |
| a, b, c | Retracted spans of networks A, B and C. Match the letters on the switches and rails. A solid deck supports the block. |
| T | Stand on paired bars to teleport to the two marked destinations (1 and 2). Move the red cube with the usual controls. Space with canvas focus or the Swap button transfers control. Orthogonal neighbors immediately join into a lying prism along their shared axis. Diagonals remain separate. |

## Defining a board

Use equal-width rows in `board(rows, name, switches)`. At the home camera, W goes up a row and D goes right. Use `.` for gaps, `#` for floor, one `S` for spawn and one `G` for the exit. Lowercase letters mark the spans. Each switch glyph maps to a tuple of pressure type, network and action. Without overrides, O and X toggle A.

For example, Backtrack uses `{ O: ['O','A','open'], R: ['O','B','close'], X: ['X','B','toggle'] }`. The first circle connects A permanently. The second circle retracts B. The heavy switch reverses B. Open and close are idempotent. Each contact operates its own switch, with one sound for each resulting bridge change.

The breadth-first solver in `src/solver.ts` scores one successful roll per step. A space in a solution swaps the active cube for free before the next roll. The search tracks both poses, the active cube, the bridge networks and broken floor using the same transitions as Play.

`src/puzzle.test.ts` checks the optimal roll window for each board, replays every solution and removes each span group in turn to check that it matters. It also checks early merges that strand the block and the cost of retracting B on Backtrack. When changing the campaign, review these windows and bump the personal-best key in `src/records.ts` if the old scores no longer apply.

Support is checked before operating a switch and again afterward, including under the stationary cube. A switch cannot rescue an already unsupported landing. Removing support causes a fall, with a tip toward the gap for a half-supported prism. Swapping never retriggers a switch. Falling or Reset Block restores the spawn, floor and initial bridge state. Reduced motion skips the roll and floor transitions and recovers on the next fall tick.

For future shapes, represent each piece with a shape ID and an axis-aligned orientation. Derive footprint, pivot distance, height and goal eligibility from occupied cells. Share those calculations between the solver and roll animation, and give each shape its own mesh and collider.
