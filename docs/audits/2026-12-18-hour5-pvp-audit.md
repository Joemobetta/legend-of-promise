# Legend of Promise — Hour 5 PvP audit (DRAFT)

Date: 2026-12-18. Scope: Hour 5 of the plan in `docs/audits/2026-12-18-hour1-playthrough-audit.md` §6 — two heroes, bracket test, pause test, disconnect test, rewards rematch. Pass 13 (DRAFT). Builds on the Hour 1–4 reports.

## 1. Result in one paragraph

I tested duels end to end: four duels per run over WebSocket on live and on fresh local floors (37/37 checks live, 36/36 local with farmed loot, 38/38 local level-gap run), a full duel in two real browser pages through the clicks a player uses, and a 50-second pause probe. **One serious bug came out of the disconnect test and is fixed live (F41): closed sockets never left the online list.** A closed tab stayed "online" forever, so `/status` counted ghosts, a challenge to an offline hero **started a duel against nobody**, the AI takeover for a missing player never ran, and the Hour 3 fix "resume the timer when the pausing player drops" never fired. Cause: `webSocketClose` removed the hero and then `broadcastState` → `syncOnlineFromSockets` put the still-closing socket straight back because the normal close path did not set the `closing` flag (the admin kick path did). One-line fix in `webSocketClose`. After deploy: offline challenge → `target_offline`; pause + disconnect → other player's timer resumes in ~7 ms; offline hero is played by the AI; reconnect mid-duel gets `battle_start` with the same battle; reconnect after an offline finish shows the settled state; rematch works. **Two fairness rules from F20 are now measured and need Smokey's ruling:** no level bracket (a Lv 5 hero duelled a Lv 1 hero four times and won all four) and a shared, uncapped pause (one player freezes the timer both players see; held time is added back; after the 45 s auto-resume an immediate re-pause is accepted). Also added two missing client error strings and a smoke check for the disconnect fix (now 113 checks).

## 2. What I ran

| Run | Where | Heroes | Result |
| --- | --- | --- | --- |
| Live matrix | `https://legend-of-promise.pages.dev` (worker `a3d20f31`) | new `PvpHeroA2496`, `PvpHeroB2496` (Lv 1, depth 1 room 0) | **37/37 pass** (`out/hour5-pvp-live.json`) |
| Local matrix + farm | fresh `wrangler dev --local`, port 8789 | `LocalPvpA9798`, `LocalPvpB9798` — each beat one Cave Bat first so loot and XP were real | **36/36 pass** (`out/hour5-pvp-local.json`) |
| Local level-gap run | fresh local worker, port 8788 | `H5Vet` Lv 5 (bot to depth 8: 60 kills, gold 2,031, 92 loot items, exp 1,245) vs `H5New` Lv 1 (walked D1→D8 through cleared floors: 0 fights, 0 XP, 0 gold, 0 loot) | **38/38 pass** (`out/hour5-pvp-bracket.json`) |
| Browser duel | live, two separate browser pages 480×900, real lobby registration | `UiA6298`, `UiB6298` | full duel by clicks, screenshots `out/hour5-ui-01…07` |
| Pause probe | local worker 8789 (50 s script) | `LocalPvpA9798` vs `LocalPvpB9798` | `out/hour5-pvp-pause-long.json` |

New helper committed: `workers/depths-room/pvp-check.mjs`. It connects two heroes in one room over WS and runs: challenge rule errors, duel 1 + rewards transfer, immediate rematch cooldown, shared pause + other-player resume, pause + disconnect auto-resume, reconnect into the live duel, offline AI takeover + offline finish, reconnect after the offline finish, rematch after reconnect, API persistence, and the level-gap case when levels differ. `--farm` makes each hero beat one room monster first on fresh local floors. `advance.mjs` now exports `Bot` (CLI still runs when invoked directly) so the farm step reuses the Hour 3 navigation.

## 3. F41 (P1, fixed and live): closed sockets never left the online list

**Evidence before the fix**

