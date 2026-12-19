# Legend of Promise — Pass 19: Smokey's approved rules (DRAFT)

Date: 2026-12-19. Scope: build the list Smokey approved after Hour 10, in order: (1) 30 s turn timer + End Turn + auto-guard, (2) per-hero Depths floors, (3) the rest: PvP level bracket + 60 s pause cap, half-HP defeat rule, dark-world enemies + Rift Chimera boss quest, 8 more story chests, formation switching in battle, Cinder Tyrant tuning, enemy casts use skill power / AoE, 10% PP restore line in the log. No new hero classes, no new art, no new story prose (short system lines only). Pass 19, deployed.

## 1. Result in one paragraph

All approved rules are built, tested and live on `https://legend-of-promise.pages.dev`. **Turn timer:** every player turn in the Depths and the story has 30 s with a visible countdown (`0:30`); END TURN passes at once; the round resolves as soon as all actions are in; when the 30 s run out the hero auto-guards (`Time up — NAME guards.` / `Time up — unanswered heroes auto-guard.`). **Per-hero floors:** a new hero gets their own floor 1 with enemies; on live, an old hero (`PvpHeroA3500`, created before this deploy) still sees the cleared shared floor 1 (0 enemies, chest open, ladder open), while a hero registered after the deploy (`Witness18bxu`) sees a fresh floor 1 (1 enemy in room 0, chest locked, ladder locked); `/floor?depth=1` still shows the stored shared floor cleared. **PvP:** a challenge across more than 3 levels returns `level_gap`; a duel pause is capped at 60 s per player per duel, after which the pause ends and the turn timer keeps running (`pause_limit` on further pause). **Defeat:** a Depths defeat wakes the hero at the floor entrance (camp room) with half HP, full PP, gear, gold and items kept, and the message says the rule; a story defeat wakes at the Forest Encampment with half HP and the same message. **Dark world:** one one-time encounter on each of D4-6..D4-12 (Corpse Husk, Cave Bat, Gloom Slime, Bone Sentry, Ember Wisp, Depth Golem, Rift Chimera boss), 3-step dark quest (meadery chest → Rift Chimera → return to the light), journal step 4 "The Rift Chimera"; the 6 regular fights give 272 EXP, exactly Lv 10 before the boss. **Chests:** the other 8 story chests (L4-9..12, D4-9..12) open once from `CHEST_CLAIMS`, each for existing Healing Herbs + gold. **Formation:** on your turn, FORMATION has "Move to front/back row (costs this turn)" which sends a real `formation` action and uses the turn; "Back to battle" is free. **Balance:** Depth 20 Cinder Tyrant ATK ≈ 52 (`bossRev` 4 retunes stored floors); monster casts use `skill.power` and real AoE; the battle log shows `NAME catches a breath: +N PP.` on floor clear, and the main log shows it on descend. Checks: `npm test` 60/60, typecheck 0, fresh reach 1–50 and live stored 1–20: 0 issues, local smoke 114/114, PvP check 41/41, live check exit 0 twice.

## 2. What changed

