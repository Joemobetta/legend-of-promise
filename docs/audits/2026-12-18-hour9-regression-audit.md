# Legend of Promise — Hour 9 regression audit (DRAFT)

Date: 2026-12-19. Scope: Hour 9 of the plan in `docs/audits/2026-12-18-hour1-playthrough-audit.md` §6 — regression hour: run the full regression set, harden the smoke bot, re-check the Hour 8 items. Pass 17 (DRAFT). Builds on the Hour 1–8 reports.

## 1. Result in one paragraph

I ran the full regression set on the live build and found **one real game bug, F66, now fixed live**: crossing a room door at some heights dropped the hero into a sealed pocket just inside the next room, and the hero could only walk back. The fresh hero bot got stuck at Depth 8 room 3 at (231,144) because room 2's east door let it cross at y=144 and `doorSpot()` landed it inside a pocket fenced in by two props. A scan of the live stored floors 1–20 found 6 rooms with trapped door landings (D3, D8, D11, D12, D16, D20 room 3). Pass 17 adds `roomGoalInfo` / `goodDoorSpot()` in `game.js`: room landings now go to a spot whose walkable component reaches the room's east exit (or the chest / ladder in the last room). After the fix, live floors 1–20 have 0 bad landings across 78 rooms and 4,663 crossings, and the bot recovered and finished 1→10. I also hardened the smoke bot (F30): `walkNear` now falls back to a grid BFS when the greedy walk stops too far behind a prop (the room-2 `too_far` flake), and the live bot's path field gets a tight fallback for narrow wall slots (depth 9 room 2). Local smoke passed 113/113 on the first attempt, `check-reach.mjs` reports 0 issues on fresh 1–50 and live stored 1–20, `npm test` is 46/46 (one new F66 test), typecheck passes, the full story speedrun on live passed end to end (fresh save → Promise #001 → mage cutscene → portal → D4-8 chest → return → reload → LOAD), and the live floors 1–20 scan matches the Hour 8 state (floors 1–12 cleared, D10 boss dead at 0/343 HP, D13 has 5 alive enemies, D14–D20 full, D20 boss 574/574 HP at 53 ATK). No other regressions were found.

## 2. Regression results

| Check | How | Result |
| --- | --- | --- |
| Unit tests | `npm test` | 46/46 pass (45 from Hour 8 + 1 new F66 test) |
| Typecheck | `npm run typecheck` | exit 0 |
| Build | frontend unchanged this hour | previous build still live: `assets/index-9wMVkmYG.js` |
| Floor reachability | `node workers/depths-room/check-reach.mjs https://legend-of-promise.pages.dev` | LOCAL fresh floors 1–50: 0 issues; LIVE stored floors 1–20: 0 issues (now includes the new "no safe west landing" check) |
| Local smoke | fresh worker + fresh `.wrangler/depths-state-smoke`, `node workers/depths-room/smoke.mjs` | SMOKE_PASS 113 checks, first attempt after the `walkNear` fix |
| Live floors 1–20 scan | live `/api/lop/depths/floor?depth=N` | D1–D12 cleared (all enemies dead, chest opened, ladder unlocked); D10 boss Vault Warden 0/343 HP, ATK 47, DEF 37, dead; D13 5 alive / chest closed / ladder locked; D14–D19 14 alive each; D20 15 alive, boss Cinder Tyrant 574/574 HP, ATK 53, DEF 55, alive |
| Live landing model | live floors 1–20, all east crossings of every room, `goodDoorSpot` + `spotReachesGoal` | before fix: 6 rooms with trapped landings (D3 r3, D8 r3, D11 r3, D12 r3, D16 r3, D20 r3; fresh 1–50: 9 rooms, including D17 r2 where every crossing was trapped); after fix: 78 rooms, 4,663 crossings, 0 bad landings |
| Fresh hero bot 1→10 on live | `node workers/depths-room/advance.mjs … --new H9bot1 10 …` | Reached depth 8, then hit F66 (stuck in the D8 room 3 pocket); after the F66 deploy it walked back and descended to 9; hit a tight wall slot on D9 room 2 (bot grid gap, fixed); then `ADVANCED H9bot1 depth 10 gold 0` |
| Story speedrun on live | live bundle `index-9wMVkmYG.js`, fresh save | All steps passed: opening autosave; Gran → Wren choice → Promise #001 started (loaf removed); spring water; oven ash; Maud; Wren "Promise #001 kept."; mage cutscene (8 lines) sets `mage_defeated` + `portal_open` and saves L4-5; portal → D4-5 (700,590) saved; D4-8 chest claim gives Hollow Husk Egg, `dark_chest_claimed`, objective and toast; portal back → `dark_quest_done`, HUD "DARK WORLD — DONE", Journal "Promise #001 KEPT", "Dark portal DONE", "The Ruined Meadery DONE"; reload → LOAD restores L4-5 (700,590) with all flags and items |
| Live bundle / status | curl | `/play` serves `assets/index-9wMVkmYG.js`; `/status`: characters 42, online 0, activeBattles 0, floorsVisited 22, deepestDepth 13 |