- Live: connected `BuffyHour4` (read-only probe): `/status` online 0 → 1. Closed the socket (client `readyState` 3 = closed). `/status` online stayed **1** after 0.5 s, 1.5 s, 3.5 s and 7.5 s.
- Local (fresh worker): A and B connected → `/status` online 2 → closed B → online stayed 2 after 100 ms … 2 s+. A challenge to the closed hero produced `battle_start` (a duel was created against an absent hero). In the first scripted run this ghost duel became "duel 1"; "challenge an offline hero → target_offline" failed.
- Consequence chain: `fillAiActions` only plays a hero whose owner is not online, and `webSocketClose` only resumes a timer / announces "leaves the depths" when the socket really closes. With the hero still listed online, none of that ran: no AI takeover, no auto-resume by disconnect, ghost in room lists, `/status` online count wrong.

**Cause.** `webSocketClose` deleted the hero from `this.online`, then called `broadcastState(true)` → `syncOnlineFromSockets()`; the closing socket was still in `ctx.getWebSockets()` and its attachment had no `closing` flag → the hero was added back as online. The next status call, tick or broadcast saw the same socket again. The admin kill-switch (`handleAgentKillSwitch`) and kick (`handleAgentKick`) already write `{ ...att, closing: true }` before closing; the normal close path did not.

**Fix (pass 13).** `workers/depths-room/index.js` `webSocketClose`: mark the attachment `{ ...att, closing: true }` first, then close, then delete from `this.online`. One place; `webSocketError` goes through the same function.

**Verified after deploy (live worker `a3d20f31-33f9-4ef7-b08f-9517fffbef73`, bundle `index-R60DwRHj.js`)**

- Challenge an offline hero → `target_offline` (was accepted before).
- Pause by A, then A closes → B receives `battle_timer paused=false` after **7 ms** (local 2–3 ms), held time 430 ms added back.
- With A offline, B's round resolves at once: the AI submits for A (live: 6 battle updates, 403 ms; log shows A attacking B).
- Reconnect mid-duel: A gets `battle_start` for the same battle id (kind `pvp`, round 1) and the duel finishes normally.
- Reconnect after an offline finish: welcome state equals the API (gold/exp/level/loot), no stale `battle_start`, then a rematch starts and completes.
- `/status` after all tests: online 0, activeBattles 0. Smoke: new check `closed socket leaves the online list at once (1 -> 0)` → **SMOKE_PASS 113 checks**.

## 4. Duel results and rules as they behave now

**Challenge rules (live + local):** same depth, same room, online, within 260 px, no battle, 1.5 s cooldown after a duel. Errors seen in the runs: `invalid_target` (self), `target_offline` (after fix), `too_far` (rematch attempted from 362 px while the loser had respawned at the entry; local farm run after a rematch attempt inside the respawn distance), `target_not_in_room` (first farm attempt, B was in room 1), `cooldown` (immediate rematch), `cooldown` wait 1.8 s then OK. No level check.

