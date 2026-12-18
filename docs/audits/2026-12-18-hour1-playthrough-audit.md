# Legend of Promise — Hour 1 play-through audit (DRAFT)

- Date: 2026-12-18. Session: **Hour 1 of 10**.
- Status: **DRAFT**. Needs JaySmokey's approval before any of the ideas below become work.
- Scope: play the game live, audit it, compare it with Golden Sun, list ways to improve.
- Live links used: `https://legend-of-promise.pages.dev/play` (story) and `https://legend-of-promise.pages.dev` → `/api/lop/depths/*` (Depths).
- Screenshots are in `out/hour1-story-*.png` (untracked, not committed).
- Code shipped this hour: the Depths floor softlock fix (pass 6, deployed; pass 8 cleanup and check tool, DRAFT). Everything else here is a finding or an idea.

## 1. What I played and what happened

### 1.1 Story mode (live site, desktop browser, new save)

I clicked **NEW** and played with mouse and keyboard until the story ran out of content.

| Step | Result |
| --- | --- |
| Opening | Intro lines, loaf item added, hero lands in **Forest Encampment**. |
| Camp NPCs | Talked to Cook and the Elder. Both show `[Draft placeholder — … dialogue pending.]`. (`out/hour1-story-camp.png`, `out/hour1-story-camp2.png`) |
| Promise #001 | No Gran, Wren, Elder Maud, Tobin, Pip or Sella on any map; no spring hotspot. The quest cannot be started. |
| South path | The exit only fires inside a band narrower than the painted path. At x≈1024, y≈1269 nothing happened until I moved ~20 px left. |
| L4-8 | Map title is **"Dungeon 42 (draft name)"**. Hollow Husk encounter at ~765,470 starts the story battle. (`out/hour1-story-l4-8.png`) |
| First battle | Menus: ATTACK / SKILL / ITEM / DEFEND / END TURN / RUN, 0:24 timer. SKILL has LISTEN (0 PP, no effect I could see) and SEED SPARK (3 PP, damage). Won on round 2. LV 2, HP 70, Miri 50, Dry Husk added, +6 EXP. (`out/hour1-story-battle.png`) |
| After battle | Hero is teleported back to camp (950,1120), not back to the fight spot. Toast: "Husk defeated. Dry Husk added." (`out/hour1-story-after-battle.png`) |
| L4-6 → L4-5 | "Forest Path L4-6" needs click-to-move around the pond; keyboard walking gets stuck on foliage. In "Mage Ambush Clearing" the mage is a **cutscene only** ("the mage falls"), no battle. Portal opens. (`out/hour1-story-l4-6*.png`, `out/hour1-story-l4-5.png`, `out/hour1-story-mage.png`, `out/hour1-story-portal.png`) |
| D4-5 | "Shadow Mage Ambush Clearing" (dark world). **Objective and Journal still say** "The portal is open. Walk through the portal…". (`out/hour1-story-dark.png`, `out/hour1-story-journal.png`) |
| D4-5 → D4-8 | Walked east: D4-6, D4-7, D4-8 "Dark South Forest — Blood River & Ruined Meadery". No encounters on the way. (`out/hour1-story-d4-6*.png`, `out/hour1-story-d4-7.png`, `out/hour1-story-d4-8.png`) |
| D4-8 NPC | "Cursed Honeywharf Brewer" shows design notes: "Brewer endlessly stirs an empty barrel…", "Quest draft \"mead-for-the-dead-draft\"…". (`out/hour1-story-d4-8-npc.png`) |
| D4-8 chest | Shows "Chest (draft) — roll once per save from seed 44808… Opening/claim is still a draft until Bogey item IDs are confirmed." Not opened. |
| Save | Journal → Save journey → toast "Journey saved." Works. |

The story had **one** real battle in the whole run. After that, no encounters. Dark-world maps had no fights, no chest opening, no quest step.

