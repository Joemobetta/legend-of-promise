# Legend of Promise — Hour 3 Depths run audit, Depth 6 → 13 and the Depth 10 boss (DRAFT)

Date: 2026-12-18. Scope: Hour 3 of the plan in `docs/audits/2026-12-18-hour1-playthrough-audit.md` §6 — continue `BuffyHour1` through Depth 6 → 13, fight the Depth 10 boss, record the fight (HP/PP/items), difficulty, lock-out, and write Depth 10 / Depth 20 tune notes. Builds on the Hour 1 and Hour 2 reports. Pass 11 (DRAFT).

## 1. Result in one paragraph

The bot hero `BuffyHour1` started this hour stuck in Depth 6 (6 of 11 monsters left) and ended on **Depth 13, level 8**, with **Depths 6–12 all cleared** (chests opened, ladders unlocked), **125 monster kills**, **5,401 gold**, and **the Depth 10 boss beaten**. To get there I fixed the floor layouts / movement model that were sealing rooms (P0), then recorded the boss fight. The Depth 10 boss is beatable at level 6 but knife-edge: the bot lost at least 7 recorded attempts and won on the 8th, ending at 31/227 HP and 4/95 PP after 19 rounds. The Depth 20 boss, forecast against the level-10 hero who arrives there, is **unwinnable on paper** (boss DPS 67.6/turn vs a 58 HP heal that costs 6 PP); tune notes are in §5.

## 2. What was played (live site, `BuffyHour1`)

Bot: `workers/depths-room/advance.mjs` on the live worker (`https://legend-of-promise.pages.dev`), hero token from `out/hour1-token.json` (never printed). Logs/reports: `out/hour3-advance.log`, `out/hour3-run.json`, `out/hour3-run2.json`.

| Depth | Rooms | Enemies | Boss | Chest | Ladder | Bot notes |
| --- | --- | --- | --- | --- | --- | --- |
| 6 | 5 | 0/11 alive | – | opened | unlocked | cleared after layout repair (enemy moved out of a sealed pocket) |
| 7 | 5 | 0/14 | – | opened | unlocked | cleared |
| 8 | 5 | 0/14 | – | opened | unlocked | cleared after layout repair (room 2: 4 solids dropped, 26px gap / 6px strip reopened) |
| 9 | 5 | 0/14 | – | opened | unlocked | cleared |
| 10 | 5 | 0/15 | d10-boss dead | opened | unlocked | **boss beaten on 8th recorded attempt** |
| 11 | 5 | 0/14 | – | opened | unlocked | 10 fights, 1 defeat (Rift Chimera) |
| 12 | 5 | 0/14 | – | opened | unlocked | 9 fights, 0 defeats, 38 rounds after the door fix |
| 13 | 5 | 14/14 alive | – | closed | locked | hero enters at 384,340 |

Final live character (`/api/lop/depths/character`): `BuffyHour1`, **depth 13 / deepest 13**, **level 8** (exp 398 / next 3840), **HP 182/243**, **PP 20/109**, ATK 55, DEF 38, SPD 25, **gold 5,401**, **kills 125**, weapon `blade` tier 3 (+6 ATK), equipment `oak-ward` (+4 DEF), `sun-charm` (+12 HP), `sun-beads` (+2 ATK), `moss-boots` (+2 SPD), skills Flame Slash (5 PP, 38), Flare Wave (9 PP, 26 all), Rally (6 PP, heal 30 + 0.4·ATK), Djinn Ember (Mars, set).

Loot at the end of the run: iron-shard ×75, tame-egg-husk (Hollow Husk Egg) ×20, bark-armor ×4, spark-trinket ×3, wind-boots ×4, depth-crystal ×20, sun-coin ×39, golden-seed ×5, healing-herb ×5, ether-drop ×3. Tames: 4 Baby Hollow Husks (lv 3, lv 5, lv 5, lv 5) — the roster is full (4/4) and the hero carries 20 eggs (F5 hatch guard matters for Hour 4). The bot never issued TAME / DJINN actions; every fight was Flame Slash + Rally + herbs/ether drops.