## 3. F66 — door landings into a sealed pocket (fixed live)

**What happened.** The fresh hero bot descended from Depth 1 to Depth 8, then failed with `door move failed 2 -> 3` while standing at (231,144) in Depth 8 room 3 (room index 2). That room's layout (props at 244,54 378×189 and 98,168 438×216) leaves a sealed top-left pocket at x 136–232, y 94–156. The room before it lets the hero cross its east door at y=144, and the server's `doorSpot(room3, floor, 140, 144)` returned (140,144) — inside the pocket. From there the hero can walk back west but cannot reach the room's east door. The bot's own nav (rightly) saw no path east and looped until it gave up.

**Scope.** I scanned every room of the live stored floors 1–20 and of fresh generated floors 1–50 with a real-radius (HERO_RADIUS = 12) walkable-component check at every crossing height. Live: 6 stored rooms had trapped landings — D3 room 3 (11 of 53 crossings), D8 room 3 (44 of 52), D11 room 3 (2 of 84), D12 room 3 (81 of 84), D16 room 3 (80 of 84), D20 room 3 (2 of 84). Fresh 1–50: 9 rooms (D3, D7, D8, D11, D12, D16, D20 room 3, plus D17 room 2 where all 15 crossings and room 3 where 77 of 84 crossings were trapped). Room 0 entries, respawn and descend are not affected.

**Fix (pass 17, `workers/depths-room/game.js`, `index.js`).**
- `roomGoalInfo(floor, roomIndex)` labels the room's real-radius walkable cells (4px grid) into connected components and marks the components that reach the room goal: the east exit when the room has an east door (a cell next to the east edge with the edge itself free), otherwise a cell within `INTERACT_RANGE` of the chest or ladder in that room.
- `spotReachesGoal(floor, roomIndex, spot)` tests whether a spot sits in (or within 8px of) a good component.
- `goodDoorSpot(room, floor, x, yPref)` returns the normal `doorSpot()` result when it is good; otherwise it searches outward from the requested height in 2px steps and returns the first landing in a good component.
- Room changes in `index.js` (east and west) now use `goodDoorSpot()` instead of `doorSpot()`, so crossing at a trapped height lands the hero at the nearest safe height in the next room.
- `check-reach.mjs` adds a "no safe west landing" issue for any room i > 0 whose west landing cannot reach its goal.
- `build.test.js` adds one test (F66): every east crossing of every room on fresh floors 1–50 lands in a good spot, and Depth 8 room 3 crossed at y=144 lands below the props (y ≥ 390).

**Verified.** Fresh 1–50: every east crossing of every room lands in a good spot. Live 1–20: 4,663 crossings in 78 rooms, 0 bad; live Depth 8 room 3 at yPref 144 now lands at (140,396) (below the props, open route to the east door) instead of (140,144). After the worker deploy (`700be695-ddcc-4db2-8b94-9538d824c774`), the stuck bot walked back to room 2 and re-entered room 3, then reached rooms 4 and 5 and descended — the crossing no longer lands in the pocket. `check-reach.mjs` reports 0 live issues with the new room check, and tests are 46/46.

## 4. F30 — smoke / bot navigation hardening (pass 17)

