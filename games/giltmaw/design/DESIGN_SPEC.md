# Jadefang | Independent rounds

The internal SDK identifier is `giltmaw`. `base` is the only mode. Each round starts with three intact scales and costs one unit, including all free spins. One click reveals one spin. No autoplay, persistent progression, purchases or account integration. The demo starts with 1,000 virtual gold per page load. The ledger stores integer hundredths, shows the gross round win and reports net change at the end.

## Rules

Four horizontal lines run across five reels. The longest identical run starting on the left wins once per row: 3 / 4 / 5 symbols return 1.20 / 3.50 / 20.00 units. Effects apply once per spin, not per matching row.

- Swords remove at most one remaining scale. A sword line on the initial spin triggers seven free spins; otherwise the round closes. All free spins double line wins. A third broken scale adds one final spin and opens the Ember Vault. Unused free spins remain, and the last spin awards 12 extra units. No further extensions. A round lasts 1, 8 or 9 spins.
- A key line adds 1. An orb line doubles all lines, stacking with the free multiplier. A torch line adds 0.20 per distinct column containing a crown.
- Three or more emeralds anywhere add 0.50 plus 0.20 per visible crown. Flat awards never multiply.

## Model and verification

The generator draws each cell independently using the base or free symbol weights in `game.yaml`. Round `i` uses `Random(18327 + i)` for reproducible offline generation. The table contains IDs 1 through 1,000,000 with unit weights. Events, marks, lookup values and `payoutMultiplier` are in hundredths. SDK `baseGameWins` and `freeGameWins` are whole-unit multipliers.

The analytical model conditions each line on whether an orb hit must already be present. It handles the dependence between torch hits and crowns in the first three columns, and counts emeralds in the other 19 cells when valuing a crown. Let H be the base sword probability and V the probability of at least two sword spins in seven free spins. Expected return is base EV + H × (7 × free EV + V × (free EV + 12)).

| Metric | Independent model | Exported table |
|---|---:|---:|
| Return | 96.342680% | 96.12549% |
| Initial spin contribution | 50.845048% | 50.70277% |
| Free spin contribution | 45.497631% | 45.42272% |
| Hunt per round | 2.715501% | 2.6903% |
| Vault per round | 0.851730% | 0.8563% |

Design target: 96.35% ± 0.35 percentage points. All rows were replayed. Of 1,000,000 rounds, 794,970 return zero, 12,794 return less than cost but more than zero, and 192,236 return more than cost. The highest return in this specific table is 173.10× (one row, ID 566152), not a theoretical ceiling for the generator. Population standard deviation: 4.95732×. No reweighting or forced opening sequence.

The table return is exact for this artifact. As a simulation of the generator, its approximate 95% interval is 95.154–97.097%, wider than the target band. The offline demo subset has its own return (93.696289%) and highest recording (95.40×); it is not the full table. Do not use its local balance or recording selector for a live integration. Authentication, server-controlled play, settlement, recovery, replay, social token validation and platform review are outside this build.

[Reproduce the checks](../../../docs/BUILD.md) · [Verification report](../../../docs/math-0.5.0.json)
