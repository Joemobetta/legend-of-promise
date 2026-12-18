# Legend of Promise — Hour 7 story content & save audit (DRAFT)

Date: 2026-12-18. Scope: Hour 7 of the plan in `docs/audits/2026-12-18-hour1-playthrough-audit.md` §6 — dark-world quests, chest claim, save/load, continue-after-return, plus the story-mode small-viewport check left from Hour 6. Pass 15 (DRAFT). Builds on the Hour 1–6 reports.

## 1. Result in one paragraph

I played the whole story slice on live from a fresh save on desktop (opening, Promise #001, the mage event, the portal, the dark world, every dark chest and NPC), checked save/load and continue-after-return at each step, and audited story mode at 360×640 with touch. **Four defects came out of the audit and are fixed live (F61–F64), and the dark-world quest step and chest claim now exist (F63).** A new player had **no save at all after the opening** and the quest steps (promise start, spring water, oven ash, Maud's answer) were never autosaved, so closing the tab lost all progress and LOAD said "No saved journey yet." (F61). Crossing the portal or any other map change was not saved either: after stepping into the dark world the save still pointed at the light-world mage clearing, and a reload put the hero back there (F62). The dark world had **no quest step, no encounters and no claimable chest**: all 5 dark chests said "Its lid will not move yet", the objective stayed "Explore the dark world." forever, and the Journal still said "Dark portal ACTIVE — Cross to the dark world." while the hero stood in the dark world (F63). Battle defeat and escape did not save (F64). After pass 15: the opening, every Promise #001 step, the mage event, every map change (doors, exits, tile edges, portal, fast travel) and every battle outcome autosave; the Ruined Meadery chest in D4-8 opens once for a Hollow Husk Egg, sets `dark_chest_claimed`, and moves the objective and Journal through three stages (dark world → chest open, return to the light → "DARK WORLD — DONE"); the other 8 chests stay locked. Verified live on bundle `index-DllcDREQ.js`: reload → LOAD after the opening restores the camp; each quest step is in the save; after the portal the save is D4-5 (700,590) and LOAD restores the dark world; the chest claim, the empty-chest line, the locked D4-9 chest, the return to the light world and Journal → Return to title → LOAD all pass; mobile 360×640 title, opening, HUD, Journal, Items and dialogue choices fit and work by touch. `npm test` 39/39 (2 new tests), typecheck and build pass; Pages deployment `0f3de03b`; worker unchanged (`23f1ff50`).

## 2. What I ran

| Run | Where / viewport | Result |
| --- | --- | --- |
| Fresh-save story audit (before pass 15): NEW, opening, reload, LOAD | live, 1024×768 | After opening: `hasSave` false, save null; reload → LOAD button empty, panel "LOAD — No saved journey yet." (F61) |
| Promise #001 full chain: Gran → Wren (choice) → spring → Tobin → Maud → Wren turn-in | live, 1024×768 | All dialogue, checklist ticks, items and toasts work; `hasSave` stayed false through promise start, spring water, oven ash and Maud's answer; first save appeared only at "Promise #001 kept." (F61) |
| Mage event → portal → dark world → reload → LOAD | live, 1024×768 | Mage event saves L4-5 (760,620) with `portal_open`; after crossing, save still L4-5; reload → LOAD returned to L4-5 (F62) |
| Dark world D4-5…D4-12: objective, Journal, chests, NPCs, encounters | live, 1024×768 | Objective "Explore the dark world."; Journal "Dark portal ACTIVE — Cross to the dark world."; D4-8 chest "bound with iron rings… lid will not move yet"; brewer lines clean; all 5 dark chests locked; no encounters on any dark map (F63) |
| Journal Save journey → Return to title → LOAD; reload → LOAD | live, 1024×768 | "Journey saved."; title LOAD enabled; LOAD restores map, x/y, flags and items ("Journey loaded.") |
| Story mode on a phone | live, 360×640 touch | Title 7 buttons visible; opening box 340×82, text 15 px; HUD party 156×80, quest 182×102, mobile bar 224×54, D-pad 148×148, Act 64×64; Journal panel 277 px tall with 44 px buttons; Items panel fits; Wren choices 306×45 each; touch Talk works; screenshots `out/hour7-10…15` |
| After pass 15: fresh save → opening → reload → LOAD | live, 1024×768 | Save written at opening (`opening_done`, loaf); title LOAD enabled; LOAD restores camp (950,1120), loaf, delivery objective |
| After pass 15: Promise #001 chain with save checks at each step | live, 1024×768 | Save flags: `promise_001_started` → `got_spring_water` (+ spring-water) → `got_oven_ash` (+ oven-ash) → `asked_maud` → `promise_001_done` |
| After pass 15: mage → portal → reload → LOAD | live, 1024×768 | After crossing: save map D4-5 (700,590); reload → LOAD restores D4-5 with all flags |
| After pass 15: Journal in dark world before claim | live, 1024×768 | "Dark portal CROSSED — You crossed into the dark world. The way back is the portal in the Shadow Mage clearing." |
| After pass 15: D4-8 chest claim | live, 1024×768 | Prompt "Inspect chest"; lines "The iron rings give way. Inside lies a Hollow Husk Egg, still warm." / "You take the Hollow Husk Egg."; flag `dark_chest_claimed`; item `hollow-husk-egg x1`; toast "Hollow Husk Egg added to Items."; objective "DARK WORLD — The ruined meadery chest is open. — Return through the portal to the light world."; Journal adds "The Ruined Meadery ACTIVE"; save updated; second use → "The chest is empty now."; screenshots `out/hour7-20`, `hour7-21` |
| After pass 15: reload → LOAD after claim | live, 1024×768 | Restores D4-8 (656,360), `dark_chest_claimed`, Hollow Husk Egg, chest-open objective |
| After pass 15: D4-9 chest; portal back to light world; Journal; Return to title → LOAD | live, 1024×768 | D4-9 chest still locked; back in L4-5: objective "DARK WORLD — DONE — You brought the meadery find back to the light."; Journal "The Ruined Meadery DONE"; LOAD restores L4-5 (700,590) with all flags and items; screenshots `out/hour7-22` |
| After pass 15: phone fresh save, reload → LOAD, dark chest claim by touch, Journal | live, 360×640 touch | Autosave after opening; LOAD restores camp; tapping the prompt opens the chest; objective and Journal update; Journal panel 496 px tall fits with 44 px buttons; screenshots `out/hour7-23`, `hour7-24` |

## 3. Findings and fixes

| ID | Pri | Area | Before | Fix | After (live) |
| --- | --- | --- | --- | --- | --- |
| F61 | P1 | Save / continue | New journey had no save after the opening; promise start, spring water, oven ash and Maud's answer were never autosaved. Closing the tab lost everything; LOAD said "No saved journey yet." | `saveNow()` after the opening, Wren's promise start, spring water, Tobin's ash and Maud's answer (promise kept, mage event and battle win already saved) | Save exists after the opening and after each step with the matching flags and items; reload → LOAD restores the camp and the current step |
| F62 | P2 | Save / continue | Portal crossing, doors and exits did not autosave; after crossing to D4-5 the save still held L4-5 (760,620); reload → LOAD put the hero back in the light world | `changeMap()` autosaves at the end (covers doors, exits, tile edges, portal, fast travel) | After crossing: save map D4-5 (700,590); reload → LOAD restores D4-5 with all flags |
| F63 | P1 | Dark-world content | No dark-world quest step, no claimable chest, no encounters; all 5 dark chests locked ("lid will not move yet"); objective stuck at "Explore the dark world."; Journal said "Dark portal ACTIVE — Cross to the dark world." while in the dark world | D4-8 Ruined Meadery chest claimable once: gives Hollow Husk Egg, sets `dark_chest_claimed`, saves; objective and Journal move through dark explore → chest open / return → "DARK WORLD — DONE"; "Dark portal" Journal entry shows CROSSED in the dark world; empty-chest line; other 8 chests stay locked | Claim, empty chest, reload, return to light world and Journal stages verified live on desktop and by touch at 360×640 |
| F64 | P2 | Save | `endBattle` saved only on a win; defeat and escape were not saved | `saveNow()` after every battle outcome | Code change; covered by `npm test` and the save path shared with F61/F62 (not replayed as a live defeat this hour) |
| F65 | P2 | UI (open) | Toast can overlap an open panel (e.g. "Hollow Husk Egg added to Items." over the Journal card at 360×640); the "D-pad or tap to move" hint sits over the hero on 360×640 | Not fixed this hour | Cosmetic, transient; queued for Hour 8 |

Also verified as working (no change needed): LOAD with no save shows "LOAD — No saved journey yet."; Journal "Save journey" → "Journey saved."; "Return to title" saves the field state and re-enables LOAD; reload → LOAD restores map, position, flags and items; old saves without `dark_chest_claimed` normalize to `false`; unknown map in a save falls back to the camp spawn.

## 4. Save / load: what is saved and when

- **One slot**, key `legend-of-promise.save.v1` (`version: 1`, `savedAt` timestamp stored but not shown in the UI). No slot picker, no save summary on the title, no overwrite prompt.
- **Saved state:** map, x, y, facing, discovered tiles, hood, level, exp, hp/maxHp, pp/maxPp, atk, def, spd, companion (name, level, exp, hp/maxHp, pp/maxPp, atk, def, spd), items, and flags: `opening_done`, `promise_001_started`, `got_spring_water`, `got_oven_ash`, `asked_maud`, `husk_first_battle_done`, `promise_001_done`, `mage_defeated`, `portal_open`, `dark_chest_claimed`.
- **Autosave points after pass 15:** opening finished; Wren promise start; spring water; oven ash; Maud's answer; promise kept; mage event (portal opens); every map change (doors, exits, tile edges, portal, fast travel); every battle outcome; manual "Save journey" (Journal and Options); Return to title.
- **Not saved / resets:** nothing in the story state resets on LOAD. Settings (music, sound, text speed, screen shake) live in their own storage key. Depths heroes and Home Base vault are server-side and separate from the story save. A new game does not delete the old save until the opening autosave overwrites it.
- **Dark-world quest stages (pass 15):**
  1. Portal open, light world: "DARK PORTAL — The portal is open." / Journal "Dark portal ACTIVE".
  2. In the dark world, chest not claimed: "DARK WORLD — Explore the dark world." / Journal "Dark portal CROSSED".
  3. In the dark world, chest claimed: "DARK WORLD — The ruined meadery chest is open. — Return through the portal to the light world." / Journal adds "The Ruined Meadery ACTIVE".
  4. Back in the light world with the claim: "DARK WORLD — DONE — You brought the meadery find back to the light." / Journal "The Ruined Meadery DONE".
- **Limits:** the dark world still has no encounters and no boss; 8 of 9 chests (L4-9…L4-12, D4-9…D4-12) stay locked; the 63 light maps with an encounter spot all share the single `husk_first_battle_done` flag, so only the first Hollow Husk battle ever fires (F4/F14 carry-over); the dark-world quest is one chest step, not a chain.

## 5. Golden Sun comparison and improvements

| Point | Golden Sun | Legend of Promise now | Improvement to queue |
| --- | --- | --- | --- |
| Save slots | 3 slots + suspend save; each slot shows level, location, play time, gold, Djinn | 1 slot, no summary, no overwrite prompt | Add a save summary (Lv, map name, play time, gold) and 3 slots; confirm overwrite |
| Autosave | Manual only (plus suspend) | Autosave at every story step, map change and battle, plus manual save | Keep; show a small "Saved" indicator so players know |
| Continue-after-return | Load from title with slot summary | Title LOAD restores exact map, position, flags, items, companion | Add a "Continue" shortcut on the title when a save exists |
| Chests | Every chest opens with an item fanfare; dozens across the world | 9 story chests: 1 opens (D4-8, Hollow Husk Egg), 8 stay locked | Unlock L4-9…L4-12 and D4-9…D4-12 with approved rewards; add a chest-open animation/sound |
| Dark-world quests | Full dark-world dungeons, bosses, Psynergy puzzles | 8 dark maps, 5 NPCs with one-liners, 1 chest step, no encounters | Add dark-world encounters (reuse the real battle engine, F4/F14), a 2–3 step dark quest, a boss |
| Journal | No quest log; NPC hints and cutscene direction | Journal with stages and checklists (Promise #001, Dark portal, The Ruined Meadery) | Keep; add a "next hint" line on the HUD for the active dark step |

## 6. Pass 15 changes

- `src/play/data.js`: `TEXT` dark-world and chest strings (`darkChestObjective`, `darkChestHint`, `darkDoneTitle`, `darkDoneHint`, `chestLocked`, `chestOpen`, `chestEmpty`); `ITEMS['hollow-husk-egg']`; `createState().flags.dark_chest_claimed`; `objectiveFor` and `journalFor` dark-world stages and the CROSSED / DONE Journal entries.
- `src/play/scenes/world.js`: `useChest()` (D4-8 claim once, empty line, locked line for other chests); autosave after opening, Wren promise start, spring water, Tobin's ash and Maud's answer.
- `src/play/main.js`: `changeMap()` autosaves; `endBattle()` saves every outcome.
- `src/play/encampment-reach.test.js`: 2 new tests (dark-world objective/journal stages; chest reward, flag and save normalization, old saves get the flag). `npm test` 39/39.
- No worker, Depths or CSS changes this hour.

## 7. Checks, deploys, versions

- `npm test`: 39/39 pass. `npm run typecheck`: exit 0. `npm run build`: exit 0, bundle `index-DllcDREQ.js`.
- Pages production deploy `0f3de03b` → `https://legend-of-promise.pages.dev/play` serves `assets/index-DllcDREQ.js`.
- Worker `23f1ff50-d634-49f9-924f-76c316862575` unchanged; the 113-check smoke was not rerun this hour.
- Live `/status` after the runs: characters 33, online 0, activeBattles 0, deepestDepth 13. Story-mode tests use browser localStorage only and do not touch Depths heroes.
- Screenshots: `out/hour7-01…08` (before pass 15), `out/hour7-10…15` (phone audit), `out/hour7-20…24` (after pass 15).

## 8. Not verified

- Real phones and real touch hardware (Playwright touch emulation only).
- Screen reader output for the new Journal entries and toasts.
- A live defeat/escape battle save (F64 is a one-line change; the shared save path is verified live).
- Dark-world maps D4-10…D4-12 chests and NPCs beyond the map overview (names, chest count, no encounters) — only D4-8 and D4-9 chests were interacted with live.
- Save migration from older bundles beyond the `normalizeState` unit test.
- Local smoke 113 (worker untouched this hour).

## 9. Hour 8 plan (Build hour)

- Build the top approved items from the Hour 1 list: 3 (one item table + battle-item whitelist, F6), 4 (gear HP/PP applies to real max, F7), 5 (boss warning + depth 10/20 boss test, F8/F15), 9 (turn order strip + sort fix, F18), 10 (room polish: progress dots, opened chest not a button, `chest_empty`/`door_locked` messages, F11), 14 (hatch guard, F5 — already fixed in pass 12; re-verify).
- Carry-overs: F31 per-hero floors (needs Smokey), F42 duel bracket + F43 pause rules (need Smokey), F32 forge cap, F33 gear compare, F35 defeat rule, F36 PP refill, F37 Rift Chimera, F38/F39 small UI, F20 rule rulings.
- New from Hour 7: toast over open panel (F65), save summary/slots, unlock remaining chests, dark-world encounters and a dark quest chain, "Continue" shortcut on the title.
