# Grimmaw

A five-reel, four-row arcade hunt in a medieval keep. Break three scales before you run out of provisions. There are no wagers, purchases or cash value.

Open `index.html` in a browser, even offline. Press the round spin dial to play. The book button opens rules and current resources; the motion button pauses animation. All art and scripts are embedded in the standalone build.

- **Swords** — three or more from the left on a row crack a scale and grant a free spin. Play it with the same dial; it costs no provision and doubles line marks.
- **Emeralds** — three on the same board trigger breath, worth eight marks plus four per visible crown.
- **Rows** — three, four or five matching relics from the left score 6, 12 or 24 marks. An unmatched sword never hits the dragon. Only settled outcomes trigger combat effects.

`python build.py` rebuilds the offline game. `node test.cjs` checks scoring, resource accounting and complete hunts. `node deck-stats.cjs` reports the composition of both decks. Design details are in `games/giltmaw/design/DESIGN_SPEC.md`.