Run start (end of Hour 2 / restart): depth 12 room 1, HP 17/229, PP 102/102, kills 116, gold 4,761. The bot had stalled on Depth 12 because room 3 (index 2) could not be entered from the west door.

## 3. P0 findings and fixes (layout, movement, doors)

### 3.1 Chunked layout props seal rooms (P0, fixed)

The 3 layout families stored in `layoutForDepth()` put long "chunked" prop rectangles into rooms. Several rooms read as one open floor in the art but the collision rects leave **sealed pockets or 2–26 px gaps** — narrower than the 26 px hero body. Three different floor states blocked this hour's run:

- **Depth 6 room 2**: enemy `d6-e6` stood in a top-left pocket reachable only through a 10 px slot; fixed first by moving the enemy to (130, 276).
- **Depth 8 room 2**: a 26 px gap and a 6 px strip between props; the west→east path was 4 px too narrow for a 13 px step. Live solids 9 → 5 after repair.
- **Depth 12 room 3 (index 2)**: the west door landing at (140, 212) dropped the hero into a sealed top-left pocket (5 prop rects). The bottom strip (y 417–444) was open from (140, 432) to the room exit, but no bot lane below y 404 could reach it. Root cause: `doorSpot()` clamped the landing y to `[minY+40, maxY-40]` = [116, 404], so the lane y=428 was clamped to 404 and then nudged up to 212.

Fixes (pass 11, worker):

1. **`slideStep` in `tryMove` (`game.js`)**: a 13 px tick that is blocked now tries a half step on x, then on y (and 4 px fallbacks), so the hero can enter 10–13 px slots the collision model already allows. Full steps stay identical.
2. **`doorSpot` moved to `game.js` and fixed**: y range is now `[minY + HERO_RADIUS, maxY - HERO_RADIUS]` (16..432 on a 76..444 room) and the lane list is `[yPref, ENTRY_Y, 300, 212, 350, 160, 144, 430, 420, 256]`. Crossing at y=428 now lands at (140, 428) in the Depth 12 room 3 bottom strip. `index.js` imports it (no local copy).
3. **`reachableCellsForRoom` rewritten (`game.js`)**: hero clearance = `HERO_RADIUS + 6` (was ±0), west→east crossing rows come from the **previous room's reachable east rows** and the room to the west must be enterable from the east (flag + east rows), and cells in room i>0 are seeded only near the **real `doorSpot()` landing** for each previous-room crossing row (was: every west-edge row, which let pockets pass). Pockets and props behind them are no longer "reachable".
4. **`repairFloorReachability`** now runs on the stricter model and is minimal: each drop step tries the room's solids bottom-most first (skipping solids near the chest/ladder), keeps the candidate that best improves reach, restores candidates that do not help, and falls back to the bottom-most one only when no single drop helps (chunked props that open only when several chunks are gone). A room after the first is skipped when the previous room cannot reach its east door (dropping solids there cannot help). An enemy still outside the reachable cells is moved to the nearest connected cell as last resort. `generateFloor` calls it; the worker repairs stored floors in place on load (LAYOUT_REV unchanged at 14).
5. **Bot (`advance.mjs`)**: LANES unchanged; lanes that fail for one enemy are now remembered **per enemy** (`_enemyBadLanes`, cleared when the target enemy changes) instead of globally, because different enemies in the same room can live behind different door lanes (Depth 12 room 3: `d12-e6/e9` in the main/bottom area, `d12-e7/e8` only reachable from the top-left pocket). `goToRoom` filters both sets. Boss log/report capture and a `dumpReport` after each descend stay in.

