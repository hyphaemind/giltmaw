# [Jadefang](https://hyphaemind.github.io/giltmaw/)

A five-reel, four-row arcade hunt in a medieval keep. Break three scales before you run out of provisions. There are no wagers, purchases or cash value.

Open `index.html` in a browser, even offline. Press the round spin dial to play. The book button opens rules and current resources; the motion button pauses animation. All art and scripts are embedded in the standalone build.

- **Swords** — three or more from the left on a row crack a scale and grant a free spin. Play it with the same dial; it costs no provision and doubles line marks.
- **Emeralds** — three on the same board trigger breath, worth eight marks plus four per visible crown.
- **Keys, orbs and torches** — a key line opens a 12-mark chest. An orb line doubles all line marks once, stacking with free spins. A torch line ignites each column with a crown for four marks per column, not per crown.
- **Ember Vault** — the third broken plate reveals the vault. Press the dial for a last free spin with 12 additional marks. Damage remains visible until the next hunt.
- **Rows** — three, four or five matching relics from the left score 6, 12 or 24 marks. An unmatched sword never hits the dragon. Only settled outcomes trigger combat effects.

## Recorded arcade build

The opening hunt uses the same draw order as the gameplay clip. Subsequent hunts advance through 64 precomputed runs. Use `?hunt=18327` to select a specific recording, or `?hunt=0` for the opening. Space spins when the page has focus. Tap the cabinet or press Escape after the first 400 ms to skip a celebration.

Python owns line evaluation, bonuses, state transitions and combat cues. JavaScript plays the SDK event books; it does not roll symbols or score spins. These are recorded arcade outcomes, not live RGS sessions or a real-money release. The [design](games/giltmaw/design/DESIGN_SPEC.md) documents the rules.

### Reproduce

`python build.py` builds the offline HTML from the committed fixtures with the standard library. Run `node test.cjs` for replay consistency or `node deck-stats.cjs` for recorded event counts.

To regenerate the fixtures, use the bootstrapped `hyphaemind/slot-template` Python environment with its installed `studio_math`, `studio_schemas` and pinned Math SDK (`141b4e89065ac4400769709a919259a923430c4d`). From this repo with that environment active:

```sh
python games/giltmaw/tests/test_math.py
python games/giltmaw/math/stage_fixtures.py
python games/giltmaw/math/stage_fixtures.py --check
python games/giltmaw/math/audit.py
python build.py
node test.cjs
```

The score-only `game.yaml` uses the template’s board, symbols and paylines with a custom hunt profile instead of stake modes or an optimization target. `game_config.py` binds the template SDK path and builds the paytable. `game_calculations.py` runs SDK Lines, `gamestate.py` handles hunt resources and `game_events.py` records SDK Books. `marks` are not currency; SDK monetary fields remain zero.