### 1.2 Depths (live server, new hero `BuffyHour1`, Aldric)

Room numbers here are 1-based (room 1 = first room, roomIndex 0).

I drove a real WebSocket client (`workers/depths-room/advance.mjs`) on the live server.

- Cleared depths 1–4, reached **depth 5, room 2** (its second room), LV 3, HP 110/173, PP 12/74, gold 437, 21 kills.
- Inventory at the stop: 9 Healing Herb, 2 Ether Drop, 5 Tame Egg (husk), 11 Iron Shard, 2 Depth Crystal, 1 Sun Coin, Bark Armor, Spark Trinket, Wind Boots.
- The bot stopped on depth 5 because **Ember Wisp `d5-e4` @384,432 was behind a prop**, 194 px from the nearest reachable hero cell (interact range is 110). Enemies left alive block the chest and the ladder, so the floor could not be cleared and progress stopped at depth 5.
- A reachability scan of the live floors then found the same class of block on **depths 5, 6, 7 and 8** (the same bug also existed on fresh depth 22); depth 7 room 3 was fully sealed (no west→east path). Floors 9–20 were clean by that scan.
- One transient bot path retry on depth 2; no server errors.

## 2. Fixed this hour: Depths floor softlocks (DRAFT pass 6, deployed; pass 8 cleanup)

Pass 6 is commit `6858791` on `freebuff/fe0b8aa3cc2828934fb2c728` (synced to `main` as `69030e9`, Worker version `2edc9343-2748-4580-8bee-4b19bcefe8a3`). Pass 8 (below) shares the walk model, fixes the check tool, removes dead code, and is deployed as Worker version `e4268a06-94ed-4bd3-a4af-0545a0dca098`.

- `reachableCellsForRoom(floor, roomIndex)` in `workers/depths-room/game.js` is the single walk model: solids + pillars, `HERO_RADIUS` 12, 4px grid, seeded from the room entry (room 1) or the west door edge (other rooms). Both the repair and the check tool use it.
- `repairFloorReachability(floor)` runs in `generateFloor` and on stored floors in `getFloor` (`workers/depths-room/index.js`). It drops the lowest layout prop (never one within 54 px of the chest or ladder) until the entry connects to the east door and the chest/ladder can be used. Living enemies out of reach move to the nearest reachable cell (clear of other enemies, chest and ladder when possible; a second pass drops that spacing). Guards stop after 8 drops per door and 6 per chest/ladder, so it is best effort; it found nothing left to fix on fresh floors 1–50 or live floors 1–20.
- Stored floors keep progress: dead enemies stay dead, chest and ladder state stay.
- Layout solids are cloned in `generateFloor`, so repair never edits shared `FLOOR_LAYOUTS`. The unused `pruneRoomSolids` helper is removed.
- Check tool: `node workers/depths-room/check-reach.mjs https://legend-of-promise.pages.dev` (DRAFT).

Checks I ran:

| Check | Result |
| --- | --- |
| Fresh floors 1–50 (walk model incl. pillars): reachability, determinism, repair idempotency, shared layout untouched | 0 issues |
| Old floors 1–50 (before pass 6) audited with the new check | Flags exactly depths 5, 6, 7, 8, 22 |
| Old floors 2, 5, 7, 22 repaired with simulated progress | 0 issues after; dead enemy, chest and ladder kept; second repair returns false |
| Local smoke test on a fresh local worker | `SMOKE_PASS 112 checks` on the passing run. Two earlier runs stopped at the smoke's own timing-sensitive check `reached locked ladder approach (151px)`; the game code and floor 1–2 data were byte-identical between runs. The smoke walk needs hardening (Hour 2 idea). |
| Live floors 1–20 after deploy | 0 issues |
| Live depth 5 after repair | Wisp moved to 190,432; the 3 enemies already killed stayed dead |
| Live depth 7 | Room 3 connected again; all 14 enemies reachable |
| Live play after deploy | Depth 5 cleared (chest + ladder), depth 6: 5 of 11 killed, LV 4, deepest 6 |

