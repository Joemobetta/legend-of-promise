# Legend of Promise — Hour 8 build audit (DRAFT)

Date: 2026-12-18. Scope: Hour 8 of the plan in `docs/audits/2026-12-18-hour1-playthrough-audit.md` §6 — build hour for the top approved items 3, 4, 5, 9, 10, 14 (F6, F7, F8/F15, F18, F11, F5) plus the small carry-overs that were safe to ship (F19, F32, F36, F38, F39, F65). Pass 16 (DRAFT). Builds on the Hour 1–7 reports.

## 1. Result in one paragraph

I built and shipped the top approved items from the Hour 1 list, plus the small carry-overs. **F6:** battle items now come from one whitelist (`BATTLE_ITEMS` in `combat-engine.js`): only Healing Herb (heals 40 everywhere, story and Depths), Ether Drop (+25 PP) and Smoke Bomb (escape) can be used in battle; gear, eggs, quest items and plain loot cannot be eaten and the server rejects them with `not_battle_item`. **F7:** gear HP/PP bonuses now apply to the real max HP/PP everywhere — HUD, battle, level-up, victory, PvP, respawn and save normalization — through one `gearBonuses()` helper, so a geared hero no longer starts each fight below the shown max. **F15/F8:** the Depth 10 boss is retuned to 343 HP / 47 ATK (was 383 / 52) and the Depth 20 boss to 53 ATK (was 78), and stored boss floors are retuned in place without losing progress; the F8 boss warning from Hour 3 is still in place. **F18:** turn order rolls initiative once per actor before sorting (no more `rand()` inside the comparator) and the server records `turnOrder`; the Depths battle screen shows a "Turn order: A → B" strip. **F11:** an opened chest is a label, not a button; the client knows `chest_empty`; the Depths status bar shows room progress dots (current room, chest room C, ladder room L, boss room B, cleared tint). **F19:** when the battle timer runs out the action buttons lock and the screen says "Time up — turn passed." **F32:** the forge stops at tier 5 with a clear message and a disabled button. **F36:** clearing a floor or descending restores 10% of max PP with a log line. **F38/F39:** Home Base quest prompts and tags change when a quest is done; gear already equipped cannot be bought again and its button is disabled. **F65:** the toast now sits under panels (z-index 60 vs 70). **F5** (hatch guard) was re-verified by its tests. Checks: `npm test` 45/45, typecheck 0, build 0, local smoke 113/113 on a fresh worker. Deployed: worker `0e28aaf1-ded1-40e3-8d20-c9f654cb1adc`, Pages `867d1c1f` serving bundle `index-DAobwMjS.js`. Live checks: story Items and battle show "Restores 40 HP" and the herb heals up to 40; toast sits under the Journal; live floor 10/20 bosses show the retuned stats (343/47 and 574/53) with cleared progress kept; Depths floor 1 shows the room dots and hint; the battle screen (synthetic battle state on the live bundle) shows the turn-order strip, hides non-battle loot in ITEM, locks on time-up, and shows "Chest (opened)" disabled.

## 2. What I built

