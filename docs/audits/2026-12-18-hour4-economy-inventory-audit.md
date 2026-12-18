# Legend of Promise — Hour 4 economy & inventory audit (DRAFT)

Date: 2026-12-18. Scope: Hour 4 of the plan in `docs/audits/2026-12-18-hour1-playthrough-audit.md` §6 — new hero to Depth 8, log every drop, gold, PP use, egg/gear behaviour, and open the Home Base hatch/shop UI in the browser. Pass 12 (DRAFT). Builds on the Hour 1–3 reports.

## 1. Result in one paragraph

The economy has a **P0 problem for any new hero on the live server**: Depths floors are one shared, permanently cleared instance. `BuffyHour4` (new hero, registered live this hour) walked Depths 1 → 8 in about 4 minutes with **0 fights, 0 kills, 0 EXP, 0 gold, 0 loot** because floors 1–8 were already cleared by earlier heroes (enemies dead, chests opened, ladders unlocked); the first fightable floor is Depth 13, where a level-1 hero with no gear meets level 8+ enemies. On a fresh floor (local worker, same code) the economy works and is generous: a new hero reaches Depth 8 at **level 5, 65 kills, 60 fights, 240 rounds, 3,045 EXP, 2,031 gold** (1,087 from enemies + 944 from chests), 10 eggs, 12 gear drops, 4 Tames. But gold has almost nothing to buy: the whole shop set costs 86 gold and forge tier 3 costs 120, and the **forge has no tier cap** — 2,031 gold buys weapon tier 15 (+30 ATK) and 5,401 gold (BuffyHour1) buys tier 25 (+50 ATK). I also confirmed and fixed a live Home Base bug and two awkward spots: **F5 hatch-egg** (roster 4/4: hatch button shown, click gave "That did not work." and the server spent an egg in memory — fixed and verified live), and the **Blacksmith / Produce Seller prompt spots** (the smith prompt could only be reached through a narrow hidden seam beside the forge and the smith sprite stood on a blocked tile; a 2 px flood fill finds 339 reachable cells in prompt range with the nearest 18 px away, versus 2,316 cells right at the new spot; the Produce Seller had 113 cells / nearest 50 px, now 1,313 cells / nearest 0. An earlier 16 px grid probe wrongly read zero for the smith and is corrected in §7). Both prompt points moved to open ground and the fixes are verified live in the browser.

## 2. What I ran

| Run | Where | Hero | Target | Purpose |
| --- | --- | --- | --- | --- |
| Live new hero | `https://legend-of-promise.pages.dev` | `BuffyHour4` (new) | Depth 8 | what a new player gets on the live server |
| Local fresh floor ×2 | `wrangler dev --local`, fresh state, port 8788/8789 | `EconHero`, `EconHero2` (both new) | Depth 8 | full per-fight economy log on fresh floors (same worker code) |
| Live Home Base UI | `/play` → HOME BASE in the browser | `BuffyFresh1` (existing, Lv 7, 3,992 gold, 4 Tames, 12 eggs) | — | walk the town, magic chest, hatch, forge, shop, quests |
| Live API | production worker | `BuffyHour1` | — | hatch-egg with full roster regression |

Bot logging: `workers/depths-room/advance.mjs` now records for every fight: level before/after, max HP/PP, PP at start/end, HP after, items used, EXP/gold gained, loot drops, event lines (egg, gear, Tame join, level-up), gold before/after, loot count after and Tame count after; per-floor chest gold is recorded too (`out/hour4-econ-run.json`, `out/hour4-econ-run2.json`, `out/hour4-run.json`).

## 3. Finding F31 (P0): shared cleared floors give a new hero zero economy

Live floors 1–8 are already cleared (floors stay cleared forever — `getFloor()` returns the same stored floor for every character, `cleared: true`, enemies `alive: false`, `chest.opened: true`, `ladder.unlocked: true`). The live `BuffyHour4` run:

| Depth | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Enemies alive | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| Fights by `BuffyHour4` | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