After deploy I resumed the live bot. It cleared depth 5 (all 11 monsters, chest opened, ladder used) and killed 5 of 11 monsters on depth 6 before the bot stopped: it had walked into the top-left nook of depth 6 room 2 at (177,88) where the 13px server step cannot enter the 10px gap between two props. The hero is not trapped there (right, down, left gets out; I moved it to 502,270 with the live socket), but left and down do nothing there. Hero at the end: depth 6, LV 4, deepest depth 6, 37 kills.

## 3. Verified findings

Evidence type: **Play** = I saw it happen live. **Code** = read in the repo. **API** = live server response. **Sim** = calculation, not played.

### 3.1 P0 — blocks play or breaks trust

| # | Finding | Evidence |
| --- | --- | --- |
| F1 | **Depths softlocks on floors 5, 6, 7, 8 and 22** (unreachable spawns; sealed room on depth 7). Blocked live play at depth 5. | Play, API, Code — **fixed in pass 6 / 8** |
| F2 | **Promise #001 cannot be started.** Gran, Wren, Elder Maud, Tobin, Pip, Sella exist in data/handlers but are placed on no map; no spring hotspot. The Journal shows the quest, the world has no way to do it. | Play, Code |
| F3 | **Draft and design text is shown to players:** camp NPC placeholders, "Dungeon 42 (draft name)", dark-world NPC design notes + "mead-for-the-dead-draft", chest seed/loot-table text, "Shadow Dungeon 42 (draft name)". | Play |
| F4 | **The mage "boss" is a cutscene** (no battle), and after the first Hollow Husk there are no more fights in the story. | Play, Code |
| F5 | **Hatch egg loses the egg when the Tame roster is full (4).** `hatch-egg` removes the egg, then returns `tame_roster_full`. | Code |

### 3.2 P1 — works, but wrong or confusing