| Area | Files | Change |
| --- | --- | --- |
| Turn timer 30 s | `src/play/combat-engine.js`, `workers/depths-room/game.js`, `workers/depths-room/index.js`, `src/play/depths-client.js` | `BATTLE_TIMEOUT_MS` and `TIMER_SECONDS.depths` 45 → 30 s. Story `timeoutTurn` and the worker tick auto-guard (`{type:'defend'}`); END TURN stays an explicit pass. Client timer starts at `0:30`; "Time up — auto-guard."; no extra delay (round resolves when the last action is in). |
| Per-hero floors (F31) | `workers/depths-room/index.js` | `meta.perHeroFloors` migration marks every existing character and agent `legacyFloors = true` (they keep the shared live floors). New heroes read/write `depths:hfloor:<charId>:<depth>` (`resolveFloorRecord` does generate/layout/pack/repair/retune/clear-repair). `getFloor(depth)` = shared (HTTP `/floor`, audits); `getFloor(depth, char)` = the hero's copy. Locked-enemy keys are per character. `broadcastState` sends each socket the room state of its own floor copy. |
| PvP bracket + pause cap (F42, F43) | `combat-engine.js`, `game.js`, `index.js`, `depths-client.js` | `PVP_LEVEL_GAP = 3`; challenge returns `level_gap` when levels differ by more than 3. `PAUSE_CAP_MS = 60000`; battles track `pauseUsed {A,B}` and `pausedBy`; `pauseBattleTimer(battle, now, ownerId)` refuses with `pause_limit` when a player's 60 s are used; `resumeBattleTimer` adds only the uncapped part to `expiresAt`; the tick auto-resumes a duel pause when the allowance is used up; `pauseLeftFor` is sent in `battle_timer`; the client shows `PAUSED Ns` in a duel. PvE keeps the old pause recovery. |
| Defeat rule (F35) | `game.js`, `index.js`, `main.js`, `scenes/battle.js` | Depths `applyPveDefeat`: `respawnAtEntry(char, false)`, half HP (`ceil(maxHp/2)`), full PP, gear/gold/items kept; event text "…wakes at the camp with half HP. Gear, gold and items are kept (no item loss)." Tick `hp <= 0` path uses the same half-HP rule. Story defeat: Forest Encampment, half HP, full PP and companion HP; message and 4.2 s toast state the rule. |
| Dark world (F4, F14, F37) | `data.js`, `scenes/world.js`, `main.js`, `scenes/battle.js` | `STORY_ENEMIES` (existing names, drops and art), `DARK_ENCOUNTERS` on D4-6..D4-12, one-time flags `dark_enc_d4_6..12`, boss flag `dark_boss_defeated`. `map.encounter` carries enemy, flag, win flag and `stay`; the world trigger and `startBattle(opts)` are generic; dark wins and runs keep the hero on the map. Rift Chimera: HP 132, ATK 24, DEF 10, SPD 12, exp 120, skills Rift Rend (power 30) and Ash Breath (power 16, allEnemies). Quest: chest → boss → back to the light (`dark_quest_done` needs both); journal step "The Rift Chimera"; old saves that already finished the one-step quest keep it. |
| 8 story chests | `data.js`, `scenes/world.js`, `ui.js` | `CHEST_CLAIMS` adds `L4-9..12` and `D4-9..12` (`chest_l4_9..`, `chest_d4_9..`), each once, Healing Herb(s) + gold (20/25/30/35/40/45/50/60). `state.gold` added (HUD shows `Lv N · G gold`); `useChest` handles `item`, `loot` and `gold`. D4-8 meadery chest unchanged. |
| Formation in battle | `combat-engine.js`, `game.js`, `depths-client.js` | New action `{type:'formation', row:'front'|'back'}` (toggle if omitted); sets `actor.row` and logs `X switches formation: <row> row.`; costs the turn. Hero combatants start in the `back` row. Client FORMATION screen shows the current row, a "Move to … row (costs this turn)" button, free "Back to battle", and swaps the diagram rows. |
| Cinder Tyrant + casts | `game.js`, `combat-engine.js` | Depth 20+ boss ATK multiplier 0.74 → 0.73 (ATK ≈ 52 at Lv 10), `BOSS_REV` 4 so stored boss floors retune in place. Monsters pick from all usable skills with 35 % chance incl. AoE; story `enemyAction` uses `skill.power` (atk×0.4 + power − def×0.3) and real AoE; `damageCalc`/`hurt` take an optional power. |
| PP restore line | `index.js` (text already added in pass 16), client already logs events | Floor clear: `pp_restore` event is part of `battle_end.events` → shown in the battle log. Descend: `descend.events` → main log. |
| Tests and scripts | `combat-engine.test.js`, `encampment-reach.test.js`, `build.test.js`, `smoke.mjs`, `pvp-check.mjs`, `live-check.mjs` | Updated 45 s / timeout-pass tests to 30 s / auto-guard; new tests: PvP pause cap math, formation costs the turn, monster AoE/power, story enemy power/AoE, Depth 20 boss ATK, defeat rule, 8 chest claims, dark encounters + boss tuning, dark fights winnable at arrival level (20 seeds each, 100 % in the wider run). Smoke: half-HP defeat check, per-hero room-1 kill for the winner, welcome race made deterministic. PvP check: bracket text. Live check: bot uses `advance.mjs` navigation (see §5). |

## 3. Checks on the shipped code

