# Jadefang | Build and verification

## Recorded demo

Open `index.html` directly. No account or server is used. The demo selects a recording uniformly with replacement from the first 4,096 exported rounds. `?hunt=1` starts with a miss, `?hunt=36` returns less than the cost, `?hunt=26` starts a hunt without a vault, and `?hunt=56` opens the vault. The selection applies to the first round only. The browser never evaluates lines or changes the recorded outcome.

```sh
python build.py
node test.cjs
node deck-stats.cjs
```

With `playwright-core` available and `EDGE` set to a Chromium executable, run `node test-browser.cjs` from the root. Pass the deployed URL as an argument to check that build. Tests cover one debit, a free sequence, net losses, help, reduced motion, skipping and the next round.

## Python package

Use the bootstrapped `hyphaemind/slot-template` environment (`studio_math`, `studio_schemas`, Python 3.12.10, `zstandard` 0.23.0) with Math SDK `141b4e89065ac4400769709a919259a923430c4d`. Run from the repository root. The output directory must not exist.

```sh
python -m unittest discover -s games/giltmaw/tests
python games/giltmaw/math/stage_fixtures.py --check
python games/giltmaw/math/stage_fixtures.py --package ../jadefang-0.5.0
python games/giltmaw/math/verify.py ../jadefang-0.5.0
```

`stage_fixtures.py` without options regenerates the demo fixtures. Rebuild `index.html` after updating them. Keep the full package outside the public demo. Its only files are `index.json`, `books_base.jsonl.zst` and `lookUpTable_base_0.csv`.

`audit.py DIRECTORY` independently reconstructs every settlement and cue. `verify.py DIRECTORY` adds an analytical calculation and SDK checks for ordered book/CSV parity, statistics, submission limits and risk thresholds. Run without `-O`. Compare the results and file hashes against [the measured candidate](math-0.5.0.json). No remote submission is performed.

See [rules and scope](../games/giltmaw/design/DESIGN_SPEC.md).
