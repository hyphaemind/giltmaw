# Jadefang

A recorded arcade hunt inside a torchlit dungeon. Five reels, four rows, eight regular spins and three armor scales. The public repository is `hyphaemind/jadefang`; `giltmaw` remains the SDK identifier.

## Session gold

One page session starts with 1,000 virtual gold. Each standard reveal costs one gold, each free reveal costs zero. Every mark recorded by the Python engine credits one gold. Show the debit on launch and the gross win after the reels lock. A new hunt retains the balance and resets the win. No purchases, cash conversion, external wallet or SDK monetary payout.

## Event contract

Python records one showcase and 64 seeded runs. The player advances one recorded reveal at a time. Standard rounds draw without replacement from twelve boards. At least three identical relics from the left edge of a row earn 6/12/24 marks for 3/4/5 symbols. A qualifying sword row also cracks one armor scale and grants one manually played free spin. The four free boards do not have sword lines; their row awards double and they consume no provision. Resolve any earned free spin before ending the hunt, including after the final scale or provision. Three emeralds anywhere on the same settled board make Jadefang cast fire; each visible crown is worth four additional marks on top of eight. No accumulated heat, fake near misses or manual feature preview. A key line opens one chest (+12 per board). An orb line doubles all line marks once, stacking with the free multiplier. A torch line lights each crown-bearing column once (+4 each). These powers do not damage armor or multiply flat awards. The hunt ends when the dragon has no armor or provisions run out, after all free spins resolve. After the third hit, only earned free spins count as remaining.

## Presentation

| Phase | Trigger | Visible response |
| --- | --- | --- |
| Idle | Enter or finish a round | Wordmark, living dragon, four-row reel window and gold spin button; no overhead toolbar or portrait labels |
| Spin | Explicit press | Each strip lifts, travels, then locks. No cue depends on future results. |
| Sword | Confirmed left-edge sword run | Lines point from the matching blades to the creature, cheek slash and recoil at contact; the button offers the awarded free spin |
| Fire | Three emeralds on the board | Breath travels from the moving muzzle to the board, with crown bonus on the same result |
| Other match | Left-edge non-sword run | Winning row is highlighted; no damage animation |
| Miss | No line and no emerald trigger | No attack, recoil, or free-spin award |
| Close | Armor or supply reaches zero, no free spin remains | Jadefang bows after defeat or lifts its head in defense; show final marks, then allow manual restart |

The opening screen teaches combat, relics and dragonfire. The board and spin control are hidden until entry. The book reopens that same screen. The left-hand dragon and reel frame share a stage; portrait phones place the dragon above the reels. The dock shows gold, spin cost, gross win and remaining spins. No in-game pause switch. System reduced motion suppresses travel without changing settlement. The game is silent.

## The Ember Vault

Three gilded plates are part of the dragon. At the sword contact (540 ms), one falls and the exposed cracks remain lit until the next hunt. Damage states: three intact, two fractured, one molten, zero unbound. The third strike opens the Ember Vault by sweeping a wing across the stage. Inside, the last free spin grants 12 additional marks from the vault regardless of its symbols. The ending and return to the keep must preserve final marks, armor and the manual restart. Reduced motion and skipping snap to the same final phase.

| Cue | Duration | Exit |
|---|---|---|
| Key, orb, torch | 1.1–1.6 s | Chest opens, arcane ring multiplies lines, or marked columns ignite. No flat awards multiplied. |
| Wing | 2.4 s | Reveal volcanic chamber with one manual free spin; motion can be skipped. |
| Finale | 1.45 s | Recorded total and victory or retreat. |

`math/audit.py` independently checks all recorded boards and a separate sample of 10,000 hunts (seeds 0–9999). The sample had 95,742 spins, 85,211 scoring turns, 25,285 strikes, 23,256 breaths, 11,194 chests, 18,163 orb triggers, 5,676 ignitions and 5,976 vaults. Mean hunt score 185.854, population standard deviation 37.319. Highest observed score 286 (six hunts); not a theoretical cap. The downloadable build contains 65 recordings, not all simulations.

No captions on the portrait, automatic turns, or cosmetic attack rolls. All visual cues follow Python book events. The recorded sample is separate from the independent seeded simulation.