Final live character (`out/hour4-run.json`, `/api/lop/depths/character`): `BuffyHour4`, **depth 8, level 1, exp 0, gold 0, kills 0, loot [], tames 0**, HP 145/145, PP 60/60, weapon tier 0. Log: `FLOOR_DESCEND depth=N lv=1 hp=145/145 pp=60/60 gold=0 kills=0` for depths 2..8, then `ADVANCED BuffyHour4 depth 8 gold 0`.

What is gone on cleared floors: every enemy (EXP, gold, loot, egg/gear/Tame rolls), the chest (35–234 gold + chest loot + a guaranteed clear reward), and the Depth 10 boss (671 EXP, 327 gold). The first uncleared floor is Depth 13 (14/14 enemies alive), reached at level 1 with starter stats — enemies there need ~level 7–8 gear (Hour 3 data), so a new player cannot fight, cannot earn, and cannot buy anything. Any fix needs a design choice (not made here):
- per-hero floor progress (enemy deaths, chest, ladder, boss keyed by character) layered on the shared floor layout/seed, or
- reset an already-cleared floor for a hero who has not cleared it (hero gets a fresh copy of the floor), or
- periodic floor respawn (e.g. daily reset) so cleared floors come back for everyone.

Recommendation: per-hero progress on the shared layout (each hero clears their own monsters/chest; PvP can still meet in rooms). This also makes the F15 boss tuning meaningful for every player instead of only the first one through.

## 4. Fresh-floor economy log (local worker, `EconHero2`, Depth 1 → 8)

Complete run from a new hero on fresh floors (`out/hour4-econ-run2.json`, full run; `EconHero` run 1, `out/hour4-econ-run.json`, matched it without Depth 1–2).

| Depth | Fights | Rounds | EXP | Enemy gold | Chest gold | Items used | PP start → end | Level | Drops from kills |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 5 | 7 | 124 | 40 | 35 | – | 60 → 52 | 1 → 2 | herb 2, iron 3, crystal 1, sun coin 1 |
| 2 | 5 | 6 | 185 | 59 | 81 | – | 52 → 74 | 2 → 3 | herb 5, sun coin 2, iron 1, crystal 2 |
| 3 | 8 | 11 | 251 | 81 | 100 | – | 74 → 19 | – | herb 6, ether 1, iron 7, crystal 2 |
| 4 | 6 | 22 | 275 | 99 | 144 | ether ×4 | 19 → 23 | – | herb 2, iron 1, sun coin 2, crystal 2, ether 2 |
| 5 | 11 | 40 | 573 | 204 | 181 | ether ×5 | 23 → 24 | 3 → 4 | herb 5, ether 6, iron 4, crystal 2, sun coin 3 |
| 6 | 11 | 42 | 612 | 221 | 169 | ether ×6 | 24 → 57 | 4 → 5 | sun coin 1, ether 5, seed 2, iron 6, herb 5, crystal 2 |
| 7 | 14 | 112 | 1,025 | 383 | 234 | ether ×10, **herb ×34** | 57 → 12 | – | herb 6, iron 5, ether 8 |
| 8 | — | — | — | — | — | — | — | — | (bot stops on entry) |
| **Total** | **60** | **240** | **3,045** | **1,087** | **944** | **ether 25, herb 34** | — | **Lv 5** | see below |

Final: **level 5** (exp 1,245 / next 1,500; 1,800 EXP needed for Lv 5), 65 kills (5 kills come from a pack fight), **gold 2,031**, HP 131/201, PP 12/88. Gold = 1,087 enemy gold (53%) + 944 chest gold (47%); no other source was used (the three one-time quest hand-ins pay 12 + 15 + 25 = 52 gold total). Run 1 ended with the same gold 2,031 and level 5.