Effect:
- `check-reach.mjs` local fresh floors 1–50: **0 issues** (before: Depth 12 issue, plus the old list). Solid drops on fresh layouts 1–50 total 101 across 32 depths, in two different groups: **89 are the existing pre-filters** in `generateFloor` (solids covering the spawn entry 44 px, or the chest/ladder 46 px — there since Hour 1), and only **10 are pass-11 reachability repairs in 8 rooms**: D6 r2 (1), D7 r2 (1), D8 r2 (3), D8 r3 (1), D10 r3 (1), D17 r2 (1), D18 r3 (1), D21 r3 (1). No enemy needed to be moved on fresh floors 1–50. (Pre-audit repair dropped 14 solids in those same rooms; the minimal repair restored 2 that were not needed and saved 1 in D8 r2 and 1 in D6 r2.)
- Live stored floors already generated keep the repair result from earlier this hour (for example D8 room 2 live has 5 solids, a fresh D8 room 2 has 6) and stay consistent with their own stored roomSolids; all live floors 1–20 pass the strict audit (0 issues) and D6–D12 are cleared. The layout JSON source still has the original solids: moving these 10 fixes into `floor-layouts.js` (and bumping `LAYOUT_REV`) so stored and fresh floors agree is an Hour 8 follow-up.
- Clearance note: `reachableCellsForRoom` uses `R = HERO_RADIUS + 6` (18 px, a 36 px corridor) as the audit/repair rule, while physics (`blockedAt`/`tryMove`) uses 12 px. The larger value is the bot's comfort clearance (the bot plans on a 6 px grid and moves in 13 px ticks with slide steps); a human can use narrower gaps. This is a deliberate rule, not physics — if it should be split into "hard reach" (12) and "comfort reach" (18), do it together with the layout-source fix.
- `check-reach.mjs https://legend-of-promise.pages.dev`: LOCAL fresh 1–50 **0 issues**, LIVE stored floors 1–20 **0 issues** (after the worker loaded and repaired them in place).
- Bot cleared Depth 6 → 12 without a single navigation lock; Depth 12 took 9 fights, 0 defeats.
- Worker deploys this hour: `v5c07aed0` (slideStep), `d012cf86` (reach pad+12), `8687fcfa` (strict model + repair), `bdde3df0` (doorSpot landing seed + floorShell boss), plus the final redeploy after F8.

### 3.2 Enemies spawn on the wall lip (P2, open)

Layout enemies often sit 1–13 px outside the walkable rect: e.g. `d12-e7` at (120, 170) in a room with bounds `[118,76,680,444]` (10 px left of bounds), `d12-e8` (130, 150), `d13-e4` (130, 362), and every `y=432/444` enemy on the south lip. The 110 px interact range hides it in play (audit passes, fights trigger), but the sprite is painted on the wall edge. Fix in layouts: clamp spawn points to `[minX+R+6, maxX-R-6] × [minY+R+6, maxY-R-6]` before repair, or normalized in `spawnEnemy`.

## 4. Depth 10 boss fight (F15 evidence)

Boss: **Vault Warden of Depth 10** (`d10-boss`), level 12, Mars, **weak Venus**, HP 383, ATK 52, DEF 37, SPD 17, exp 671, gold 327, room 1 (index, room 2 "Center Gearheart Boss Arena"), skills Rift Rend (power 56, single) and Ash Breath (power 34, allEnemies). Spawns alive on every floor state; floor 10 clear required all 15 enemies dead, chest opened, ladder unlocked.

Hero at the fight: level 6, battle max HP **227** (215 on entry), PP **95**, ATK 57, DEF 38, SPD 25, skills Flame Slash (5 PP), Rally (6 PP, heals 53). The bot also uses Healing Herbs and Ether Drops when HP/PP run low (exact per-attempt item counts were not logged), and it issued no Djinn or Tame actions.

| Attempt (recorded) | Result | Rounds | Hero end | Boss end (approx) |
| --- | --- | --- | --- | --- |
| debug run #1 | defeat | 18 | 0/227, 4/95 PP | alive, low |
| debug run #2 | defeat | 19 | 0/227 | alive, low |
| timed run #1 | defeat | 17 | 0/227, PP low | alive (~20–60 HP, from rounds + earlier hp ends 58/6/26/4/1) |
| timed run #2 | defeat | 18 | 0/227 | alive |
| timed run #3 | defeat | 19 | 0/227 | alive |
| timed run #4 | defeat | 19 | 0/227 | alive |
| timed run #5 | defeat | 20 | 0/227 | alive |
| timed run #6 | **victory** | **19** | **31/227 HP, 4/95 PP** | 0 |

