# Rolling puzzles

The [Coolmath Games instructions](https://www.coolmathgames.com/0-bloxorz) describe the original upright exit, weight-sensitive floor and switches, reversible and permanent bridges, and independently controlled cubes. These boards use original layouts and the portfolio’s red ring and rolling prism.

| Tile | Rule here |
| --- | --- |
| G | The red ring represents the exit hole. Only the intact upright prism wins. It stays visible to allow continued exploration. |
| F | Orange cracked glass retracts under a standing prism. A flat prism or single cube can cross. |
| O | Any newly arriving piece presses a round switch, even one end of a flat prism. |
| X | Only the upright full prism presses the cross. |
| B | Red rails match the switch stripe. A solid deck means closed and safe. An open bridge leaves a gap. Each board has one linked group, initially open. Toggle reverses it, close always extends it, and open always retracts it. The levels use toggle and close. The symbol turns red when the deck is extended and the stripe shortens under pressure. |
| T | Stand on paired bars to teleport to the two marked destinations (1 and 2). Move the red cube with the usual controls. Space with canvas focus or the Swap button transfers control. Orthogonal neighbors immediately join into a lying prism along their shared axis. Diagonals remain separate. |

Support is checked before operating a switch and again afterward, including under the stationary cube. A switch cannot rescue an already unsupported landing. Removing support causes a fall, with a tip toward the gap for a half-supported prism. Swapping never retriggers a switch. Falling or Reset Block restores the spawn, floor and initial bridge state. Reduced motion skips the roll and floor transitions and recovers on the next fall tick.

For future shapes, represent each piece with a shape ID and an axis-aligned orientation. Derive footprint, pivot distance, height and goal eligibility from occupied cells. Share those calculations between the solver and roll animation, and give each shape its own mesh and collider.