- **Smoke `walkNear` fallback (`smoke.mjs`).** After the greedy walk, if the hero is still more than 100px from the target (for example, stopped behind a prop in room 2), a grid BFS (8px grid, real hero radius, using the room's bounds, pillars and `state.solids`) picks the reachable free cell closest to the target and walks there. This removes the room-2 `too_far` fight flake. The locked-ladder step already approaches from the gap below the ladder (pass 16b). Result: local smoke passed 113/113 on the first fresh-state run.
- **Live bot tight-grid fallback (`advance.mjs`).** `buildField()` keeps a 26px margin from doors so paths do not step through a door by accident. On live Depth 9 room 2 the hero landed at (140,340) in a 10px-wide wall slot next to a prop (x 152–256, y 283–405): the hero can walk there (real radius 12), but the 26px grid started at x=144, so every grid cell in the slot was blocked and nav saw `curD -1`. When the hero is off the normal grid, `navigate()` now rebuilds the field with a 13px margin and walks out of the slot; normal navigation resumes on the regular field when the target changes. Result: the bot cleared Depth 9 room 2 and descended to Depth 10.

## 5. Hour 8 re-checks

- **Re-checked directly this hour:** live Depth 10 boss (0/343 HP, 47 ATK, DEF 37, dead, progress kept) and Depth 20 boss (574/574 HP, 53 ATK, DEF 55, alive); live floors 1–12 cleared with open chests and unlocked ladders; local smoke 113/113 covers real battles on a fresh worker (item whitelist, PvP, floor clear, descend, pack battle, depth 2); `npm test` covers the Hour 8 helpers (gear max HP/PP, 0-HP save, old tier cap, PP restore, boss tuning and retune, forge cap, turn order, item whitelist).
- **Not re-checked live this hour (same gaps as Hour 8, see §7):** a real gear purchase and HUD max HP with gear, a server battle's turn-order strip in the live browser, forge tier 5 / `forge_max` UI, the PP restore event line live, Home Base quest prompts / disabled equipped buttons / `already_equipped` in the browser, timer expiry in a real battle, another player's HP bar for a geared hero, a live Smoke Bomb drop.

## 6. Golden Sun comparison

| Point | Golden Sun | Legend of Promise now | Improvement to queue |
| --- | --- | --- | --- |
| Dungeon doors and rooms | Hand-built rooms; every door lands on safe floor | 5-room generated floors with props from Navi layouts; door landings now choose a safe component (F66), so no crossing drops the hero into a sealed pocket | Keep the new landing check in the audit; add more hand-built room layouts |
| Smoke / bot regression | — | 113-check smoke passes first try; fresh hero bot walks 1→10 on live | Add a smoke retry on a single `goToRoom` timeout; keep the bot's tight-grid fallback |
| Story slice | Long quest with many dungeons and chests | Camp → Promise #001 → mage → portal → dark world → one claimable chest → done; speedrun and reload → LOAD pass live | Carry-overs: dark-world encounters and a quest chain (F4/F14/F37), unlock the other 8 story chests, save slots/summary, "Continue" shortcut |
| Dungeon content | Many screens, NPCs, puzzles, bosses | Floors 1–12 cleared on live; D13+ hold enemies; D10/D20 have tuned bosses; Rift Chimera not built | Carry-overs: F37 Rift Chimera, F16 depth 4/36 layouts, F17 floor NPCs, F21 more gold sinks (sell items, repeatable quests), F25 garden west entry |
| Rules that need product decisions | — | F31 per-hero floors, F42 duel bracket, F43 pause rules, F35 defeat rule wait for Smokey | Ask Smokey, then build |

## 7. Not verified / limits

- A real live Depths battle by a fresh hero: live floors 1–12 are cleared and D13 enemies are level 13 (127–195 HP, 33–42 ATK) against a level 1 hero (145 HP, 34 ATK, 0 gold), so a fresh hero cannot reach a live fight without many levels. Real battles ran in local smoke on a fresh worker (113 checks).
- A real gear purchase and HUD max HP with gear on live (new heroes start with 0 gold; covered by unit tests and the shared helper).
- The turn-order strip in a live server battle (Hour 8 checked it with a synthetic battle state on the live bundle; unit tests cover the order logic).
- Forge tier 5 / `forge_max`, `already_equipped`, Home Base quest-done prompts and disabled equipped buttons in the browser (code and HTTP checks only).
- The PP restore event on floor clear / descend in live play (unit test covers `restorePp`).
- Another player's HP bar for a geared hero in a live two-player room; a live Smoke Bomb drop.
- Real phones and screen readers.
- The smoke bot's occasional `goToRoom timeout` was not hit in the final 113/113 run; only the room-2 `too_far` path has a new fallback.

## 8. Hour 10 plan

- Build the next non-Smokey items: dark-world encounters and a 2–3 step dark quest with a boss (F4/F14/F37), unlock the remaining 8 story chests with approved rewards, save summary/slots and a "Continue" shortcut on the title, F16 depth 4/36 layouts, F17 floor NPCs, F21 more gold sinks (sell items, repeatable quests), F25 garden west entry.
- Close the live UI gaps with one real play run on a local worker (fresh state, hero earns gold on floor 1): gear purchase and HUD max HP, forge tier 5, Home Base prompts and disabled buttons, a real battle's turn-order strip and an item use.
- Add a single retry for `goToRoom timeout` in `smoke.mjs`; keep `check-reach.mjs` and the F66 landing test in the regression set.
- Ask Smokey about the rules that need a product decision: F31 per-hero floors, F42 duel bracket, F43 pause rules, F35 defeat rule.
