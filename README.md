# Giltmaw: The Emerald Dragon

A twelve-spin arcade raid beneath a stained-glass dragon. Line up relics, collect emeralds and wake Giltmaw when crowns fill the vault.

**Play:** Download `index.html` and open it in a browser. All art, styles and logic are embedded. No installation, network, audio, account or purchases.

- Each of three rows scores 6, 12 or 24 treasure for 3, 4 or 5 matching symbols starting at the left edge.
- Every third emerald triggers Dragonfire, worth 8 plus 4 per visible crown. Unused charge carries forward within the raid.
- After twelve spins the vault closes. A new raid shuffles the same twelve boards and their rows. Treasure is an arcade score, not a wager.

**Preview Dragonfire** under the portrait plays the cast without advancing the raid. **Pause motion** stops the character and effects; system reduced-motion settings are respected.

## Development

`node test.cjs` checks scoring and complete raids. `python build.py` assembles the standalone HTML from `src/`, `art/` and `engine.js`. No runtime dependencies. Original vector art; no assets taken from the reference games.
