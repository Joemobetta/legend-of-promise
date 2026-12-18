# Legend of Promise — Hour 5 PvP audit (DRAFT)

Date: 2026-12-18. Scope: Hour 5 of the plan in `docs/audits/2026-12-18-hour1-playthrough-audit.md` §6 — two heroes, bracket test, pause test, disconnect test, rewards rematch. Pass 13 (DRAFT), updated after the pass-13 review. Builds on the Hour 1–4 reports.

## 1. Result in one paragraph

I tested duels end to end: four duels per run over WebSocket on live and on fresh local floors (live 40/40, local farm run 40/40, level-gap runs 38/38 and 41/41, three fresh farm trials 39/39 each), a full duel in two real browser pages through the clicks a player uses, and a 50-second pause probe. **One serious bug came out of the disconnect test and is fixed live (F41): closed sockets never left the online list.** A closed tab stayed "online" forever, so `/status` counted ghosts, a challenge to an offline hero **started a duel against nobody**, the AI takeover for a missing player never ran, and the resume-on-disconnect timer fix never fired. Cause: `webSocketClose` removed the hero and then `broadcastState` → `syncOnlineFromSockets` put the still-closing socket straight back, because the normal close path did not set the `closing` flag (the admin kick path did). Fix: `webSocketClose` marks the socket closing first; the follow-up makes the socket list the single owner of online presence (details §3). After deploy: offline challenge → `target_offline`; pause + disconnect → the other player's timer resumes in 1–14 ms; an offline hero is played by the AI; reconnect mid-duel gets `battle_start` with the same battle; reconnect after an offline finish shows the settled state; rematch works; a replaced second tab never keeps the hero online. **Reward transfers are proven by the local farm runs** (the live heroes have nothing to duel for, so live reward checks are 0-vs-0): stolen XP crossing the level threshold levels the winner up and restores HP/PP (one level in one run, three levels in another), 10 stacks and 1,245 XP moved in a single duel. **Two fairness rules from F20 are measured and need Smokey's ruling:** no level bracket (a fresh Lv 5 hero beat a Lv 1 hero 4–0) and a shared, uncapped pause (one player freezes the timer both see; held time is added back; after the 45 s auto-resume an immediate re-pause is accepted). Also added two client error strings (F44) and a smoke check for the disconnect fix (113 checks).

## 2. What I ran

| Run | Where | Heroes | Result |
| --- | --- | --- | --- |
| Live matrix (final code) | `https://legend-of-promise.pages.dev` (worker `23f1ff50`) | new `PvpHeroA3500`, `PvpHeroB3500` (Lv 1, depth 1 room 0) | **40/40 pass**, zero-stake rewards (`out/hour5-pvp-live2.json`); first live run on worker `a3d20f31`: 37/37 (`out/hour5-pvp-live.json`) |
| Local farm run, 2 kills each | fresh `wrangler dev --local`, port 8757 | `LocalFarmA8902`, `LocalFarmB8902` | **40/40 pass** (`out/hour5-pvp-farm2.json`) |
| Local farm trials, 1 kill each | fresh local workers ×3 | `FarmOne` pairs | **39/39 pass** each (`out/hour5-pvp-farm1-try{1,2,3}.json`) |
| Level-gap run 1 | fresh local worker, port 8788 | `H5Vet` Lv 5 (bot dungeon run to depth 8: 65 kills in 27 fights, gold 2,031, 92 loot items, exp 1,245, `out/hour5-vet-run.json`) vs `H5New` Lv 1 (walked D1→D8 through cleared floors: 0 fights, 0 XP, 0 gold, 0 loot) | **38/38 pass** (`out/hour5-pvp-bracket.json`) |
| Level-gap rerun on the same state | same local state after the follow-up deploy | `H5Vet` vs `H5New` | `out/hour5-pvp-bracket2.json`: 41 pass, **1 fail in a new test formula** (it expected one level-up; the game gave three, correctly). Formula fixed → `out/hour5-pvp-bracket3.json`: **41/41 pass** (H5Vet Lv 5 vs H5New Lv 4) |
| Earlier local matrix (1 kill each, before follow-up) | fresh local worker, port 8789 | `LocalPvpA9798`, `LocalPvpB9798` | **36/36 pass** (`out/hour5-pvp-local.json`) |
| Browser duel | live, two separate pages 480×900, real lobby | `UiA6298`, `UiB6298` | full duel by clicks, screenshots `out/hour5-ui-01…07` |
| Pause probe | local worker (before follow-up; pause code unchanged) | `LocalPvpA/B9798` | `out/hour5-pvp-pause-long.json` |