**Rewards rule (JaySmokey's rule, confirmed):** winner takes **all loser loot + accumulated XP pool**; loser keeps **level, stats and gold**, respawns at floor entry (room 0, 384,340) with full HP; winner keeps the HP/PP they ended the duel with.

| Duel | Live (`PvpHeroA/B`, empty loot) | Local farm (`LocalPvpA/B`, real loot) |
| --- | --- | --- |
| Start | both Lv 1, 145/145 HP, loot 0, exp 0, gold 0 | A: iron-shard ×1, exp 22, gold 7; B: depth-crystal ×1, bark-armor ×1, exp 22, gold 7 |
| Duel 1 | A won in 6 rounds (304 ms); transfers `loot []`, `exp 0`; B respawned full 145 at entry, exp 0, loot 0 | A won in 5 rounds; stole **2 stacks** (depth-crystal, bark-armor) and **22 XP**; B: loot 0, exp 0, gold 7 → 7 |
| Winner HP after duel 1 | A 20/145 | A 35/145 |
| Duel 2 (pause + disconnect + rejoin) | B won; B 122/145; transfers 0 | B won; stole **3 stacks** (iron-shard, depth-crystal, bark-armor) and **44 XP**; A 145/145 full |
| Duel 3 (A offline, AI plays A) | A's AI won; B lost and kept gold 0, loot 0, exp 0; reconnect welcome = API (hp 41) | A's AI cast Flare Wave and won; stole 3 stacks + 44 XP back; B kept gold 7, loot 0; A reconnect welcome = API (gold 7, exp 44, loot 3, hp 96) |
| Duel 4 (rematch after reconnect) | B won; final counters 2–2 each | B won; stole 3 stacks + 44 XP; final: A gold 7, exp 0, loot 0, 2–2; B gold 7, exp 44, loot 3, 2–2 |

Other confirmed points: `pvpWins`/`pvpLosses` persisted in the API; winner gold unchanged in every duel; loser level/max HP/ATK/DEF unchanged; loser full heal at entry; battle_end carries `winnerId`, `loserId`, `transfers {loot, exp}`; counters stay equal for both heroes. On live, new heroes are Lv 1 with no loot (floors 1–7 are cleared — F31), so nothing changes hands; the local farm run proves real loot and XP move correctly both ways.

## 5. F42 (P1, needs Smokey's ruling — F20): no level bracket

Level-gap run at depth 8 on fresh local floors (`out/hour5-pvp-bracket.json`):

| Hero | Level | HP | ATK | DEF | SPD | Loot items | Gold | EXP pool |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| H5Vet | 5 | 201 | 46 | 32 | 22 | 92 (10 stacks incl. 10 eggs, gear) | 2,031 | 1,245 |
| H5New | 1 | 145 | 34 | 24 | 18 | 0 | 0 | 0 |

- The challenge was accepted across a **4-level gap**; `handleChallenge` checks only room, range, online and cooldown.
- Duel 1: H5Vet won in **4 rounds** (201 ms). Hit log: H5Vet 37, 36 … to H5New; H5New 24, 23 … to H5Vet; Vet finished at 68/201 HP. Duel 2: Vet started at 68 HP and still won (end 28/201). Duel 3: Vet offline (AI) cast Rally (+48 HP) and won. Duel 4: Vet won. **H5Vet 4 – H5New 0.**
- Stakes: the loser loses the whole loot bag and the whole XP pool. H5Vet carries 92 items (eggs, gear, seeds) and 1,245 XP; an under-levelled hero who has earned anything can lose all of it to a higher-level challenger with no consent step. Conversely, H5New (empty bag, Lv 1) has nothing to lose and cannot win.
- A winner keeps the HP/PP left after the duel and only 1.5 s of cooldown protect them; the bracket run's duel 2 shows a 68/201 HP winner can be challenged again at once.

Options for Smokey: ±2 (or ±3) level bracket, or open duels only by opt-in; a "no duels below Lv 3" grace for new heroes; consider blocking challenges to a hero below ~50% HP or within a longer post-duel cooldown.

## 6. F43 (P1, needs Smokey's ruling — F20): shared, uncapped pause

**What the code does:** both heroes share ONE 45 s round timer. Any participant can send `battle_timer paused=true` (ignored if already paused); **either** participant can resume; `resumeBattleTimer` adds the full held time back to `expiresAt`; if a pause lasts over 45 s the server auto-resumes and sends `battle_timer paused=false` to both; either player may pause again immediately. The client sends `battle_timer paused=true` whenever its player opens a submenu (`SKILL`, `TAME`, `ITEM`, `FORMATION`, target pick) and `paused=false` when the action is sent.

**Evidence**

- Scripted duels (live, local, bracket): A pauses → both receive `paused=true` with the same `expiresAt`; after 2.6 s B resumes → both receive `paused=false`, `expiresAt` moved by +2,631 / +2,632 / +2,633 ms (held time added back). So the pause is shared and the other player can release it.
- Browser (two pages, live): A opened `SKILL` → **both** pages showed `PAUSED` in the duel header; A clicked `Back` → both showed `0:43`. B's screen had no resume control; sending any action resumes (the client then sends `paused=false`).
- Pause probe (`out/hour5-pvp-pause-long.json`): A paused at round start (remaining 44,598 ms). B attacked and waited. Server auto-resumed after **44,973 ms** and added **45,004 ms**: the timer still had ~45 s left and round 1 was still open. An immediate second pause by A was **accepted** (no error, no cap). B then resumed and both finished the duel.
- Result: a player who keeps a submenu open (or scripts pauses) can hold a round for ~45 s, get the timer back, and re-pause — up to ~90 s of delay per pause cycle, repeated every round. A completely idle human passes at the 45 s timeout, so an idle opponent costs 45 s per round (a 6-round duel = ~4.5 min).

Options: in PvP do not pause the shared timer for menus (use a per-player deadline instead), or cap pauses (count + total ms per battle), drop the "add held time back" rule in PvP, and give the other player an explicit Resume button.

## 7. F44 (P2, fixed): missing client error strings

`src/play/depths-client.js` had no message for `already_submitted` or `battle_not_collecting`; the client showed `Something went wrong (already_submitted).` Added: "That action is already locked in for this round." and "That round already resolved." (bundle `index-R60DwRHj.js`).

This matters after a reconnect: the server's tick gives the offline hero an AI action within ~100 ms; when the player reconnects in the same round, that action stays locked (in the bracket run the AI used Rally for the Vet) and the next click returns `already_submitted`; from the next round the player chooses normally. The scripted runs did not hit the error (their error lists are empty); it comes from reading the code, so the new text was not seen in the browser. **Not re-checked live in the UI.**

## 8. Browser UI duel (live, two pages, 480×900)

Registered `UiA6298` and `UiB6298` through the real lobby, both at Depth 1 · Spawn Seal.

- Room view: HUD shows Lv 1, HP 145/145, PP 60/60, EXP 0/60, Gold 0, Loot 0, "Ladder open in room 5 (Ladder Star Pit) — descend to Depth 2." When both heroes stood in the room, A's button became **"Challenge UiB6298"** and enabled. Screenshot `out/hour5-ui-01-room-a.png`.
- Duel start: both pages switch to the battle panel: title **DUEL**, Round 1, timer 0:44, enemy card `UiB6298 145/145`, log "Round 1: UiA6298 challenges UiB6298!". Commands: ATTACK, SKILL, TAME 1, ITEM, DEFEND, END TURN, FORMATION, **RUN disabled** ("You cannot flee a duel."). HUD cards: hero (`145/145`, `60/60`) and **Ember TAME** (`48/48`, `18/18`) — every new hero brings the Ember Tame into the duel. Screenshots 02-duel-a, 03-duel-b.
- Shared pause in the UI: A clicked SKILL → A's submenu opened (Flame Slash 5 PP, Flare Wave 9 PP, Rally 6 PP, END TURN, Back) and the header on **B's** page changed to **PAUSED** (screenshot 04-duel-paused-b); after Back both showed 0:43.
- Played the duel by clicking ATTACK when it appeared (no page errors on either page). A lost: "**Defeat** — You kept your level, stats and gold. — Return to the depths" (05-result-a); B: "**Victory!** — Return to the depths" (06-result-b). Log: "UiB6298 wins the battle! UiB6298 takes 0 loot stack(s) and 0 XP from UiA6298. UiA6298 keeps level, stats and gold."
- "Return to the depths" closes the battle panel and brings back the D-pad and the Challenge button without a reload (07-after-duel-a).
- Not exercised in the browser: SKILL/ITEM/TAME actions, the winner screen when loot/XP actually moves, the reconnect banner.

## 9. Other observations (no fix)

- **Winner carries damage forward; loser is fully healed.** Every duel in every run followed this. A 20/145 HP winner can be challenged again as soon as the 1.5 s cooldown ends (live duel 2 started at A 20 HP, B 145). Friendly to the loser, risky for the winner; combine with F42.
- **Rematch needs proximity.** The loser respawns at the floor entry. The local farm run needed walking back (138 px from the entry) before the rematch was in range; live and bracket runs started from 0 px. A rematch in a room other than the entry room means the loser walks back through the floor first.
- **Fresh heroes on live have nothing to duel for.** PvpHeroA/B and UiA6298/B arrived at Depth 1 with 0 loot, 0 XP, 0 gold (floors 1–7 cleared; F31). Duel messages honestly read "takes 0 loot stack(s) and 0 XP from …".
- **F31 seen again locally:** H5New walked Depth 1 → 8 through H5Vet's cleared floors with 0 fights, 0 XP, 0 gold, 0 loot.
- **Timeout log wording:** the existing 45 s timeout sends an explicit pass (`end_turn`) with the log line "Time up — unanswered units wait." (unchanged).

## 10. Golden Sun comparison — PvP

Golden Sun (GBA) has no player-vs-player duels; the nearest thing is Golden Sun: Dark Dawn's single-player Battle Arena (endurance against waves of monsters). So LoP's duel is new ground, and the comparison is about fairness and clarity:

| Point | Golden Sun | Legend of Promise today | Opportunity |
| --- | --- | --- | --- |
| PvP | None (single-player Battle Arena only) | Live duels: challenge in the same room, winner takes loser loot + XP pool, loser keeps level/stats/gold | Original feature; good clarity on the loss card |
| Matchmaking | — | Any level can challenge any level in range (F42) | Level bracket or opt-in; a "normalised" friendly duel mode would fit the GS style |
| Pace | Turn-based, no clock | Shared 45 s round timer that either player can pause for both (F43) | Per-player deadline or no menu pause in PvP; cap total pause |
| Stakes display | — | Result card states the rule; log states what moved | Hide "0 loot / 0 XP" line when nothing moved; show winner's next risk (low HP) |

## 11. Fixes in pass 13 (DRAFT)

- `workers/depths-room/index.js`: `webSocketClose` marks the socket attachment `closing: true` before closing (F41).
- `src/play/depths-client.js`: added `already_submitted` and `battle_not_collecting` messages (F44).
- `workers/depths-room/pvp-check.mjs` (new): PvP audit helper, 4-duel matrix, `--farm`, bracket reporting.
- `workers/depths-room/advance.mjs`: exports `Bot`; runs the CLI only when it is the entry point.
- `workers/depths-room/smoke.mjs`: new check — closed socket leaves the online list at once (112 → 113 checks).

## 12. Checks run and what was verified

- `npm test`: **37/37 pass**; `npm run typecheck` exit 0; `npm run build` exit 0 (bundle `index-R60DwRHj.js`).
- Local fresh-state smoke: **SMOKE_PASS 113 checks** (first attempt, exit 0), including the new disconnect check.
- `check-reach.mjs`: local fresh floors 1–50: 0 issues; live stored floors 1–20: 0 issues.
- Deployed: worker `a3d20f31-33f9-4ef7-b08f-9517fffbef73`; Pages deployment `4e6638dd` (bundle `index-R60DwRHj.js`, verified on the live page).
- Live PvP matrix 37/37 (`out/hour5-pvp-live.json`); local matrix 36/36 (`out/hour5-pvp-local.json`); local level-gap matrix 38/38 (`out/hour5-pvp-bracket.json`); pause probe (`out/hour5-pvp-pause-long.json`); two-page browser duel with screenshots; live `/status` after tests: online 0, activeBattles 0, characters 31 (4 test heroes added this hour: PvpHeroA2496, PvpHeroB2496, UiA6298, UiB6298).

## 13. What I could not verify

- Real browser auto-reconnect after a dropped network: the scripted tests closed and reopened the WebSocket from Node; the browser client's own auto-reconnect timer was not forced in this session (the mid-duel reconnect path was verified at protocol level and the client's `battle_start` handler was read).
- SKILL/ITEM/TAME/END TURN in a browser duel (only ATTACK, submenu pause, Back, Return to the depths were clicked); PvP against dweller/agent-account heroes on live (covered by the existing smoke checks only).
- Local worker restarts in the middle of a duel; mobile/touch controls; sound.
- The 45 s stuck-pause recovery and the pause probe ran on the local worker (same code); the live pause checks covered pause, resume by the other player, and disconnect auto-resume only.
- F42 (level bracket) and F43 (pause rules) are not implemented — they need Smokey's ruling.

## 14. Hour 6 plan (Input & layout hour) and carry-overs

- Hour 6: narrow/mobile viewport, keyboard-only run, click-to-move vs keys, map readability. (The two-page duel this hour was run at 480×900 and the battle panel fit; still to test touch input, the D-pad, and small heights.)
- Carry-overs: F31 per-hero floors (P0, needs Smokey), F42 duel bracket and F43 pause rules (need Smokey), F32 forge cap, F33 gear compare, F34 done, F35 defeat rule, F36 PP refill, F37 Rift Chimera, F38/F39 small UI, F6/F7 item text and sheet max HP.