| Check | Result |
| --- | --- |
| `npm test` | 60/60 pass. |
| `npm run typecheck` | 0 errors. |
| `npm run build` | OK, bundle `index-DehCRgU6.js`. |
| `node workers/depths-room/check-reach.mjs` | LOCAL fresh floors 1–50: 0 issues. |
| `node workers/depths-room/check-reach.mjs https://legend-of-promise.pages.dev` | LOCAL fresh 1–50: 0 issues; LIVE stored floors 1–20: 0 issues (after the worker deploy). |
| Local smoke (`smoke.mjs`, fresh worker, pass 19 code) | `SMOKE_PASS 114 checks` (exit 0). |
| Local PvP check (`pvp-check.mjs --new`, same worker) | `PVP_CHECK pass=41 fail=0` (exit 0). |
| Live check (`live-check.mjs https://legend-of-promise.pages.dev`) | Exit 0 twice on live. Final run: hero `BuffyTest13t1p`, 4 kills on its own fresh floor 1, 30 gold, shop OK (5), forge OK (cost 25, blade tier 1), quest hand-in OK (produce, +12), gear equip OK, Lv 2, 22 gold. Earlier local run exit 0. |
| Live hero floors | Old hero `PvpHeroA3500` (before deploy): depth 1, room 0, cleared, 0 enemies, chest unlocked+opened, ladder open. New hero `Witness18bxu` (after deploy): depth 1, room 0, not cleared, 1 enemy, chest locked, ladder locked. `/floor?depth=1`: shared floor still cleared. `/status`: `floorsVisited` 24, `deepestDepth` 13. |
| Boss tuning simulation (unit test) | Lv 10 hero + Miri beat Rift Chimera with basic attacks only: 20/20 seeds in the test (100/100 in a wider local run, lowest hero HP 69/166). All 6 regular dark fights won 20/20 at arrival level (Lv 1, 2, 4, 5, 6, 8). |
| Deploys | Worker `legend-of-promise-depths` version `94f78289-3200-4c85-b73e-35ecd0e6fdde`. Pages deployment `cba77912`, bundle `index-DehCRgU6.js`. |

## 4. Rules as built (for the record)

1. **Turn timer:** 30 s per player turn; countdown on screen; END TURN passes at once; no extra wait; enemy turn resolves in the next tick; timeout = auto-guard.
2. **Per-hero floors:** each hero gets their own Depths floor copy; new heroes start on a fresh floor 1 with enemies; heroes that existed before the deploy keep the live shared floors.
3. **PvP:** duel only when levels are within 3; pause capped at 60 s total per player per duel; after the cap the pause ends and the turn timer runs.
4. **Defeat:** wakes at the Forest Encampment (story) or the floor entrance camp (Depths) with half HP, full gear, gold and items kept; the message says the rule.
5. **Dark world:** encounters on D4-6..D4-12, 3-step quest ending with the Rift Chimera at D4-12; short system lines only; no new art.
6. **Chests:** 8 new one-time chests from `CHEST_CLAIMS`, existing items and gold only.
7. **Formation:** switching the party row in battle costs that turn's action.
8. **Cinder Tyrant:** ATK ≈ 52 at Depth 20+; enemy casts use `skill.power` and AoE; PP restore (10 %) shows in the log.

## 5. Notes and limits

- **Story dark-world flow** (map trigger → battle scene → flags → quest/journal) is covered by data tests and engine tests, not clicked through in a browser this pass. No story prose was added: enemy intro (`<Name> appears!`), chest lines (`You open the chest. You find Healing Herb xN and G gold.`) and quest objectives/journal lines are short system lines.
- **Live check script:** the old simple bot walked one lane at y = 256 with 20 px tolerance and could stop at y = 240 in room 1, hitting a prop (this failed after the per-hero change on live and locally). It now uses the `advance.mjs` Bot navigation and re-enters a room if the walk slips back through its west door. The live-check `skillBattle` field (a Cleave fight after the forge) was `null` in the final run because the walk to the room-4 monster failed three times; the forge itself passed (tier 1).
- **Live-check and smoke created test heroes on live** (`BuffyTest…`, `Witness…`) as in earlier hours; one old live test hero (`PvpHeroA3500`) was connected for a few seconds for the legacy-floor check.
- **Old heroes keep the shared floor copy** (that is the approved rule); their floor progress is in the shared stored floors. A legacy hero and a new hero standing in the same room can see different enemies and chest state; the shared room view lists both heroes.
- **`/status` `floorsVisited`** still counts the shared stored floors only.
- **Not exercised in the browser:** the FORMATION picker's two buttons (unit test + client code only), the PvP pause countdown `PAUSED Ns`, the defeat toast in the story, and the dark-world chests/boss in the story UI.
- **Real phones, screen readers, tablets between 761 and 1279 px** were not checked this pass.

## 6. Still needed from Smokey

1. **Story prose for the dark quest:** the 3-step quest, the 8 chests and the Rift Chimera boss use short system lines only. Real dialogue, chest flavour text and the boss intro are left for Smokey.
2. **Chest reward choices:** each of the 8 chests gives Healing Herbs + gold (20–60). If another mix of existing items or gear is wanted, it is a one-line change per chest in `CHEST_CLAIMS`.
3. **Rift Chimera tuning sign-off:** the story boss is tuned so a Lv 10 hero + Miri wins with basic attacks (lowest HP 69/166 over 100 seeds). Final say on difficulty is Smokey's.
4. **Next items from the Hour 10 list (not approved yet):** sell items / more gold sinks (F21), more room layouts (F16), floor NPCs (F17), garden west entry (F25), save slots and play-time in the title summary.