Helper: `workers/depths-room/pvp-check.mjs` (committed, extended after the review). `--farm[=N]` makes each hero beat N monsters on fresh local floors first (N=2: 44 XP each, and the duel-1 winner crosses level 2). Also `advance.mjs` exports `Bot` (entry-point guard via `import.meta.url`).

## 3. F41 (P1, fixed and live): closed sockets never left the online list

**Evidence before the fix**

- Live: connected `BuffyHour4` (read-only probe): `/status` online 0 → 1. Closed the socket. `/status` online stayed **1** after 0.5 s, 1.5 s, 3.5 s and 7.5 s.
- Local (fresh worker): A and B connected → `/status` online 2 → closed B → online stayed 2 after 100 ms … 2 s+. A challenge to the closed hero produced `battle_start` (a duel was created against an absent hero). In the first scripted run this ghost duel became "duel 1"; "challenge an offline hero → target_offline" failed.
- Consequence chain: AI takeover only plays a hero whose owner is not online, and "resume the timer / announce leaving" only runs when the socket really closes. With the hero still listed online, none of that ran: no AI takeover, no auto-resume by disconnect, ghost in room lists, `/status` online count wrong.

**Cause.** `webSocketClose` deleted the hero from `this.online`, then called `broadcastState(true)` → `syncOnlineFromSockets()`; the closing socket was still in `ctx.getWebSockets()` and its attachment had no `closing` flag → the hero was added back as online. Every status call, tick or broadcast saw the same socket again. The admin kill-switch and kick already wrote `{ ...att, closing: true }` before closing; the normal close path did not.

**Fix (pass 13).** `workers/depths-room/index.js`:
- `webSocketClose` marks the attachment `{ ...att, closing: true }` first, then closes, then deletes from `this.online`.
- `syncOnlineFromSockets` is now the single owner of online presence: it builds `live` from sockets whose attachment is not `closing`, and deletes any `this.online` entry that has no live socket (before, it kept entries with a truthy `rt.ws`).
- The connect handler marks a replaced socket (`4001 replaced`) closing before closing it, so a runtime that does not deliver that socket's close event still never counts it online and ignores its messages.
- `webSocketClose`'s "another socket for this hero still open" check ignores closing sockets.

**Verified after deploy**

- Challenge an offline hero → `target_offline` (was accepted before).
- Pause by A, then A closes → B receives `battle_timer paused=false` after 7 ms (first live run), 14 ms (live rerun), 2 ms / 1–3 ms local; held time added back.
- With A offline, B's round resolves at once and the AI plays A (e.g. live rerun 3 updates, 202 ms; level-gap run 2 updates, 101 ms; local farm run 3 updates, 152 ms).
- Reconnect mid-duel: A gets `battle_start` (kind `pvp`, round 1) for the same battle and the duel finishes normally; the first click in that round returns `already_submitted` because the AI action is already locked (see F44).
- Reconnect after an offline finish: welcome state equals the API (gold/exp/level/loot), no stale `battle_start`, then a rematch starts and completes.
- Two tabs for one hero (`out/hour5-pvp-*.json` → `twoTab`): base online 0 → first tab 1 → second tab opens, stale tab sends a `ping`, second tab closes → online back to **0**. On local workerd the replaced socket stayed OPEN on the client (`readyState` 2 = OPEN), which is exactly the stale-tab path that used to revive the hero; it no longer counts and its message is ignored. Same 0 → 1 → 0 on live.
- `/status` after every run: online 0, activeBattles 0. Smoke: new check `closed socket leaves the online list at once` → **SMOKE_PASS 113 checks**.

## 4. Duel results and reward rules as they behave now

**Challenge rules (live + local):** same depth, same room, online, within 260 px, no battle, 1.5 s cooldown after a duel. Errors seen: `invalid_target` (self), `target_offline`, `too_far` (rematch attempted while the loser had respawned at the entry and the winner was 289 px away), `target_not_in_room`, `cooldown` (immediate rematch; refused live and in the bracket runs, accepted after 1.8 s), `already_submitted` (reconnect round). No level check.

