# Jadefang 0.6.0 | Build and verification

The public page is a recorded game with virtual gold. The Engine client is a different build. A local SDK or browser pass is not Studio approval. No real session is required for any test here.

## Frontend

From the repository root, use Python 3.12 and Node 22 or later. `build.py` uses the standard library and reads the checked-in fixtures and verification report. The demo requires a browser with native dialogs, Web Audio and gzip `DecompressionStream` support.

```sh
npm ci --ignore-scripts
python build.py
npm test
node deck-stats.cjs
npx playwright-core install chromium
npm run test:browser
```

Alternatively, set `EDGE` to an absolute Chrome or Edge executable path instead of installing Chromium. Tests exercise the actual HTML, not a second copy of the player.

| File | Use |
| --- | --- |
| `index.html` | Self-contained recorded demo. Open directly or serve from GitHub Pages. No wallet code. |
| `dist/engine/index.html` | Static Engine client. No local rounds, wallet simulation or offline fallback. Without a launch it reports an invalid link. |
| `docs/math-0.6.0.json` | Full weighted table, independent model, recording subset, SDK checks and file hashes. |
| `operator/` | [Operator images and reproduction notes](MEDIA.md). |

Tap the play amount to open the level grid, or use the adjacent arrows to move one level at a time. Neither action starts a round. Escape cancels the picker. Where enabled, the Space shortcut starts a round only on Spin or the page background. Focused controls keep their own keyboard actions. The previous result and receipt retain the original cost. Amount controls are locked during playback and absent from read-only replay. The return, maximum and demo notice are on page five of Game rules, not on the entrance screen.

The default demo samples with replacement from 4,096 recordings using its own calibrated weights. Both the RTP and maximum in the help panel describe the loaded build. The public subset reaches **117.8×**, not the full table's **1,164.2×**. Its vault records contain only 6× and 15× gifts. Reloading resets the virtual balance. Add `?hunt=2` (zero), `?hunt=8` (0.9×), `?hunt=66` (line and fire), `?hunt=46` (free spins), `?hunt=930` (vault) or `?hunt=2774` (demo peak) to force the first recording only. This is not server replay.

## Public math reproduction

No private template, credentials, Node process or Studio connection is needed. These commands use a fresh SDK directory outside the repository and a new output directory. The generator verifies the exact commit and refuses tracked changes under `src` or `utils` in that checkout.

```sh
python3.12 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements-math.txt
export MATH_SDK_DIR="$PWD/../jadefang-math-sdk"
git init "$MATH_SDK_DIR"
git -C "$MATH_SDK_DIR" fetch --depth=1 https://github.com/engineio/math-sdk.git 141b4e89065ac4400769709a919259a923430c4d
git -C "$MATH_SDK_DIR" checkout --detach FETCH_HEAD
python -m unittest discover -s games/giltmaw/tests
python games/giltmaw/math/stage_fixtures.py --check
python games/giltmaw/math/stage_fixtures.py --package ../jadefang-books --workers 4
python games/giltmaw/math/verify.py ../jadefang-books > ../verification.json
python -c "import json; a=json.load(open('../verification.json')); b=json.load(open('docs/math-0.6.0.json')); assert a['artifact']['hashes']==b['artifact']['hashes']; print(a['sdk'])"
```

On Windows use `py -3.12` and activate `.venv/Scripts/activate` in Git Bash. Do not run the SDK checks with `-O`. `stage_fixtures.py` without options regenerates the demo and rule metadata. Run `audit.py <directory>` for the independent, streaming board, event, payout and weight check alone. `verify.py` includes this check, the natural expectation, prefix hash, and official SDK format, risk and submission checks. The raw table is not the distribution served by Engine. See the [design specification](../games/giltmaw/design/DESIGN_SPEC.md) for the distinction.

## Acceptance

- `test.cjs` reconciles each award and the end of all 4,096 demo recordings. `test-demo.cjs` checks both edges of every weighted interval and a single debit/credit cycle.
- `test-rgs.cjs` checks the [wallet and replay adapter](RGS.md). `test-engine.cjs` intercepts every network request, including an interrupted free-spin feature, resume, two viewings of one replay and a full-table maximum outside the demo.
- `test-browser.cjs` measures 17 emulated viewports, plus a 400 × 225 social round with fallback fonts. It checks label overflow and keeps the digits of each amount on one line. `test-motion.cjs` rotates the viewport during a hunt, checks the sound graph and mute persistence, and switches to reduced motion in flight. No test initiates a transaction on a remote wallet.
- `css-layout`: the compact dock uses its own grid proportions so wider labels fit without moving the reels.
- `dialog` and `responsive-design` guide choices: native modal focus and Escape handling, buttons kept reachable in compact layouts, and multi-page information rather than scrolling the game frame.
- `.github/workflows/verify.yml` rebuilds the clients and full package without publishing. The public demo is still served from `main` at the repository root.

Not established by this suite: Studio behavior, real-device audio or touch, player comprehension, asset clearance or legal approval. The archived art and legacy boards are excluded from both builds.