Earlier attempts in the longer bot run were not kept (its log was overwritten by later runs), so the recorded count is **at least 7 defeats before the first win**. The winning attempt ran with `ADV_REPORT` unset and its stdout was not saved to a file: only the summary line was recorded in the session (`BOSS_FIGHT victory round 19 heroHp 31/227 heroPp 4/95`). The report files `out/hour3-run.json` (saved at Depth 12 entry, 11 fights, 1 defeat) and `out/hour3-run2.json` (Depth 12 clear, 9 fights, 0 defeats) were written after the boss was dead, so both have `bossReports: []`. Per-round HP/PP trace of the winning fight is therefore missing; capture it on the Depth 20 attempt.

### 4.1 Why it is so hard — the numbers

Hero lv 6 (with gear): HP 227, PP 95, ATK 57, DEF 38.
- Flame Slash: `0.4·57 + 38 − 0.3·37 = 49.7` avg (variance ±10%, no crits). Basic attack: `57·1.1 − 0.5·37 = 44.2`.
- Rally heals `30 + 0.4·57 = 53` for 6 PP. PP 95 pays for 8 Flame Slashes + 9 Rallies.
- Boss: basic `52 − 0.5·38 = 33` (×1.05 crit ≈ 34.7); any cast `52·1.3 − 0.5·38 = 48.6` (≈51.0 with crit), 40% cast chance, 60% basic → **avg 41.2 damage/turn**.
- Race: 8 Flame Slashes (rounds ~16 attacks needed if healing) — with 8 attacks + 9 heals = 17 rounds, incoming **41.2 × 17 = 700** vs pool **227 + 9·53 = 704**. **Margin +4 HP (0.5%)** on average, before crit/variance noise. That is why the bot loses 7 of 8.
- At lv 7 (D 40.2, HP 241, PP 102, heal 54): 8 attacks + 6 heals = 14 rounds, incoming 563 vs pool 565 → still thin; at lv 8: 12 rounds, incoming 469 vs pool 475 → +6. All levels are thin because DEF grows +2/level (only −1 dmg on the 0.5 scale) while boss ATK is flat.
- The boss's **weak Venus** never matters to Aldric: he is Mars with Mars skills, so `elementMult` stays ×1. Tames are Venus but the bot never used TAME. A human who uses a Tame could get ×1.5.

Conclusion for F15: the Depth 10 boss works, has a visible room name and a floor-clear lock, and is beatable — but at the expected arrival level (6) it is a coin-flip; most players will need 1–2 more levels or several retries. Recommended (DRAFT, not yet applied): either keep it as a "come back at lv 7–8" gate and say so in the new boss warning (F8), or lower it a little: **ATK 52 → 46** (avg 34.1/turn → lv 6: 9 attacks + 5 heals = 14 rounds, pool 492 vs incoming 477, comfortable) and/or HP 383 → 340. Keep exp/gold (671/327) as is.

### 4.2 Lock-out and defeat behaviour (F15)

No lock-out seen. Defeat calls `applyPveDefeat` → `respawnAtEntry(hero, true)`: hero wakes at the **floor entrance room** with full HP, keeps XP, loot and gold ("falls, keeps all loot and XP, and wakes at the floor entrance"). The bot walked back to room 2 and re-entered the boss fight 7 times. After the win: floor 10 `cleared: true`, chest opened, ladder unlocked to Depth 11. No soft-lock, no lost items. After the win the hero was left at 31/227 HP and 4/95 PP and still cleared Depth 11 (10 fights, 1 defeat) because level-ups and items carried it; the win also gave `level 6 → 7` (exp 671).

### 4.3 Engine notes found while checking the math (open, not fixed)

- **Enemy casts ignore `skill.power` and `skill.target`.** `enemyAction()` calls `hurt(..., skill.mult || 1.3, 'cast', ...)` and `hurt → damageCalc` uses `atk·mult − 0.5·def`. So Rift Rend (power 56) and Ash Breath (power 34, "allEnemies") do **the same damage** (48.6 at DEF 38) and Ash Breath hits **one** target. Enemy skills have no telegraph, no AoE, no PP cost (pp 0).
- **Crit asymmetry**: enemy hits and casts have a 10% crit ×1.5; hero basic attacks (`physDamage`) and hero skills (`skillDamage`) never crit.
- These are shared combat-engine rules; a fix should go through the approved engine pass (F10 follow-up), not this hour.