**Rewards rule (JaySmokey's rule, confirmed):** winner takes **all loser loot + accumulated XP pool**; loser keeps **level, stats and gold**, respawns at floor entry (room 0, 384,340) with full HP; winner keeps the HP/PP they ended the duel with.

**Live run (`PvpHeroA3500/B3500`, `out/hour5-pvp-live2.json`, zero-stake).** Both Lv 1, 145/145 HP, 0 loot, 0 exp, 0 gold. Duel 1: A won in 6 rounds (304 ms), ended at 19/145 HP; transfers `loot []`, `exp 0`. Shared pause: held 2,648 ms added back. Pause + A disconnect: B's timer resumed after 14 ms. Reconnect mid-duel: `battle_start` round 1, `already_submitted` recorded on the reconnect click. Duel 3: A offline, A's AI won (202 ms, 3 updates); B lost, kept 0 gold/0 loot. Duel 4: B won. Final API: both 2W/2L, gold 0, exp 0, loot 0, level 1. Protocol, pause and disconnect coverage is real here; the reward checks are 0-vs-0 and prove nothing about transfers.

**Local farm run (`--farm 2`, `out/hour5-pvp-farm2.json`) — the reward evidence.**

| Step | A (`LocalFarmA8902`) | B (`LocalFarmB8902`) |
| --- | --- | --- |
| Farm | 2 Cave Bats (rooms 1–2): 44 XP, 14 gold, loot `iron-shard`, `depth-crystal`; Lv 1, 123/145 HP | Dry Husk + Gloom Slime (rooms 3–4): 50 XP, 16 gold, loot `sun-coin`, `spark-trinket`, `healing-herb`; Lv 1, 140/145 HP |
| Duel 1 | Lost in 5 rounds (256 ms, B won) | **Won**; took 2 loot stacks + 44 XP → XP pool 50+44=94 ≥ 60 → **Lv 2**, exp 34, max HP 145→159, max PP 60→67, **HP 159/159 and PP 67/67 restored**; 5 stacks |
| Duel 2 | Lost; respawned full at entry | Won; HP 62/159 after; A had 0 loot / 0 XP, so transfers 0 |
| Duel 3 (A offline) | **A's AI won** (152 ms, 3 updates; log: A attacks B for 24); A took B's 5 stacks + 34 XP; reconnect after the finish: welcome = API, no stale battle | Lost; kept gold 16; 0 loot, 0 XP |
| Duel 4 (rematch) | Lost | Won; took back 5 stacks + 34 XP; HP 113/159 after |
| Final API | gold 14, exp 0, Lv 1, loot 0, 1W/3L | gold 16, exp 34, Lv 2, loot 5, 3W/1L |

- **Gold never moved** in any duel; loser level/stats unchanged; loser full heal at entry; `pvpWins`/`pvpLosses` persisted; `battle_end` carries `winnerId`, `loserId`, `transfers {loot, exp}`.
- The three `--farm 1` trials (`farm1-try1..3`, 39/39 each): A killed room-1 Cave Bat (iron-shard + sometimes gear/egg, 22 XP, 7 gold), B killed room-2 Cave Bat (depth-crystal, 22 XP, 7 gold). Duel 1 winner gained 1–2 more stacks and 22 XP (no level-up: 44 < 60). Final counts 2–2 each; gold 7 each. In these runs the immediate rematch check got `too_far` instead of `cooldown` (the loser respawns 289 px away from the winner); cooldown itself was confirmed live and in the bracket runs.
- **Multi-level-up through a steal:** in the level-gap rerun (`bracket2`), `H5New` (Lv 1, 0 XP) beat `H5Vet` and took **10 stacks and 1,245 XP** → Lv 1 → **Lv 4** (405 XP left), max HP 145→187 (+14 × 3), max PP 60→81 (+7 × 3), HP and PP restored to full. The first version of my check assumed one level-up and failed; the exact expected values match the multi-level formula (60·lv² per level), and the rerun with the fixed check passes 41/41.
- **Not exercised: stack merge through a duel.** None of the runs had a shared item id between the two bags. Floor-1 drops are seeded per monster: in all three fresh `--farm` trials (and the earlier farm run) room 1 always dropped `iron-shard` and room 2 always `depth-crystal`, so two fresh heroes never hold the same id. Stack merging goes through `addLoot`, the same helper used for PvE drops.

## 5. F42 (P1, needs Smokey's ruling — F20): no level bracket

**Level-gap run 1 (fresh state, `out/hour5-pvp-bracket.json`)**

| Hero | Level | HP | ATK | DEF | SPD | Loot | Gold | EXP pool |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H5Vet | 5 | 201 | 46 | 32 | 22 | 92 items (10 stacks incl. 10 eggs, gear) | 2,031 | 1,245 |
| H5New | 1 | 145 | 34 | 24 | 18 | 0 | 0 | 0 |

- The challenge was accepted across a **4-level gap**; `handleChallenge` checks only room, range, online and cooldown.
- Duel 1: H5Vet won in **4 rounds** (201 ms). Hit log: H5Vet 37, 36 …; H5New 24, 23 …; Vet finished at 68/201 HP. Duel 2: started at 68 HP and still won. Duel 3: Vet offline (AI) cast Rally (+48 HP) and won. Duel 4: Vet won. **H5Vet 4 – H5New 0.**
- **Rerun later on the same state (`bracket2`, then `bracket3`)**: H5Vet began at **6/201 HP**, carried over from the previous run's last duel. H5New (fresh 145 HP) won duel 1 in **1 round (50 ms)** and took the whole bag (10 stacks) and 1,245 XP → Lv 4. H5Vet then won duel 2, won the offline duel 3 (712 ms, 14 updates), H5New won duel 4 → 2–2. `bracket3` (H5Vet Lv 5 201/201 vs H5New Lv 4 116/187): Vet won duel 1 in 4 rounds and took back 10 stacks + 405 XP; final 41/41 checks pass.
- Stakes: the loser loses the whole loot bag and the whole XP pool. A Lv 1 hero has nothing to lose until they earn something; once they do, any higher-level hero in range can take all of it with no consent step. In `bracket2` the outcome flipped purely because the Lv 5 winner entered at 6 HP; a winner keeps the HP/PP left after the duel and only 1.5 s of cooldown protect them.

Options for Smokey: ±2 (or ±3) level bracket, or open duels only by opt-in; a "no duels below Lv 3" grace for new heroes; block challenges to a hero below ~50% HP or add a longer post-duel cooldown.

## 6. F43 (P1, needs Smokey's ruling — F20): shared, uncapped pause

**What the code does:** both heroes share ONE 45 s round timer. Any participant can send `battle_timer paused=true` (ignored if already paused); **either** participant can resume; `resumeBattleTimer` adds the full held time back to `expiresAt`; a pause over 45 s is auto-resumed by the tick and both get `battle_timer paused=false`; either player may pause again at once. The client sends `battle_timer paused=true` whenever its player opens a submenu (`SKILL`, `TAME`, `ITEM`, `FORMATION`, target pick) and `paused=false` when the action is sent.

**Evidence**

- Scripted duels (live, local, bracket): A pauses → both receive `paused=true` with the same `expiresAt`; after ~2.6 s B resumes → both receive `paused=false`, `expiresAt` moved by +2,648 ms (live2), +2,641 ms (farm2), +2,631 ms (farm1 try1, bracket3), +2,631 / +2,632 / +2,633 ms (earlier runs). The pause is shared and the other player can release it.
- Browser (two pages, live): A opened `SKILL` → **both** pages showed `PAUSED` in the duel header; A clicked `Back` → both showed `0:43`. B's screen had no resume control; sending any action resumes.
- Pause probe (`out/hour5-pvp-pause-long.json`): A paused at round start (remaining 44,598 ms). B attacked and waited. The server auto-resumed after **44,973 ms** and added **45,004 ms**: the timer still had ~45 s left and round 1 was still open. An immediate second pause by A was **accepted**. B then resumed and both finished the duel.
- Result: a player who keeps a submenu open (or scripts pauses) can hold a round for ~45 s, get the timer back, and re-pause — repeatedly, every round. A completely idle opponent costs 45 s per round (the timeout sends a pass: "Time up — unanswered units wait.").

Options: in PvP do not pause the shared timer for menus (use a per-player deadline instead), or cap pauses (count + total ms per battle), drop the "add held time back" rule in PvP, and give the other player an explicit Resume button.

## 7. F44 (P2, fixed): missing client error strings

`src/play/depths-client.js` had no message for `already_submitted` or `battle_not_collecting`; the client showed `Something went wrong (already_submitted).` Added: "That action is already locked in for this round." and "That round already resolved." (bundle `index-R60DwRHj.js` contains the text).

**Corrected from the first draft:** the scripted reconnect flow DOES hit the error. After the reconnect in duel 2, A's first-round click returned `already_submitted` in live2, farm2, all three farm1 trials and bracket2/3 (`reconnectAlive.errorsAfterReconnect = [{ type: 'error', error: 'already_submitted' }]`); the earlier run's empty final `errors` array proved nothing because `A.errors` is cleared before duel 3. The server's tick gives the offline hero an AI action before the player returns; that action stays locked for the round (in one earlier bracket run the AI's Rally stayed locked), so the first click in the reconnect round is refused with `already_submitted`, and from the next round the player chooses normally (the duels all finished). The new text is in the shipped bundle, but I did not see it rendered in a browser page (**not verified in the UI**).