| Item | Finding | Change | Files | Check |
| --- | --- | --- | --- | --- |
| 3 | F6 battle items | `BATTLE_ITEMS` whitelist (`healing-herb` heal 40, `ether-drop` +25 PP, `smoke-bomb` run); `battleItemKind` returns `null` for anything else; server rejects non-battle items with `not_battle_item`; ITEM menu lists only whitelisted items; story herb heal 20 → 40 and item text "Restores 40 HP." | `src/play/combat-engine.js`, `src/play/depths-client.js`, `src/play/scenes/battle.js`, `src/play/data.js` | Unit tests (whitelist, validation, power); live story Items panel + battle submenu + herb use; synthetic ITEM menu on live bundle |
| 4 | F7 gear max HP/PP | `gearBonuses`, `effectiveMaxHp`, `effectiveMaxPp`, `clampToEffective` in `game.js`; used by `publicCharacter`, `makeHeroCombatant`, `grantExp`, `respawnAtEntry`, `applyPveVictory`, `applyPvpVictory`, `normalizeCharacter`; shop/equip/forge clamp HP/PP after gear changes | `workers/depths-room/game.js`, `workers/depths-room/index.js` | Unit tests (HUD max, battle max, win keeps HP above base max, removing charm clamps, respawn to real max, save normalization) |
| 5 | F15/F8 bosses | Depth 10 boss: HP ×1.7 (343), ATK ×0.98 (47); Depth 20+ boss: ATK ×0.74 (53), HP ×1.9 (574); `BOSS_REV = 2` and `retuneFloorBoss()` retune stored boss floors in place on load (progress kept); `publicFloor` now exposes enemy `atk`/`def`; F8 boss warning already live from Hour 3 | `workers/depths-room/game.js`, `workers/depths-room/index.js` | Unit tests (D10/D20 stats, stored-floor retune keeps progress); live floor API: D10 343/47 (alive false kept), D20 574/53 (alive true) |
| 9 | F18 turn order | Initiative rolled once per actor (`spd + rand()*3`) then sorted; `battle.turnOrder` recorded and sent in `publicBattle`; battle screen shows "Turn order: …" strip | `src/play/combat-engine.js`, `workers/depths-room/game.js`, `src/play/depths-client.js`, `src/play/play.css` | Unit tests (order by speed, slower actor can win initiative, recorded order); synthetic battle on live bundle desktop + mobile (no overlap with enemy list) |
| 10 | F11 room polish | Opened chest is a label, not a button; `chest_empty` and `not_battle_item` messages; room progress dots (current, C chest, L ladder, B boss, cleared tint); floor hint unchanged | `src/play/depths-client.js`, `src/play/play.css` | Live floor 1 dots + hint; synthetic chest states (opened disabled, unlocked enabled, locked enabled) and `chest_empty` log line |
| 14 | F5 hatch guard | Already fixed in pass 12 (`hatchEgg` checks roster before spending the egg) | — | `workers/depths-room/tames.test.js` 3/3 pass |
| Carry | F19 timer | Time-up locks commands and shows "Time up — turn passed."; timer tick re-renders once at zero | `src/play/depths-client.js` | Synthetic battle on live bundle: message shown, commands empty |
| Carry | F32 forge cap | `MAX_WEAPON_TIER = 5`; `/forge` returns `forge_max` at cap; Home Base button disabled "Weapon at max tier (5)", note updated, success text stops promising skills above tier 3 | `workers/depths-room/game.js`, `workers/depths-room/index.js`, `src/play/home-base.js` | Unit test (constant); code path; not played to tier 5 live |
| Carry | F36 PP restore | `restorePp()` restores 10% of real max PP on floor clear and on descend, with a "catches a breath: +N PP" event | `workers/depths-room/game.js`, `workers/depths-room/index.js` | Unit tests (10%, cap, no gain at full); code path in smoke descend |
| Carry | F38/F39 small UI | Quest prompts and town tags change when a quest is done; `/shop` returns `already_equipped` without charging; equipped gear buttons disabled in the forge panel; smith prompt shows "weapon at max tier" at tier 5 | `workers/depths-room/index.js`, `src/play/home-base.js` | Code path; not clicked through in the browser this hour |
| Carry | F65 toast overlap | `.lop-toast` z-index 100 → 60 (panels are 70) | `src/play/play.css` | Live: computed z-index 60 vs 70; screenshot `out/hour8-01` |

## 3. Live evidence