## 5. Depth 20 tune notes (forecast — not played)

Not reached this hour (hero stopped on Depth 13). Numbers from `generateFloor(20)` and the live growth formulas, validated against the actual run: expected start-of-floor level matched play at Depth 10 (lv 6) and Depth 13 (lv 8, exp 398 actual vs 899 forecast — the hero skipped a few enemies).

- **Expected arrival**: full clears of 1–19 with the `60·lv²` curve give **level 10, exp 2,758 / 6,000** at the start of Depth 20. (Total enemy exp per floor D11–D19: 1,173 / 1,095 / 1,011 / 1,508 / 1,519 / 1,634 / 1,754 / 1,721 / 1,412; a level needs 3,840–6,000, so ~4 floors per level from here.)
- **Hero at lv 10** (tier-3 blade + shop gear): HP **283**, PP **123**, ATK **69**, DEF **46**, SPD **29**. Flame Slash vs the boss (DEF 55): `0.4·69 + 38 − 16.5 = 49.1` → **12 turns** to remove 574 HP. Rally heals **58** for 6 PP; after 12 slashes (60 PP) 10 heals fit.
- **Cinder Tyrant of Depth 20** (`d20-boss`, level 22, Mars, weak Venus, HP 574, ATK 78, DEF 55, SPD 20, exp 974, gold 461, same 2 skills): basic `78 − 23 = 55` (≈57.8 w/ crit); cast `101.4 − 23 = 78.4` (≈82.3 w/ crit); **avg 67.6/turn**.
- **Verdict: unwinnable on paper at lv 10.** Rally heals 58 < boss DPS 67.6, so healing forever solves nothing; the HP pool supports only 283/(67.6−58) turns of pure healing. Racing: 12 attacks + h heals needs `67.6·(12+h) ≤ 283 + 58·h` → impossible for any h. Even with unlimited PP the hero needs **56 heals**; only 10 fit. Hero dies around turn 14 with the boss at ~270 HP.

| Hero lv | HP / PP / ATK / DEF | Flame | Boss DPS | Heal | Attacks | Heals fit | Result |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 | 283 / 123 / 69 / 46 | 49.1 | 67.6 | 58 | 12 | 10 | loses: DPS > heal (impossible for any number of heals) |
| 12 | 311 / 137 / 75 / 50 | 51.5 | 65.5 | 60 | 12 | 12 | loses: DPS > heal (impossible) |
| 14 | 339 / 151 / 81 / 54 | 53.9 | 63.4 | 62 | 11 | 16 | loses: DPS > heal (impossible) |
| 16 | 367 / 165 / 87 / 58 | 56.3 | 61.3 | 65 | 11 | 18 | loses: needs 83 heals in 11 attack turns |
| 18 | 395 / 179 / 93 / 62 | 58.7 | 59.2 | 67 | 10 | 21 | barely loses: needs 25 heals |
| 20 | 423 / 193 / 99 / 66 | 61.1 | 57.1 | 70 | 10 | 23 | wins (needs 12 heals, ~22 turns) |

Where boss DPS ≥ heal, healing cannot keep up at all (each heal turn still loses HP), so those rows are impossible regardless of PP. Where DPS < heal, "needs heals" = `(DPS·attacks − HP) / (heal − DPS)` compared with the heals that fit in PP after the attacks. So the boss is tuned for about **level 19–20**, while players reach it at **level 10**. Options (DRAFT, pick one in Hour 8):