## 8. Browser UI duel (live, two pages, 480×900)

Registered `UiA6298` and `UiB6298` through the real lobby, both at Depth 1 · Spawn Seal. This run happened before the follow-up deploy; the UI bundle is unchanged (`index-R60DwRHj.js`).

- Room view: HUD shows Lv 1, HP 145/145, PP 60/60, EXP 0/60, Gold 0, Loot 0, "Ladder open in room 5 (Ladder Star Pit) — descend to Depth 2." (rooms are indexed 0–4; the label says "room 5"). When both heroes stood in the room, A's button became **"Challenge UiB6298"** and enabled. Screenshot `out/hour5-ui-01-room-a.png`.
- Duel start: both pages switch to the battle panel: title **DUEL**, Round 1, timer 0:44, enemy card `UiB6298 145/145`, log "Round 1: UiA6298 challenges UiB6298!". Commands: ATTACK, SKILL, TAME 1, ITEM, DEFEND, END TURN, FORMATION, **RUN disabled** ("You cannot flee a duel."). HUD cards: hero (`145/145`, `60/60`) and **Ember TAME** (`48/48`, `18/18`) — every new hero brings the Ember Tame into the duel. Screenshots 02-duel-a, 03-duel-b.
- Shared pause in the UI: A clicked SKILL → A's submenu opened (Flame Slash 5 PP, Flare Wave 9 PP, Rally 6 PP, END TURN, Back) and the header on **B's** page changed to **PAUSED** (screenshot 04-duel-paused-b); after Back both showed 0:43.
- Played the duel by clicking ATTACK when it appeared (no page errors on either page). A lost: "**Defeat** — You kept your level, stats and gold. — Return to the depths" (05-result-a); B: "**Victory!** — Return to the depths" (06-result-b). Log: "UiB6298 wins the battle! UiB6298 takes 0 loot stack(s) and 0 XP from UiA6298. UiA6298 keeps level, stats and gold."
- "Return to the depths" closes the battle panel and brings back the D-pad and the Challenge button without a reload (07-after-duel-a).
- Not exercised in the browser: SKILL/ITEM/TAME actions, the winner screen when loot/XP actually moves, the reconnect banner, the new error text.