| # | Finding | Evidence |
| --- | --- | --- |
| F6 | **Any loot item can be eaten as a 30 HP heal in a Depths battle.** Server `battleItemKind` treats anything not named smoke/bomb/flee/escape or ether/mana/dew/tonic/elixir as `heal`, and `battleItemPower` gives 30 HP to all of those (Healing Herb is 40). Gear, eggs, Depth Crystals, Iron Shards and Sun Coin all show up as 30 HP heals in the ITEM menu. | Code, inventory from Play |
| F7 | **Gear HP/PP bonus is not kept outside battle.** Battle max HP/PP = base + gear, but after a win / level-up / respawn HP and PP are clamped to the base max. A geared hero starts each fight below the shown max; the bonus never lasts outside battle. | Code |
| F8 | **Boss warning never shows.** `floorHint` looks for `f.enemies`, but the client floor comes from `floorShell`, which has no enemies list; `bossId` is there but unused. Depth 10 and 20 have bosses. | Code, API |
| F9 | **Djinn and Tames are shallow.** Every hero has 1 Djinn, so cost-2 Tame Bursts can never be used. Tames never act in server battles (the battle cards show Tame HP/PP for the hero's own Tame, not a fighter). Djinn state does not carry between battles. | Code |
| F10 | **Monsters only use `skills[0]`.** Second skills exist in data and never fire. | Code |
| F11 | **Opened chest is still a button.** Server answers `chest_empty`, which the client has no message for; label stays "Chest (opened)". | Code |
| F12 | **First Husk win teleports the hero to camp**, not to the fight spot on L4-8. | Play |
| F13 | **Dark world objective and journal are stale** ("Cross to the dark world." / "The portal is open…"). | Play |
| F14 | **Story battle and Depths battle are two different games.** Story: hard-coded Hollow Husk, fixed order, RUN 100%, herb heals 20 (Depths 40), LISTEN does nothing, no Tame, `src/play/engine/battle.js` unused by story. | Play, Code |
| F15 | **Depth 20 boss looks like a wall for a solo LV 10 hero** (boss 574 HP / 78 ATK / 55 DEF vs LV 10 Aldric 271 HP / 42 DEF). Not played yet — flag for Hour 3. | Sim |
| F16 | **Depth 4 and depth 36+ fall back to a 3-room layout** (depth 4: 3 rooms, 6 enemies; depth 36: 3 rooms, 12 enemies) between 5-room floors. | API |
| F17 | **Floor NPCs (Orin @10, Tamsin @20, every 5 floors) have no interact handler** in `handleInteract` — decorative. | Code, API |
| F18 | **Turn-order sort calls `rand()` inside the comparator** (biased order), and the order is not shown to the player. | Code |
| F19 | **Timer "Time up" leaves action buttons active.** | Code |
| F20 | **PvP fairness:** pause is shared (one player pauses both), and there is no level bracket (a LV 1 hero can be challenged by LV 8). Needs Smokey's ruling. | Code |
| F21 | **No gold sink seen.** Gold reached 437 by depth 5, gear came from loot; I did not find a shop/forge in the Depths UI I used. (Home Base menu not audited this hour.) | Play |
| F22 | **Navigation friction on tile maps.** At L4-6 the spawn sits below the pond and straight-up walking jams on foliage with no path cue; click-to-move is needed. The camp exit band is narrower than the painted path. | Play |
| F23 | **13px movement step vs 10px prop gaps.** On depth 6 room 2 the hero can stand at (177,88) where left and down are both refused (one 13px step lands inside a prop) until right is pressed. Not a hard trap, but controls feel broken in that nook; the bot helper stalled there too. Gaps between props are 10px wide in several rooms. | Play, Code |

### 3.3 What already works well

- Story: opening flow, map transitions, portal, click-to-move pathfinding, Journal and Save journey, quest log UI, dialogue box.
- Battle presentation: arena art, hero/Tame cards, HP/PP/EXP bars, timer pausing inside submenus, round log, level-up and loot feedback.
- Depths: 5-room floors, 6-enemy Bell Choir pack fight works, visible monsters, level-ups, loot/gold, chest unlock on clear, floor repair keeps progress, PvP one-winner rules and loot/XP transfer (smoke).
- Live server was stable all session through the Pages proxy.

## 4. Golden Sun comparison

Golden Sun (GBA, 2001) is the reference point. Research notes: `docs/research/2026-12-17-reference-games-firecrawl.md` (pass 1) and the Golden Sun pass done for this hour.

| System | Golden Sun | Legend of Promise today | Opportunity |
| --- | --- | --- | --- |
| Djinn | 28 total (7 per element), up to 7 per hero; set Djinn give stat boosts and can change class; unleash puts one on standby; standby fuels summons and drops its stat boost until it recovers | 1 Djinn per hero, no stat/class effect, state resets each fight | Make set Djinn give a small bonus + one unleash skill; give a 2nd Djinn by ~depth 5 so cost-2 Bursts exist |
| Summons / Tames | Summons are a second resource: standby Djinn are spent for big damage, then recover over turns | Tames are cosmetic in server battles; 5 eggs in inventory by depth 5 with no battle use | Let Tames act (attack / guard / boost) or turn them into equipment-style companions |
| PP economy | Walking, inns, Psy Crystals/Psynergy Stones restore PP; one PP pool serves Psynergy and Djinn | PP does not refill between fights; Ether Drop is the only refill; 12/74 PP at depth 5 | Refill 10–20% PP on room clear or floor descend; show it in the clear toast |
| Field Psynergy | Skills used on the map (move, freeze, grow, reveal) to solve rooms | Skills are battle only | Seed Spark grows a vine bridge / opens a gate; Listen reveals a hidden chest or enemy intent |
| Turn order | Agility-based, shown in a strip | Server speed + jitter, hidden, biased sort | Fix the sort; show an order strip |
| Targeting | Famous retargeting flaw (originals); fixed in Dark Dawn | Server retargets to first living foe; story uses a separate rule | Keep server retarget; apply the same in story |
| Battle QoL | Skippable animations, text speed, save anywhere | Story battle is fast; Depths timer; no fast-forward toggle; timeout leaves buttons live | Lock input on time-up; add a 2x text/animation switch |
| Dungeons | Hand-built rooms, one idea per room, puzzle markers, reset on re-entry | Generated 5-room floors, 3 layouts, visible enemies (like modern indies), layout fallback at depth 4 / 36+ | One room theme per floor with a visible landmark; add deep-floor layouts; room progress dots |
| Difficulty | Gentle early, one late spike | Story is 1 easy fight; Depths scales to 20; depth 10/20 bosses untested by play | Playtest bosses, add a retry hint / escape, show boss warning and HP bar |
| Encounter design | Random encounters with high rate (a common complaint) | Visible enemies + packs in Depths (better); two scripted fights in the story | Keep visible enemies; add respawning patrol rooms for optional grinding |
| Save | Save anywhere, clear continue | Depths auto-save; story manual Journal save works | Auto-save on map change + "saved 1 min ago" in Journal |
| Party | 4 heroes with different elements | 1 hero + 1 story Tame; 6 hero classes in Depths | Let Tames fill the second party slot in battle |

## 5. Ranked improvement list (new from Hour 1; the 2026-12-17 list stays valid)

Size: **S** = one or two files, **M** = a panel or a small server change, **L** = new content or a rule change needing a plan.

1. **Close the story demo gap** (S–M) — place Gran/Wren/Elder Maud/Tobin + spring and wire Promise #001, or hide it; replace the 5 camp placeholder lines and the draft chest/NPC text; screen out "draft" on any title. Closes F2, F3.
2. **Make the mage a real boss fight** and let the story use the real battle rules (Tame, LISTEN reveals weakness, herb 20/40, RUN rules), return the hero to the fight spot after a win, and advance objective + journal in the dark world. Closes F4, F12, F13, F14.
3. **One item table, hand-written whitelist for battle items.** Only consumables appear in ITEM; gear/eggs/quest items cannot be eaten; Healing Herb = 40 everywhere. Closes F6.
4. **Gear HP/PP applies to real max HP/PP** (or is shown as a shield/bonus, not a wound). Closes F7.
5. **Boss floors:** use `bossId` for a warning on the floor entry and in the room, boss HP bar, "boss is near" hint; run a real depth-10 and depth-20 boss test and tune. Closes F8, F15.
6. **Djinn / Tame depth:** set-state bonus + unleash, a 2nd Djinn by depth 5, Tame actions in battle, show Tame role on the card. Closes F9, Golden Sun row 1–2.
7. **Monster AI uses all skills; add a "Scan/Analyze" (or LISTEN) that reveals role + weakest element after one use.** Closes F10, F14.
8. **PP recovery on room clear / floor descend** (10–20%) + toast. Golden Sun PP row.
9. **Turn order strip + fix sort comparator bias.** Closes F18.
10. **Room polish:** room progress dots, cleared mark, opened chest not a button, `chest_empty`/`door_locked` messages, meaningful floor names (no L4-6 codes). Closes F11, F17 partly, polish.
11. **Depth 4 and 36+ layouts:** add a 4th layout family for the deep floors so 3-room fallback is not the default; keep 5 rooms on every 5th floor. Closes F16.
12. **Field skills in Depths rooms:** Seed Spark grows a bridge over a river, Listen reveals a hidden chest. Golden Sun field Psynergy row.
13. **Map navigation cues:** spawn facing the trail, painted path decal from spawn, widen the camp exit band to the whole path width. Closes F22.
14. **Hatch guard:** check roster room before removing the egg; message "Tame roster full (4/4)". Closes F5.
15. **PvP fairness:** level bracket ±2 (or opt-in open), each player pauses only their own timer, cap pauses. Closes F20 — needs Smokey.
16. **Timer time-up state:** lock buttons, show "Time up — turn passed". Closes F19.
17. **Gold sink:** Home Base shop/forge for gear upgrades. Closes F21, Golden Sun shop row.
18. **Harden the smoke ladder walk** (test helper) so the Hour 2 regression is stable.
19. **Movement vs narrow gaps:** keep prop gaps ≥ 28px in layouts and repair, or try a half-step slide when a full 13px step is blocked. Closes F23.
20. **Bot helper (`advance.mjs`):** align 13px ticks to waypoints, and re-test the depth 6 room 2 top pocket so Hour 3 can reach the depth 10 boss.

## 6. Hours 2–10 plan

I cannot schedule or wake up on my own. Each hour starts when you send a message here (for example "hour 2"); the prompts can be short. Every hour uses the same loop: play live → run checks → write findings in this file under a new section → fix at most one blocking bug → run the auditor once → DRAFT commit.

| Hour | Focus | Concrete steps |
| --- | --- | --- |
| 1 ✅ | Full play-through, softlock fix, Golden Sun compare | This report; pass 6 deployed |
| 2 | Early-game tutorial audit + story fixes if approved | Fresh save, first 10 minutes: new player view of camp, first fight, objective clarity. Re-run smoke + `check-reach.mjs`. Fix item 1 (Promise #001 / placeholder / draft text) if Smokey approves |
| 3 | Depths depths 5→13 run, depth 10 boss | Continue `BuffyHour1` or new hero; record the boss fight (HP/PP/items), difficulty, lock-out, depth 10/20 tune notes. Closes F15 evidence |
| 4 | Economy & inventory audit | New hero to depth 8; log every drop, gold, PP use, egg/gear behaviour; open the Home Base hatch/shop UI in the browser (not audited Hour 1) |
| 5 | PvP hour | Two heroes, bracket test, pause test, disconnect test, rewards rematch |
| 6 | Input & layout hour | Narrow/mobile viewport, keyboard-only run, click-to-move vs keys, map readability |
| 7 | Story content & save hour | Dark-world quests, chest claim, save/load, continue-after-return |
| 8 | Build hour | Implement the top approved items (suggested: 3, 4, 5, 9, 10, 14) |
| 9 | Regression hour | Smoke 112, `check-reach.mjs`, fresh hero bot 1→10, story speedrun, live floors 1–20 |
| 10 | Final audit | Golden Sun scorecard, re-rank all ideas, final report + what I could not verify |

Ready-to-run commands for each hour:

```
# floor reachability (fresh 1-50 + live stored 1-20)
node workers/depths-room/check-reach.mjs https://legend-of-promise.pages.dev

# Depths bot on live (new hero needs the --new form, see advance.mjs line 2)
node workers/depths-room/advance.mjs https://legend-of-promise.pages.dev <tokenFile> 15

# local smoke on a fresh worker (about 2 minutes, ~100 s)
rm -rf .wrangler/depths-state-smoke
npx -y wrangler@4.175.0 dev -c workers/depths-room/wrangler.toml --local --port 8787 --persist-to .wrangler/depths-state-smoke
node workers/depths-room/smoke.mjs http://127.0.0.1:8787
```

## 7. What I could not verify this hour

- Depth 10 and depth 20 boss fights by play (hero stopped on depth 6 room 2; depth 5 is now proven clearable, depth 6 has 6 of 11 monsters left).
- Depths Home Base UI (hatch, shop, forge, quest board) — I used the live WebSocket protocol and the floor API only.
- PvP with two human players, disconnect/reconnect, mobile and touch controls, audio/music.
- Story content past D4-8 (none exists yet) and auto-save behaviour.
- Live smoke on the exact production worker bundle (local wrangler dev only; live floors 1–20 API scan passed on production).