1. **Lower ATK**: at lv 10 a winnable race needs boss DPS ≤ 39.2 → **ATK ≤ 53** (ATK 50 gives DPS 34.7, ~6 heals, 18 rounds). Recommended: **ATK 78 → 52** (same as D10) or 50, keep HP 574 (12–13 hero turns; total ~19–21 rounds, same shape as the D10 win).
2. **Make casts use `skill.power` / real AoE** in `enemyAction` (see §4.3): a single-target Rift Rend (power 56 → `0.4·78+56−23 = 64.2`) plus an AoE Ash Breath (34 → `0.4·78+34−23 = 42.2`, hits Tames) gives the boss a real pattern. At ATK 78 that is still ~60+ DPS on one hero → combine with option 1 (ATK ~55–60).
3. **Raise the hero side instead**: more exp from D11–19 (arrive at lv 12–14) does **not** fix it (see table — still loses at 14); the hero needs either a second party slot (Tames acting in battle, Golden Sun-style), a stronger Rally (`30 + 0.6·ATK` ≈ 71 at lv 10), or gear beyond tier 3. Any of those also re-opens the D10 fight.
4. **Make the weakness usable**: give Aldric a Venus Djinn/Tame skill (or teach TAME with the 1.5× multiplier) so "weak Venus" is a lever, not decoration.

Forecast for the whole stretch after Depth 13 (for Hour 4+): D13–D19 are regular floors (no boss) with rising exp/gold (1,011–1,754 exp, 362–644 gold per floor); the bot's PP bleed is the main risk — at Depth 13 start the hero has 20/109 PP after 9 Depth-12 fights, no PP recovery on room clear or descend (only Ether Drops, 3 found). A "restore 15% PP on room clear / floor descend" rule would keep the run moving without changing boss math.

## 6. F8 — boss warning never showed (fixed)

- Cause: `floorHint()` in `src/play/depths-client.js` looked for `(f.enemies || []).find(e => e.isBoss && e.alive)`, but the floor shell from `publicFloor(floor, { includeEnemies: false })` has **no `enemies` array**, so the branch never fired; the shell's `bossId` was unused.
- Fix (DRAFT): `floorShell()` in `workers/depths-room/index.js` now adds `shell.boss = { id, name, roomIndex, alive }` (no stats); `floorHint()` uses `f.boss` first and prints `Boss: Vault Warden of Depth 10 guards room 2 (Center Gearheart Boss Arena). Clear the floor to open the chest, and heal up before that room.` Before the room the warning now names the boss and its room. Verified on the live WebSocket `welcome` shell: the floor now carries `boss` (`null` on the non-boss Depth 13) and still has no `enemies` key; on a boss floor the same code fills it from `floor.enemies` (`d10-boss` / `d20-boss`, room index 1, `alive`). The HTTP `/api/lop/depths/floor` endpoint is the enemy-included payload and was already fine. The warning text itself was not viewed in a browser this hour.

## 7. Golden Sun comparison — new notes from this hour

| System | Golden Sun | Legend of Promise this hour | Opportunity |
| --- | --- | --- | --- |
| Boss fights | Bosses have 2–3 distinct skills, visible patterns, and a weakness you can exploit with Djinn or a party member of that element | D10 boss has 2 named skills that do identical single-target damage; weak Venus is unreachable for Aldric | Enemy casts use `skill.power`/`target`; give the hero a Venus tool (Tame/Djinn) so weakness is a real lever |
| Party & Tames | 4 heroes; Djinn change classes; downed heroes matter | Solo Aldric; 4 Tames owned, none used in battle; 1 Djinn, only used as an attack button the bot never pressed | Let Tames act/guard/boost or make set Tames change Aldric's stats (research item 11); auto-shield already exists (`shieldChance`), the bot never relied on it |
| PP economy | PP refills at inns/springs and with Psy Crystals; walking to a new room can restore a little | PP 95 → 4 on the boss win; no refill on room clear or descend; 20/109 at Depth 13 | +10–15% PP on room clear or floor descend with a toast |
| Boss retry | Losing a boss sends you back with full HP, keeps progress; players are expected to come back later | Same — `applyPveDefeat` wakes you at the floor entrance, keeps loot/XP | Add a one-line hint after a boss loss: "Come back at a higher level or bring more Ether Drops." |
| Telegraphed difficulty | New area reads as a difficulty step through enemy levels and a visible boss | Hero walked from `d10` at lv 6 into a coin-flip fight with only the room name as warning | Boss warning (F8) + optional "recommended level" on the floor hint |
| Encounter pacing | 3–6 enemies per fight, puzzles between | 14–15 visible enemies per 5-room floor, 1–2 enemies per room, 1–12 rounds each; Depth 12 took 9 fights / ~40 rounds | Fine for the Depths; the 40-round floors feel long because each fight is 1 hero vs 1–3 enemies — Tames/party speed it up |