## 9. Other observations (no fix)

- **Winner carries damage forward; loser is fully healed.** Every duel in every run followed this (live A won at 19/145; farm2 B won at 62/159; bracket2 H5Vet lost from 6/201 HP). A low-HP winner can be challenged again as soon as the 1.5 s cooldown ends. Friendly to the loser, risky for the winner; combine with F42.
- **Rematch needs proximity.** The loser respawns at the floor entry. In the farm runs the rematch check returned `too_far` until the heroes walked back together (e.g. 138 px in the earlier run); live and bracket heroes stood at the same spot, so it worked at once.
- **Fresh heroes on live have nothing to duel for.** PvpHeroA/B3500 and UiA6298/B6298 arrived at Depth 1 with 0 loot, 0 XP, 0 gold (floors 1–7 cleared; F31). Duel messages honestly read "takes 0 loot stack(s) and 0 XP from …".
- **F31 seen again locally:** H5New walked Depth 1 → 8 through H5Vet's cleared floors with 0 fights, 0 XP, 0 gold, 0 loot.
- **Floor-1 drops are seeded per monster:** room 1 Cave Bat always gave `iron-shard`, room 2 Cave Bat `depth-crystal` across four runs; the extra gear/egg roll varied.
- **Room label:** the status line says "Ladder open in room 5 (Ladder Star Pit)" while rooms are indexed 0–4 (minor wording).
- **One earlier smoke flake:** a smoke start while a second local worker was booting failed the existing check `reached locked ladder approach (144px)`; a clean rerun on fresh state passed 113/113.

## 10. Golden Sun comparison — PvP

Golden Sun (GBA) has no player-vs-player duels; the nearest thing is Golden Sun: Dark Dawn's single-player Battle Arena (endurance against waves of monsters). So LoP's duel is new ground, and the comparison is about fairness and clarity:

| Point | Golden Sun | Legend of Promise today | Opportunity |
| --- | --- | --- | --- |
| PvP | None (single-player Battle Arena only) | Live duels: challenge in the same room, winner takes loser loot + XP pool, loser keeps level/stats/gold | Original feature; good clarity on the loss card |
| Matchmaking | — | Any level can challenge any level in range (F42) | Level bracket or opt-in; a "normalised" friendly duel mode would fit the GS style |
| Pace | Turn-based, no clock | Shared 45 s round timer that either player can pause for both (F43) | Per-player deadline or no menu pause in PvP; cap total pause |
| Stakes display | — | Result card states the rule; log states what moved | Hide "0 loot / 0 XP" line when nothing moved; show the winner's next risk (low HP) |

## 11. Fixes in pass 13 (DRAFT)

- `workers/depths-room/index.js`: `webSocketClose` marks the socket attachment `closing: true` before close/delete (F41); `syncOnlineFromSockets` deletes entries with no live non-closing socket; the connect handler marks a replaced socket closing before `close(4001)`; the `still` check ignores closing sockets.
- `src/play/depths-client.js`: added `already_submitted` and `battle_not_collecting` messages (F44).
- `workers/depths-room/pvp-check.mjs` (new): PvP audit helper — two-tab replacement, 4-duel matrix, `--farm[=N]`, shared-stack and level-up (single and multi-level) checks, recorded reconnect errors.
- `workers/depths-room/advance.mjs`: exports `Bot`; runs the CLI only when it is the entry point (`import.meta.url`).
- `workers/depths-room/smoke.mjs`: new check — closed socket leaves the online list at once, with a stable baseline read (112 → 113 checks).

## 12. Checks run and what was verified

- `npm test`: **37/37 pass**; `npm run typecheck` exit 0; `npm run build` exit 0 (bundle `index-R60DwRHj.js`).
- Local fresh-state smoke: **SMOKE_PASS 113 checks** (exit 0; see the flake note in §9).
- Deployed: worker **`23f1ff50-d634-49f9-924f-76c316862575`** (replaces `a3d20f31-33f9-4ef7-b08f-9517fffbef73`; follow-up online-ownership changes); Pages deployment `4e6638dd` (bundle `index-R60DwRHj.js`, unchanged this follow-up; verified on the live page, contains the F44 text).
- Runs after the final deploy: live `hour5-pvp-live2.json` 40/40; local `hour5-pvp-farm2.json` 40/40; `hour5-pvp-farm1-try1..3.json` 39/39 each; `hour5-pvp-bracket2.json` 41 pass / 1 test-formula fail, `hour5-pvp-bracket3.json` 41/41; pause probe `hour5-pvp-pause-long.json`; two-page browser duel with screenshots.
- Live `/status`: before the live run characters 31, after 33 (PvpHeroA3500, PvpHeroB3500), online 0, activeBattles 0; end of session characters 33, online 0, activeBattles 0.
- `check-reach.mjs` was not rerun after the online-ownership follow-up (no floor or layout code changed since it last passed: local fresh floors 1–50 and live stored floors 1–20, 0 issues).

## 13. What I could not verify

- Real browser auto-reconnect after a dropped network (the browser client's own reconnect timer was not forced in this session; the mid-duel reconnect path was verified at protocol level, and the client's `battle_start` handler was read).
- The new F44 error text on screen, and SKILL/ITEM/TAME/END TURN in a browser duel (only ATTACK, submenu pause, Back, Return to the depths were clicked).
- Stack merge through a PvP transfer (no shared item id in any bag pair; floor-1 drops are seeded per monster).
- PvP against dweller/agent-account heroes on live beyond the existing smoke checks; local worker restart in the middle of a duel; mobile/touch controls; sound.
- The 45 s stuck-pause recovery and the pause probe ran on the local worker (same code); live covered pause, resume by the other player, and disconnect auto-resume only.
- F42 (level bracket) and F43 (pause rules) are not implemented — they need Smokey's ruling.

## 14. Hour 6 plan (Input & layout hour) and carry-overs

- Hour 6: narrow/mobile viewport, keyboard-only run, click-to-move vs keys, map readability. (The two-page duel this hour ran at 480×900 and the battle panel fit; touch input, the D-pad and small heights are still to test.)
- Carry-overs: F31 per-hero floors (P0, needs Smokey), F42 duel bracket and F43 pause rules (need Smokey), F32 forge cap, F33 gear compare, F35 defeat rule, F36 PP refill, F37 Rift Chimera, F38/F39 small UI, F6/F7 item text and sheet max HP.