| Check | Where | Result |
| --- | --- | --- |
| Story Items panel | live, 1024×768, fresh save | "Healing Herb ×2 Restores 40 HP." |
| Toast under open panel | live, 1024×768 | Toast z-index 60, panel z-index 70; screenshot `out/hour8-01-toast-under-panel.png` |
| Story battle on L0-0 encounter | live, 1024×768 | Battle starts; DEFEND → HP 58 → 56; ITEM submenu "HEALING HERB ×2 Restores 40 HP"; herb used → HP 56 → 58 (capped at max 58), herb count 2 → 1 |
| Depths floor 1 with a new hero | live, 1024×768 | Status dots "1 2 3 4C 5L" with cleared tint; hint "Ladder open in room 5 (Ladder Star Pit) — descend to Depth 2."; screenshot `out/hour8-02-depths-floor1.png` |
| Depths battle UI (synthetic battle state on the live bundle) | live bundle `index-C_-Zz1Ga.js` / `index-DAobwMjS.js`, 1024×768 and 390×844 | Turn order strip "Turn order: H8btdtac → Gloom Slime"; ITEM menu shows only "Healing Herb x2 · heal 40" and "Ether Drop x1 · +PP" (iron-shard, bark-armor, tame-egg-husk hidden); time-up shows "Time up — turn passed." with empty commands; screenshots `out/hour8-03`, `out/hour8-04-battle-order-desktop.png`, `out/hour8-04-battle-order-mobile.png` |
| Chest states and `chest_empty` | live bundle, synthetic state | Opened → "Chest (opened)" disabled; unlocked → "Open chest" enabled; locked → "Chest (locked)" enabled; `chest_empty` error → log "The chest is already open." |
| Live worker HTTP | live | New hero registered; `/forge` with 0 gold → `not_enough_gold` cost 25; `/shop` Sun Charm → `not_enough_gold` price 18; `/equip` Sun Charm → `not_equipment` |
| Live stored boss floors | live `/api/lop/depths/floor?depth=10` and `20` | D10 Vault Warden: HP 343, ATK 47, DEF 37, alive false (was 383/52; cleared progress kept). D20 Cinder Tyrant: HP 574, ATK 53, DEF 55, alive true (was 574/78). D1: 5 rooms, 5 enemies, no boss |
| Local smoke on a fresh worker | local wrangler dev, fresh state | SMOKE_PASS 113 checks (see §5) |

## 4. Details

- **Battle items (F6):** `BATTLE_ITEMS` is the single table. `battleItemKind(itemId)` returns `heal`, `pp`, `run` or `null`; `battleItemPower` returns 40, 25 or 0. `validateBattleAction` rejects anything else with `not_battle_item`; `applyBattleAction` also refuses a non-whitelisted item if one reaches it. The Depths ITEM menu filters carried loot through the whitelist and shows "No battle items" when nothing qualifies. Story battles use the same 40 HP herb and the same item text.
- **Gear max HP/PP (F7):** `gearBonuses(c)` sums weapon-path bonuses (blade +2 ATK/tier, aegis +2 DEF +4 HP/tier, staff +1 ATK +4 PP/tier) and equipment slots (armor DEF, charm HP, trinket ATK, boots SPD). `publicCharacter` reports `maxHp = base + gear.hp`, `maxPp = base + gear.pp`, `attackPower`, `defensePower`; `makeHeroCombatant` uses the same helper; victory, PvP, level-up, respawn and save normalization clamp to the real max. Equipping or forging clamps current HP/PP to the new real max.
- **Boss tuning (F15):** Depth 10 boss HP ×1.7 and ATK ×0.98; Depth 20+ boss ATK ×0.74 and HP ×1.9. Stored floors carry `bossRev`; `retuneFloorBoss()` updates the stored boss's HP/ATK/DEF from a fresh floor of the same depth, keeps a damaged boss's current HP (capped to the new max) and keeps every other enemy's alive/dead state. Live floors 1–22 already existed before this deploy, so this in-place retune is what makes the tuning apply on live.
- **Turn order (F18):** `resolveBattleRound` builds `entries` with `init = spd + rand() * 3` once per actor, sorts by `init`, and stores `battle.turnOrder` (`id`, `name`, `side`, `init`). `publicBattle` includes it; the client shows "Turn order: A → B" under the battle header (hidden before the first resolved round and when ended).
- **Room polish (F11):** `roomDots(roomIdx)` renders one pill per room with the room number and small marks: `C` chest room, `L` ladder room, `B` boss room; the current room is highlighted and all dots get the cleared tint when the floor is cleared. Opened chest: label "Chest (opened)", button disabled. `ERRORS` adds `chest_empty` and `not_battle_item`.
- **Timer (F19):** `renderBattle` checks `!timerPaused && expiresAt <= now` after the waiting state; when true it shows "Time up — turn passed." and clears the command buttons. `updateBattleTimer` triggers one re-render when the timer reaches zero.
- **Forge cap (F32):** `MAX_WEAPON_TIER = 5`; `/forge` returns `forge_max` with `maxTier` at the cap before charging gold. Home Base shows a disabled "Weapon at max tier (5)" button and the note explains tiers 1–3 unlock skills and 4–5 add stats.
- **PP restore (F36):** `restorePp(character, 0.1)` restores at least 1 PP and at most the real max PP; called when the floor becomes clear (with the `floor_clear` event) and when climbing down the ladder (with the `descend` events). The client prints event text in the log.
- **Shop and quests (F38/F39):** `/shop` refuses gear already equipped in its slot (`already_equipped`) before charging; Home Base disables those buttons and shows "(equipped: …)". Quest prompts and town tags switch to "quest done" / shorter text once `character.quests[npc]` is true.
- **Toast (F65):** `.lop-toast` z-index 60, below `.lop-panel-wrap` (70), so a toast never covers an open panel.