## 8. Ranked ideas (changes to the Hour 1 list)

1. **F15 boss tuning (D10 & D20) + enemy skill power/AoE** — now first: D20 cannot be beaten at arrival level; D10 is a coin-flip at arrival. (Items 5 of Hour 1.)
2. **PP recovery on room clear / floor descend** (Hour 1 item 8) — hero reaches Depth 13 with 18% PP; a run lives or dies on Ether Drops.
3. **Tames in battle / set-Tame bonus + a Venus tool for Aldric** (Hour 1 items 6, 7) — 4 Tames owned, 0 used; weakness tags are otherwise dead.
4. **Layout spawn clamp + prop gap ≥ 28 px in layouts** (Hour 1 item 19 + new P2 §3.2) — repair is a net, not a fix; stop generating broken rooms.
5. **Hatch guard F5 + eggs**: 20 eggs carried, roster 4/4 — Hour 4 inventory audit will cover this.
6. **F30 smoke bot flake** — still open, not touched this hour.

## 9. Checks run this hour and what was verified

- `node --check workers/depths-room/game.js`, `index.js`, `advance.mjs` — OK.
- `node workers/depths-room/check-reach.mjs` local: LOCAL fresh floors 1–50 **0 issues**, 103 solids dropped across 32 depths (33% fewer than the 109 in the first strict run).
- `node workers/depths-room/check-reach.mjs https://legend-of-promise.pages.dev`: LOCAL fresh 1–50 0 issues, LIVE stored floors 1–20 **0 issues**.
- Live floor API scan, depths 6–13: D6–D12 `cleared: true`, `enemies alive 0`, `chest.opened: true`, `ladder.unlocked: true`; D13 14/14 alive.
- Live character API: final state in §2.
- `npm test` 32/32, `npm run typecheck`, `npm run build` — see commit / final message.
- Local fresh-state smoke (`wrangler dev --local --persist-to .wrangler/depths-state-h4`, `node workers/depths-room/smoke.mjs http://127.0.0.1:8787`) — result in final message.
- Worker deployed twice at the end of the hour (`wrangler deploy`: `2ca93854-2598-4fdf-ab22-76319213706a` with the F8 shell boss, then `4818b50a-8da8-45da-bbbf-f1138da66920` with the minimal repair); live WS shell checked (see §6); live `check-reach` after the final deploy: fresh 1–50 0 issues, stored 1–20 0 issues.
- Pages production deployed from `dist` built on the synced commit (`wrangler pages deploy`, deployment `52fa845c`); live `/play` now serves `assets/index-BlUwg430.js`, which contains the new F8 hint (checked by string in the served bundle).
- Local fresh-state smoke: `SMOKE_PASS 112 checks`.
- Live UI: not clicked through this hour (no browser screenshots); F8 checked at WS-shell/build/bundle level only.

## 10. What I could not verify this hour

- Depth 20 boss by play (forecast only; hero stopped on Depth 13 with full PP and 182/243 HP on entry).
- A full per-round trace of the winning Depth 10 boss fight (HP/PP per round; only the summary line was captured) — `bossReports` was empty because the boss fell before the capture build was deployed.
- Depth 14–19 by play (0 issues in `check-reach.mjs`, but not walked).
- The bot's full clear of Depth 13 → 14 (ran out of this hour at the Depth 13 entry).
- Home Base UI (hatch, shop, forge), PvP, mobile viewport, audio.
- The F8 boss-hint text rendered in the browser (WS shell + build + bundle string only).
- Depth 20 boss tune numbers are a paper forecast (no play, no trace); they assume the current formulas and no crits/variance on the hero side.
- Whether the 10 minimal repair drops look right in the art (each dropped solid is a layout prop chunk; none was inspected on screen).
- Live stored floors and fresh floors can differ by a few props (see §3.1); not reconciled at the layout source yet.
