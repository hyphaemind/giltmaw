# Jadefang: build and replay

The first hunt is a fixed showcase. Subsequent hunts advance through 64 precomputed runs. Use `?hunt=18327` to select a specific recording, or `?hunt=0` for the opening. Space spins when the page has focus. Tap the cabinet or press Escape after the first 400 ms to skip a celebration.

Python owns line evaluation, bonuses, state transitions and combat cues. JavaScript plays the SDK event books; it does not roll symbols or score spins. These are recorded arcade outcomes, not live RGS sessions or a real-money release. The [design](../games/giltmaw/design/DESIGN_SPEC.md) documents the rules.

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
