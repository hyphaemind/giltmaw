# Jadefang operator art

## Tile set

Engine Studio requires a 3:4 lobby tile saved as the game cover and a wide 16:9 cover in the game's media library. Its editor outputs 408 × 546 and 640 × 360 respectively, and accepts PNG, JPEG, WebP or AVIF source images up to 10 MB each.[1][2]

| Asset | Pixels | Format | Use |
| --- | --- | --- | --- |
| [`jadefang-portrait.png`](../operator/jadefang-portrait.png) | 408 × 546 | PNG | Lobby tile reference at the editor's exact output size |
| [`jadefang-landscape.png`](../operator/jadefang-landscape.png) | 640 × 360 | PNG | Wide cover reference at the editor's exact output size |
| [`jadefang-square.png`](../operator/jadefang-square.png) | 640 × 640 | PNG | Square Network/operator tile; this resolution is a pack choice, not a Studio export spec |

Engine Network asks for square, portrait and landscape options, plus separable game logos and artwork.[3]

## Separate layers and brand exports

| Asset | Pixels | Format | Source and use |
| --- | --- | --- | --- |
| [`dungeon.webp`](../operator/dungeon.webp) | 1376 × 768 | WebP | Brightened dungeon plate from `art/hall.webp`; background layer |
| [`dragon.png`](../operator/dragon.png) | 729 × 908 | Transparent PNG | Rasterized and trimmed `art/jadefang.svg`; foreground layer |
| [`wordmark.svg`](../operator/wordmark.svg) | 900 × 155 viewBox | SVG | Unchanged `art/wordmark.svg`; scalable game logo |
| [`wordmark.png`](../operator/wordmark.png) | 1800 × 310 | Transparent PNG | 2× raster export of the same game logo |
| [`jade-scale.png`](../operator/jade-scale.png) | 256 × 256 | Transparent PNG | Sword symbol from `art/S.webp` |

The three stills are separately composed from the existing dungeon, dragon and wordmark. Their only text is the game title. No game UI, screenshots, payout claims, external artwork or newly generated assets were used.

## Studio handoff

- In **Media → Create tile**, use `dungeon.webp` as the background and `dragon.png` as the PNG foreground. In 3:4 place the dragon above the title band; in 16:9 put it on the left facing the title. Use a jade-toned gradient and **Jadefang** in the editor's title field. The flattened PNGs are visual references, not substitutes for saving both editor layouts.[1][2]
- For the Network library, tag the wordmark exports `brand` and the separate illustration layers `asset`. The game wordmark is not the separate team logo set in team Settings.[1][3]
- Local verification covers decoded dimensions, encodings, transparency, file size and thumbnail review. Nothing was uploaded, saved in Studio or submitted; reviewer acceptance is not verified.

## Rebuild and verify

Run from the repository root. Use Node.js with `playwright-core` available under `<tool-dir>/node_modules`, a Chromium-family browser, and Python with Pillow and NumPy. The rasterizer draws only local SVGs and does not load the game.

```sh
node operator/rasterize.cjs "<tool-dir>" "<Chromium executable>" "<scratch>/operator-raster"
python operator/render.py "<scratch>/operator-raster"
python operator/render.py --verify
```

## Sources

[1] https://studio.engine.io/docs/approval-guidelines/game-tile-requirements (Engine Docs: Game tiles)
[2] https://studio.engine.io/docs/approval-guidelines/submission-checklist (Engine Docs: Submission checklist)
[3] https://studio.engine.io/announcements/media-assets-will-soon-be-required-for-all-network-games (Engine Network: Media assets)
