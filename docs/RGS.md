# Connected playback | 0.6.0

`dist/engine/index.html` is a candidate for sandbox evaluation. `index.html` deliberately cannot open sessions. No private credentials, server implementation, account automation or real-money publication is included.

## Round lifecycle

1. Read the HTTPS host from `rgs_url` and the opaque session from `sessionID`. Accept only the configured Engine host families (`rgs…engine.io` and `rgs…stake-engine.com`), not arbitrary destinations. New families need review. Omit cookies, redirects, referrers, logs and persistent session storage. The timeout is ten seconds.
2. `POST /wallet/authenticate` before showing controls. Use the returned balance, token, available levels, default, limits and applicable jurisdiction flags. Reject inconsistent steps, unsupported modes and levels over the base-mode limit before enabling play. `social=true`, a social token or social jurisdiction selects the social presentation. The only translation shipped is English; unsupported languages fall back to English. XGC and XSC display as GC and SC, without a dollar sign.
3. One explicit action starts one `POST /wallet/play` for `base`. Never choose an outcome in this build. A response with zero return is already closed. For active rounds, show the server's updated balance and consume `round.state` as an indexed array of Jadefang events. The client checks the board and accounting contract, not line odds. No renderer generates a payable event.
4. `POST /bet/event` records the number of completed reveals as a decimal string after each presented spin on an active round. After a disconnect, authenticate again. **Resume** uses the original amount and restores the previous reveal, accumulated return, armor, vault and remaining spins. A lost checkpoint can replay visuals, not request another play. A final checkpoint without settlement resumes directly at closure.
5. Send `POST /wallet/end-round` only for an active win and only after the whole presentation. The response balance replaces the display. Do not retry a financial mutation when its acknowledgement is unknown. Stop and reauthenticate on reload. Explicit insufficient-balance errors allow a lower amount. Invalid sessions, maintenance, malformed results and timeouts cannot fall through to demo mode.

One unit is 1,000,000 integer wallet micro-units. Books store integer hundredths of the base multiple; the wallet and replay `payoutMultiplier` are whole ratios. The base mode costs 1×. The amount displayed at a checkpoint is `floor(amount × marks / 100)` in micro-units using integer arithmetic. Partial amounts are differences of these running totals. A supplied wallet payout must agree; the frontend never derives the wallet balance from this expression. Validate rounding and actual launch hosts against Studio before review.

## Replay

`replay=true` requires `game` (UUID), `version`, `mode`, `event` and `rgs_url`. The client loads `GET /bet/replay/{game}/{version}/{mode}/{event}` automatically. **Play** starts the loaded round. **Play again** reuses that result. No authentication, session, balance, amount selector, checkpoint, end-round or live-play transition. Missing recording and invalid links show an error. `amount` and `currency` are optional. Verify the following simulation IDs against the uploaded version before sending review links:

| ID | Case |
| ---: | --- |
| 2 | No award |
| 8 | Positive return below the play amount |
| 66 | Multiple actions, one spin |
| 46 | Hunt without vault |
| 930 | Vault and three broken scales |
| 257260 | Maximum of the full table, 1,164.2× |

## Reference contracts

[Wallet](https://studio.engine.io/docs/rgs/wallet) · [RGS communication](https://studio.engine.io/docs/approval-guidelines/rgs-communication) · [Replay](https://studio.engine.io/docs/approval-guidelines/game-replay-requirements) · [Display](https://studio.engine.io/docs/approval-guidelines/front-end-communication) · [Social terms](https://studio.engine.io/docs/approval-guidelines/jurisdiction-requirements) · [Notice](https://studio.engine.io/docs/approval-guidelines/general-disclaimer).
