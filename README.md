# [Jadefang](https://hyphaemind.github.io/jadefang/)

Break three armor scales in eight spins. An animated emerald dragon guards five reels, four rows and the Ember Vault.

Open `index.html` online or offline. **Enter the lair** opens the board without spending a spin. Use **Spin** or Space to play one turn. Select the book to review the same three illustrated rules without advancing the hunt. Animations run by default and respect the system motion preference.

Each page session starts with 1,000 virtual gold. Standard spins cost 1 gold; free spins cost nothing. Win shows the gross award on the last spin. Gold updates with each turn and carries into the next hunt until you reload. No purchases, deposits, withdrawals or cash value.

- **Swords**: three or more from the left on a row crack a scale and grant a free spin. Press **Free Spin**; it costs no gold and doubles line wins.
- **Emeralds**: three on the same board trigger breath, worth eight gold plus four per visible crown.
- **Keys, orbs and torches**: a key line opens a 12-gold chest. An orb line doubles all line wins once, stacking with free spins. A torch line ignites each column with a crown for four gold per column, not per crown.
- **Ember Vault**: the third broken plate reveals the vault. Press Free Spin for a last free spin with 12 additional gold. Damage remains visible until the next hunt.
- **Rows**: three, four or five matching relics from the left score 6, 12 or 24 gold. An unmatched sword never hits the dragon. Only settled outcomes trigger combat effects.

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

The score-only `game.yaml` uses the template’s board, symbols and paylines with a custom hunt profile instead of stake modes or an optimization target. `game_config.py` binds the template SDK path and builds the paytable. `game_calculations.py` runs SDK Lines, `gamestate.py` handles hunt resources and `game_events.py` records SDK Books. The session ledger credits one virtual gold per recorded `marks` unit. SDK monetary fields remain zero.

Optional browser QA: with `playwright-core` resolvable and `EDGE` set to your browser executable, run `node test-browser.cjs` from the project root. Pass a deployed URL as the first argument to test that build.