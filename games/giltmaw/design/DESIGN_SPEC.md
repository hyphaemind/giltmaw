# Jadefang 0.6.0 | The dragon hunt

One action starts one independent round in `base`, the only mode. It costs 1× the selected amount, including all free spins. No feature purchase, autoplay of new rounds or carryover between rounds. The internal project ID remains `giltmaw`.

## Math

Four horizontal lines cross a 5 × 4 board. Each row awards only the longest identical run of at least three symbols starting at the left edge. Rows add together. Values are multiples of the play amount before line boosts. No wilds or substitutes.

| Symbol | 3 | 4 | 5 | Effect, once per spin |
| --- | ---: | ---: | ---: | --- |
| Sword | 1 | 4.2 | 25 | Break one remaining scale |
| Crown | 0.9 | 3.5 | 24 | Crowns anywhere count toward fire awards |
| Emerald | 0.8 | 2.8 | 16 | Three or more anywhere trigger Dragonfire |
| Torch | 0.7 | 2.3 | 10 | Add 0.2× per distinct column containing a crown |
| Key | 0.6 | 1.7 | 7 | Add 1× from the chest |
| Orb | 0.5 | 1.4 | 5 | Double all line wins, including its own |

Dragonfire adds 0.5× plus 0.2× per visible crown even without a line. Only lines receive armor and orb multipliers. Flat awards add independently. The [rule file](../game.yaml) stores integer hundredths and separate symbol weights for the initial and free boards.

### Which return applies?

| Metric | Natural model | Full weighted table | Recorded demo |
| --- | ---: | ---: | ---: |
| Rounds | — | 1,000,000 | 4,096 |
| Return | 96.283386% | 96.349991% | 96.349990% |
| Base contribution | 49.621817% | 49.413883% | 54.018925% |
| Free contribution | 46.661569% | 46.936108% | 42.331065% |
| Hunt per round | 2.350883% | 2.335897% | 2.429086% |
| Vault per round | 0.435509% | 0.437588% | 0.480168% |
| Any return | — | 25.653122% | 28.245189% |
| Return above cost | — | 19.155352% | 21.014421% |
| Population standard deviation | — | 6.261709× | 4.720136× |
| Highest recording | — | 1,164.2× (#257260) | 117.8× (#2774) |

Round `i` uses `Random(18327 + i)` offline. Each cell is drawn independently from the pool for that spin. The analytical model follows the remaining free spins and armor states, including the extra spin and the mean vault gift of 12.97×. It does not use sampled payouts.

The unweighted million returns 96.70484%. To target 96.35%, the exporter holds every positive result at weight 1,000,000 and solves for a single integer weight for all zero results (1,004,960). It does not edit boards or prizes. The maximum occurs once, with probability 1,000,000 / 1,003,682,919,040, about one in 1,003,683. It is a limit of the exported distribution, not of the unbounded set of possible seeds.

The demo uses the first 4,096 books with separate calibration (positive: 1,000,000; zero: 820,551). It only contains 6× and 15× vault gifts. The two builds have similar long-run returns, not identical volatility, hit rates or tails. The demo starts at 1,000 virtual gold on each page load. It has no monetary value.

## Mechanics

| Scales intact at reveal | Line strength | What changes on a sword line |
| ---: | ---: | --- |
| 3 | 1× | Crack the first plate and start seven free spins. Without a sword line the round ends here. |
| 2 | 2× | Break the second plate. Keep the remaining spins. |
| 1 | 3× | Break the last plate, open the Ember Vault and add one spin. |
| 0 | 5× | Award lines normally. No further extension. |

A strike changes strength on the **next** spin. Several sword lines on one board still remove only one scale. A round lasts one, eight or nine reveals. On the final reveal inside the vault, the book adds one gift. Its natural draw weights for 6×, 15×, 40×, 120× and 1,100× are 7,000, 2,200, 700, 85 and 15 respectively. The gift is distinct from the total round award.

The full table has 23,445 hunts and 4,392 vaults. Median return including the triggering spin is 12.4×. Of 168,507 free spins, 32,974 return zero (19.57%). The table contains 1,328 distinct round returns.

## Choreography

The camera stays fixed. The dragon stands left of the board in landscape and above it in portrait. An opening guide hides all spin controls. Normal timings below are presentation targets, not settlement timers.

| State | Trigger and motion | Next state |
| --- | --- | --- |
| Reveal | Five staggered strips, 670–1,170 ms each. Only the recorded board can land. | Highlight the winning rows and fire symbols. |
| Strike | A sword removes a plate over 1,100 ms. | Retain its crack and update strength for the next spin. |
| Fire / powers | Breath crosses the board in 1,930 ms. Relic effects run for 1,450 ms when present. Plain line highlight: 740 ms. | Show each component and increment the gross counter. |
| Vault | The last scale breaks. The hall changes to the caldera over 2,400 ms. | Preserve remaining spins; show the gift on the final one. |
| Settlement | Save completed reveals for active rounds. After settlement, profitable hunts get a 1,450 ms finale. | Show the signed net, enable the receipt and wait for manual input. |

Fast presentation, reduced motion and skipping never change the book. A recorded reveal can be restored after a lost checkpoint without initiating a new play. See the [connected client contract](../../../docs/RGS.md) for wallet units, replay and recovery.

## Audio

Original Web Audio effects unlock on a gesture. There is no music bed. The launch and individual reel stops lead into sword impact, breath and relic sounds. The vault opening and final gift have distinct cues. Larger counts tick; a non-positive net uses a neutral ending. Mute persists across reloads when local storage is available. Skipping or hiding the page stops active voices.

[Build and test](../../../docs/BUILD.md) · [Verification report](../../../docs/math-0.6.0.json) · [Operator artwork](../../../docs/MEDIA.md)