## 5. Checks, deploys, versions

- `npm test`: 45/45 pass (`combat-engine.test.js` updated item test + new turn-order test; new `workers/depths-room/build.test.js` with 5 tests: gear max HP/PP, PP restore, boss tuning, stored-boss retune, forge cap; `tames.test.js` 3/3 for F5).
- `npm run typecheck`: exit 0. `npm run build`: exit 0.
- Local smoke on a fresh worker (`.wrangler/depths-state-smoke`): SMOKE_PASS 113 checks (final code, after the stored-boss retune patch). One earlier smoke run failed at room 2 with `too_far` (the known bot navigation flake, F30); a fresh-state rerun passed 113/113.
- Worker deploys: `6822162f-e14e-41c8-8dc7-6e6fbf93a115` (pass 16), then `0e28aaf1-ded1-40e3-8d20-c9f654cb1adc` (adds `retuneFloorBoss` and enemy `atk`/`def` in `publicFloor`).
- Pages deploys: `c7703ebe` (bundle `index-C_-Zz1Ga.js`), then `867d1c1f` (bundle `index-DAobwMjS.js`, fixes the turn-order strip position so it sits top-right, not behind the stage). `https://legend-of-promise.pages.dev/play` serves `assets/index-DAobwMjS.js`.
- Live `/status` after the runs: characters 33, online 0, activeBattles 0, deepestDepth 13 (new test heroes were registered during checks; they do not affect existing heroes).
- Screenshots: `out/hour8-01-toast-under-panel.png`, `out/hour8-02-depths-floor1.png`, `out/hour8-03-depths-battle-item-menu.png`, `out/hour8-04-battle-order-desktop.png`, `out/hour8-04-battle-order-mobile.png`.

## 6. Not verified

- A real gear purchase and HUD max HP with gear on live (new heroes start with 0 gold; covered by unit tests and the shared helper).
- A live server battle's turn-order strip (the live floors 1–12 are cleared and a new hero cannot reach the live monsters on floors 13–14 quickly; the strip was checked with a synthetic battle state on the live bundle, and the server order is covered by unit tests and local smoke).
- Reaching forge tier 5 and the `forge_max` response in the live UI (unit test + code path only).
- The PP restore log line in a live floor clear or descend (unit tests + code path; local smoke descends but does not assert the text).
- Home Base quest-done prompts, disabled equipped buttons and `already_equipped` in the browser (code only this hour).
- Timer expiry in a real server battle (synthetic UI state only).
- Depth 10 and Depth 20 boss fights replayed after tuning (numbers verified live; fights not replayed).
- F5 hatch guard live (3 unit tests pass; UI hides the hatch button when the roster is full).
- Real phones and screen readers.

## 7. Hour 9 plan (Regression hour)

- Run the full regression set: local smoke 113, `check-reach.mjs` (fresh 1–50 + live stored 1–20), fresh hero bot 1→10 on live, story speedrun (fresh save → Promise #001 → mage → portal → D4-8 chest → return), live floors 1–20 API scan.
- Re-check the Hour 8 items in a real play run: gear purchase and HUD max HP, a live Depths battle with the turn-order strip, forge to tier 5, PP restore on floor clear/descend, Home Base quest prompts and equipped buttons.
- Carry-overs: F31 per-hero floors (needs Smokey), F42 duel bracket + F43 pause rules (need Smokey), F35 defeat rule (needs Smokey), F37 Rift Chimera, F16 depth 4/36 layouts, F17 floor NPCs, F21 more gold sinks (sell items, repeatable quests), F25 garden west entry, F4/F14 story battle gaps and dark-world encounters, save slots/summary, "Continue" shortcut on the title.