PP start → end: the start is the first-round PP; the end is the settled character PP after the battle (equal to the next floor's start; final PP 12). The bot's earlier raw `trace` samples were taken before each action, so they read high by the last action's cost; `advance.mjs` now writes the settled `economy.after.pp` as `ppAfter`.

Drops across the run (`LOOT_TABLE` weights: herb 30, iron shard 28, ether drop 20, sun coin 12, depth crystal 8, golden seed 2):
- from kills: healing-herb ×31, iron-shard ×27, depth-crystal ×11, sun-coin ×9, ether-drop ×22, golden-seed ×2 (102 loot stacks in 60 victories, 1.7 per fight). A new hero starts with `loot: []` (verified on a fresh register), and chests also roll loot (not itemised in the report): 34 herbs used = 31 from kills + 6 from chests − 3 left; 25 Ether Drops used = 22 from kills + 5 from chests − 2 left.
- 10 Hollow Husk Eggs (18% roll), 12 gear drops (16% roll: Bark Armor ×5, Spark Trinket ×4, Wind Boots ×3), 4 Tame joins (6% roll — roster now 4/4), 7 floor-clear events, 4 level-ups (each restores HP and PP to full).

### 4.1 PP and item use

- PP never refills between fights except by **level-up** (full HP/PP restore: 4 times in the run) and **Ether Drops** (25 PP each; 22 from kills + 5 from chests, 25 used). Floor start/end PP: 60 → 52 → 74 → 19 → 23 → 24 → 57 → 12; without level-ups and Ether Drops the hero runs dry on Depth 4.
- **Healing Herbs** (heal 40 in the battle engine, sold for 5 gold, 31 from kills + 6 from chests) are the real sustain. Depth 7 alone used **34 herbs** and 10 Ether Drops. The Depth 7 Rift Chimeras took 32 and 17 rounds in run 2 (48 and 5 rounds in run 1). Run 1's 48-round fight consumed **33 herbs + 2 Ether Drops**; run 1 also had one defeat in 3 rounds at 0 PP. That is a 32–48 round fight against a regular floor enemy at level 5, carried by herbs (34 × 40 = 1,360 HP healed across the Depth 7 floor) — worth a balance look (Rift Chimera HP/def scaling on Depth 7).
- Zero gold was spent on items or gear by the bot (tier 0, no equipment); everything came from drops and chests.

## 5. Gold sources, sinks and the uncapped forge (F32, P1)

**Sources at Depth 8:** 2,031 gold earned. **Things to buy:** full shop gear set (Oak Ward 20 + Sun Charm 18 + Sun Beads 26 + Moss Boots 22 = **86 gold**), forge tiers 1–3 (**120 gold** = 25 + 40 + 55), Healing Herbs 5 gold each. So 206 gold covers every permanent purchase; the rest has almost nowhere to go.

**Sink list is short:** forge (repeatable), 4 shop gear pieces, Healing Herbs, vault (storage only), 3 one-time quest hand-ins (Iron Shard → 12, Ether Drop → 15, Depth Crystal → 25 gold). **There is no way to sell items.** Loot "value" (iron shard 10, sun coin 35, depth crystal 50, golden seed 120) is never paid out: `BuffyHour1` carries iron-shard ×75, sun-coin ×39, depth-crystal ×20, golden-seed ×5 — **3,715 gold** of dead value (plus 20 eggs and duplicate gear). `BuffyFresh1` (Lv 7) carries iron-shard ×70, sun-coin ×29, depth-crystal ×12, golden-seed ×5 (2,915 gold of dead value; the produce and smith quests are done on this hero), 7 Spark Trinkets, 5 Bark Armors, 2 Wind Boots, 12 eggs and 2 herbs.

**F32: forge has no tier cap.** `handleForge()` cost = `25 + 15 × weaponTier`, tier increments forever; only tiers 1–3 unlock skills, every tier after that is +2 ATK. Cumulative cost `C(T) = 25·T + 7.5·T·(T−1)`:

| Gold | Max forge tier | ATK bonus | Cost used |
| --- | --- | --- | --- |
| 2,031 (Depth 8 hero) | 15 | +30 ATK (base ATK at Lv 5 is 46) | 1,950 |
| 5,401 (`BuffyHour1`) | 25 | +50 ATK (base ATK at Lv 8 is 55) | 5,125 |

At Depth 8 a hero can nearly double ATK with gold alone — more than 5 levels of ATK growth (+3/level). That breaks every tuned number, including the Depth 10 and Depth 20 bosses from Hour 3 (the Depth 20 forecast assumed tier 3). Recommended: cap tier at 3–5 (and show "no further upgrade"), or raise cost sharply and require Depth Crystals/materials per tier.

## 6. Gear drops vs shop gear (F33, P1)

| Drop (16% per win) | Stat | Shop match | Price | Verdict |
| --- | --- | --- | --- | --- |
| Bark Armor | DEF +3 | Oak Ward | 20 g | drop is strictly worse |
| Spark Trinket | ATK +2 | Sun Beads | 26 g | identical |
| Wind Boots | SPD +2 | Moss Boots | 22 g | identical |

- Dropped gear can only be equipped from the magic chest ("Equip" button); there is no sell and no trade-in for duplicates (12 drops in one run, 4 slots → 8+ duplicates sit in the bag).
- **Equipping a drop silently replaces the slot** (`handleEquip`: removes the old slot entry, pushes the new one; UI calls it a success). Equipping Bark Armor over a bought Oak Ward lowers DEF 4 → 3 and destroys the Oak Ward with no warning. Fix: compare with the current slot and warn/confirm, or return the replaced item to the bag.
- The shop message for gear says "Equipped <name> in the <slot> slot." even when the same item was already equipped (tested: re-buying Sun Charm for 18 gold cost 18 gold and changed nothing).

## 7. Home Base UI audit (live browser, `BuffyFresh1`)

Opened `/play` → HOME BASE with the saved token. HUD: `BuffyFresh1 · Lv 7 · HP 229/229 · PP 102/102 · ATK 52 · Gold 3992 · Depth 11 (best 11)`; screenshots: `out/hour4-01-home-base.png`, `out/hour4-02-magic-chest.png`, `out/hour4-03-hatch-full-roster.png`, `out/hour4-04-blacksmith.png`, `out/hour4-05-roster-full.png` (the last shot shows the first-pass note text; the current note "Tame roster is full. …" was read from the live bundle in the browser after the follow-up deploy).

**F34 (P2 UX, fixed): the Blacksmith and Produce Seller prompt spots were awkward to reach.** Correction of an earlier draft claim: my first probe sampled the walk collision on a 16 px grid and read "0 reachable cells" for the smith; that grid was too coarse to see an 8 px seam. A 2 px flood fill over the real collision (`townSolidAt`, shared with the game) from the town spawn gives (live, new bundle):

| Point | Reachable cells in prompt range (old) | Nearest reachable cell (old) | Reachable cells (new) | Nearest (new) |
| --- | --- | --- | --- | --- |
| Blacksmith prompt zone, 68 px (`forgeFront`, old (1312, 544)) | 339 | 18 px (at 1330, 544) | **2,316** | **0 px** (new point 1440, 672) |
| Produce Seller prompt zone, 60 px (`marketFront`, old (928, 672)) | 113 | 50 px | **1,313** | **0 px** (new point 992, 672) |
| Potion Seller (unchanged) | — | — | 2,261 | 0 px |
| Depths gate (unchanged) | — | — | 1,012 | 0 px |
| House door (unchanged) | — | — | 1,591 | 0 px |

So the smith was reachable, but only through a narrow hidden seam beside the forge roof (an 8 px-tall free band; the old smith **sprite** at (1312, 560) stood on a blocked tile), and the produce prompt zone was a thin strip. A player would likely never find the smith prompt, and the whole forge panel (weapon tiers, equipment shop, smith quest) depends on it.
- Fix (pass 12): `marketFront → tileCenter(15, 10) = (992, 672)`, `forgeFront → tileCenter(22, 10) = (1440, 672)`, smith vendor sprite → (1440, 608). Town blocks, vendor draw positions and the town collision rule now live in `src/play/layouts.js` (`TOWN_WELL_BLOCK`, `TOWN_STALL_BLOCKS`, `TOWN_VENDOR_POS`, `townSolidAt`) and are guarded by `src/play/home-base-reach.test.js`.
- Verified live after deploy: walked with real key events to (1430, 700) → prompt "Interact: Blacksmith — weapon 25 gold, armor, charm, quest"; interacted → forge panel opened; then:
  - **Forge** Blade tier 1: gold 3,992 → 3,967 (−25), ATK 52 → 54 on the HUD, log "Forged blade tier 1. Your battle skills now include the tier 1 skill.", next cost 40 gold; panel shows "Forge Blade tier 2 for 40 gold".
  - **Smith quest** (1 Depth Crystal): crystal 13 → 12, gold +25 (3,992 after the forge), quests.smith true, log "Quest done (Crystal temper): the blacksmith pays 25 gold for the Depth Crystal."; button becomes "Blacksmith quest: done".
  - **Buy/Oak-Ward-style equip purchase**: bought Sun Charm for 18 gold (3,992 → 3,974), log "Equipped Sun Charm in the charm slot."
  - **Produce quest** at the new market point (1004, 696): prompt shown; iron-shard 71 → 70, gold +12 (3,974 → 3,986), log "Quest done (Plough blades): the produce seller pays 12 gold for the Iron Shard." The prompt text still says "bring 1 Iron Shard (12 gold)" after the quest is done (minor).
  - **Potion seller** (1224, 788): prompt shown; interact with no Ether Drop buys a herb: gold 3,986 → 3,981 (−5), Healing Herb 1 → 2, log "Bought 1 Healing Herb for 5 gold."
  - Gold accounting start 3,992 → end 3,981 = −25 + 25 − 18 + 12 − 5 ✓.

**Magic chest / vault (works):** deposit 1 Golden Seed (5 → 4, chest shows golden-seed ×1) and 10 gold (3,992 → 3,982, chest gold 10); withdraw both back (seed 5, gold 3,992, chest empty); log lines "Stored 10 gold in the magic chest." / "Took 10 gold out of the magic chest."; HUD updates immediately.

**Equip from loot (works, with the F33 caveat):** "Equip" on Wind Boots changed the boots slot from Moss Boots to Wind Boots, loot 3 → 2, log "Equipped Wind Boots in the boots slot."; HUD ATK unchanged. Equip of drops only works for the 3 drop ids; shop gear cannot be re-equipped from the bag (it is equipped on purchase).

**F5 hatch-egg bug — confirmed live and fixed.** With Tames **4/4** and Hollow Husk Egg ×12, the chest showed the "Hatch Hollow Husk Egg into a Tame" button. Clicking it: UI error "That did not work.", Tame count stayed 4, and `/login` right after showed the server egg count **12 → 11** (the old `hatch-egg` code removed the egg before the roster check and returned 400 without saving, so the lost egg stayed in memory and would persist on the next save; the panel also kept showing 12 because the client did not refresh after an error).
- Fix (pass 12): the hatch rule is now the pure function `hatchEgg(character)` in `workers/depths-room/game.js` with one `TAME_SLOTS = 4` constant (also used by `applyPveVictory`); it checks the roster **before** spending the egg and returns `item_not_owned` / `tame_roster_full`. The chest hides the Hatch button when the roster is full and shows "Tame roster is full. The egg stays safe in your bag until a slot is free."; the error message for `tame_roster_full` is explicit; a failed vault action re-reads the server state (no stale counts).
- Verified live: `BuffyHour1` (4 Tames, 20 eggs) `POST /vault hatch-egg` → HTTP 400 `tame_roster_full`, eggs 20 → 20 after (checked again after the follow-up deploy); `BuffyFresh1` chest on the new bundle shows the note, no Hatch button, `Tames (4/4)`, `Husk Egg x12` (the earlier 11 was memory-only; a worker restart had reloaded the saved 12). On the local worker: `EconHero` (3 Tames, 5 eggs) hatch succeeded → HTTP 200, eggs 5 → 4, Tames 3 → 4, event "The Hollow Husk Egg hatches into a Baby Hollow Husk Tame!" (new Tame at hero level 5), persisted. Guard tests: `workers/depths-room/tames.test.js`.

## 8. Other findings this hour

- **F35 (P2) — no penalty for defeat, full restore on respawn.** Run 1: defeat on Depth 7 Rift Chimera at PP 0 → respawn at the floor entrance with full HP/PP (hero kept XP, loot and gold), then won. With Hour 3's Depth 10 boss (8 attempts) this makes every fight a zerg: retry until variance wins. Decide if that is intended ("friendly" DRAFT rule); otherwise add a small cost (gold or herb) or require leaving the floor.
- **F36 (P2) — level-up fully restores HP/PP.** Four level-ups in the run each restored PP to full; this is a large, invisible PP refill (PP economy otherwise only Ether Drops). Worth showing in the level-up text and deciding if PP should only refill partially (Hour 3 recommended PP refill on room clear/descend).
- **F37 (P2) — Rift Chimera (Depth 7 regular enemy) is a long grind.** 32/17 rounds in run 2 and 48/5 rounds in run 1 at Lv 5; run 1's 48-round fight consumed 33 herbs and 2 Ether Drops (the Depth 7 floor total in run 2 was 34 herbs over 14 fights). Its HP/def scaling at Depth 7 is out of line with the rest of the floor (most fights 1–6 rounds).
- **F38 (P2) — one-time quest prompts don't change after completion.** Produce prompt still reads "bring 1 Iron Shard (12 gold)" after the quest is done; interacting gives the "already done" hint. Show "done" in the prompt/tag.
- **F39 (P2) — shop gear duplicates / equip message.** Buying a gear item already equipped still charges gold and says "Equipped …". Disable the button with "(equipped)" when the same item is in the slot.
- **F6/F7 (from Hour 1) still open.** Healing Herb description in story data still says "Restores 20 HP." while the Depths engine heals 40 (`battleItemPower`); gear HP (+12 Sun Charm) applies in battle max HP but not on the character sheet/Home Base HUD (sheet shows 229/229, battle max is 241). Not changed this hour.
- Bot notes (local run only): run 1 failed once with `door move failed 3 -> 4` on Depth 2 room 3→4 and then crossed fine on retry (bot navigation flake, F30 family); the local `EconHero` run also showed a 30-second `walkNear` fallback loop on Depth 7. No server bug.

## 9. Ranked ideas after Hour 4 (changes to the Hour 1 list)

1. **Per-hero floor progress (F31, P0)** — the single biggest blocker for new players: without it, new heroes get an empty dungeon and zero economy until the frontier.
2. **Cap / reprice the forge (F32)** + add gold sinks: **sell items for value**, repeatable quests, more gear tiers/consumables. Otherwise 2,000+ gold at Depth 8 buys +30 ATK.
3. **Gear comparison & return-to-bag on equip (F33)**; make drop gear sidegrades or better in one stat; disable "buy" for already-equipped items (F39).
4. **PP economy + herb balance (F36, F37, Hour 3 item 2):** +10–15% PP on room clear or descend; check Rift Chimera HP/def at Depth 7; consider herb heal 40 → 30 or price 5 → 8.
5. **Defeat rule (F35)** — confirm with Smokey whether free full-heal retries are intended.
6. Small: quest prompt done state (F38), F6/F7 item text and sheet max HP, bot nav flakes (F30).

## 10. Golden Sun comparison — economy rows updated

| System | Golden Sun | Legend of Promise today | Opportunity |
| --- | --- | --- | --- |
| Shops | Shops buy and sell gear and items; item value is real money | Shops sell 4 gear pieces + herbs only; **no selling**; loot value is never paid (except 3 one-time quests) | Sell loot at value (or 60–80% of value); repeatable turn-ins |
| Gold sinks | Expensive artifacts, forging, inns | Forge is uncapped linear ATK (gold → power without limit); everything else costs 206 gold | Cap forge tiers; add priced consumables/gear tiers |
| PP economy | PP refills at inns/springs; walking restores a little | Only level-up (full) and Ether Drops; no rest between rooms/floors | PP refill on clear/descend; an inn at Home Base |
| Item pricing | Herbs are cheap but capped by bag space | Herb 5 gold heals 40 HP; Depth 7 fight used 34 herbs | Rebalance herb price/heal or make PP the sustain |
| Difficulty retries | Losing a boss sends you back to town, full heal, no cost, but you walk back | Free respawn at the floor entrance with full HP/PP; boss retried 8 times | Keep friendly, add a small cost or a "recommended level" hint |
| Drops | Unique gear with effects | Drops are shop-tier or worse, zero sell value, silent replace | Sidegrade gear with effects; warn before replace |

## 11. Fixes in pass 12 (DRAFT)

- `workers/depths-room/index.js` + `game.js`: hatch rule extracted to pure `hatchEgg(char)` with `TAME_SLOTS = 4`, checks the roster before removing the egg (F5); new `workers/depths-room/tames.test.js`.
- `src/play/home-base.js`: chest hides the Hatch button and shows the roster-full note when the roster is full (single `TAME_SLOTS` constant on the client too); explicit `tame_roster_full` message; failed vault actions re-read server state (no stale counts); `solidTown` delegates to `layouts.js townSolidAt`; imports vendor positions from `layouts.js`.
- `src/play/layouts.js`: `marketFront` → tile (15, 10), `forgeFront` → tile (22, 10) (F34); `TOWN_WELL_BLOCK`, `TOWN_STALL_BLOCKS`, `TOWN_VENDOR_POS` (smith sprite (1440, 608)) and `townSolidAt` are the single owner; new guard `src/play/home-base-reach.test.js` (2 px flood fill + vendor tiles free).
- `workers/depths-room/advance.mjs`: per-fight economy record (gold/EXP/drops/items/level/PP) and chest gold in the report dump; `ppAfter`/`hpAfter` now read the settled character (`economy.after`).
- `package.json`: test script runs the two new guard files.

## 12. Checks run this hour and what was verified

- Worker deployed once: `9c105304-10e9-4c34-8319-c437bca5272b` (first pass), then `1942fe10-b85f-4a27-97b7-080566f81334` after the follow-up (pure `hatchEgg`, tests). Pages deployed once, then again after the follow-up: bundle `index-CmGDgzJs.js` (deployment `c267a447`; the earlier bundle `index-Dq7L_7I2.js` was deployment `e48f0e86`).
- Live: `BuffyHour4` new hero run (report `out/hour4-run.json`); Home Base browser walk + chest/vault/equip/hatch/forge/shop/quests (screenshots listed in §7); `BuffyHour1` hatch-egg with full roster kept its 20 eggs (before and after the follow-up deploy); local `EconHero2` hatch success. After the follow-up deploy, on the live bundle: Home Base opens, town walking collision works, walking up into the house enters it, the chest prompt works, the panel shows the new note, no Hatch button and `Husk Egg x12`.
- Local fresh-state runs to Depth 8 (`out/hour4-econ-run.json`, `out/hour4-econ-run2.json`).
- `npm test`: **37/37 pass** (previous 32 + 2 Home Base reach checks + 3 hatch rule tests), exit 0; `npm run typecheck` exit 0; `npm run build` exit 0; `node workers/depths-room/check-reach.mjs` local fresh 1–50: 0 issues; live stored 1–20: 0 issues.
- Local fresh-state smoke: **SMOKE_PASS 112 checks** on the second attempt and again on a fresh state after the follow-up changes. The first attempt failed in the smoke helper's own `goToRoom` (`smoke.mjs:324`, called from `main` line 527) before any check reported a failure — the known flaky smoke ladder walk (F30 / Hour 1 item 18), not a check failure.

## 13. What I could not verify this hour

- A new live hero actually fighting a boss on a fresh floor (floors 1–8 were already cleared live; the fresh-floor fights were done on the local worker with the same code).
- F31 fix behaviour — not implemented (design choice needed first).
- Race/edge cases of the hatch button when two tabs are open; PvP; mobile viewport; the story-mode item table (F6/F7) unchanged.
- The local bot runs' drop counts are one random sample each; drop rates quoted are the configured rolls (18% egg, 16% gear, 6% Tame join), not measured rates.
- Post-refactor live browser check did not re-run the forge/shop/quest clicks or the smith walk; those were verified live before the follow-up refactor and the same coordinates/reach are now asserted by `src/play/home-base-reach.test.js`.
- A dedicated smoke check for hatch-egg is not in `smoke.mjs` (its bots have no 4-Tame roster); the rule is covered by `workers/depths-room/tames.test.js` and the two live API checks on `BuffyHour1`.

## 14. Hour 5 plan (PvP hour; unchanged from Hour 1 §6 plus carry-overs)

- Two heroes, level bracket test, pause test, disconnect test, rewards rematch (plan as written).
- Carry-overs for a later build hour: F31 per-hero floors (needs Smokey), F32 forge cap, F33 gear compare, F35 defeat rule decision, F36 PP refill, F37 Rift Chimera scaling, F38/F39 small UI fixes, F6/F7 item text/max HP.
