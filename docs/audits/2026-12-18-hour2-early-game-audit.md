# Legend of Promise — Hour 2 early-game audit (DRAFT)

Date: 2026-12-18. Scope: fresh-save first 10 minutes (camp view, Promise #001, first fight, objective clarity), item 1 of the Hour 1 list (DRAFT pass 10). Builds on `docs/audits/2026-12-18-hour1-playthrough-audit.md`.

## 1. What I played and saw

### 1.1 Live site, fresh save (before pass 10)

I cleared the save, started NEW, read the opening, and played the first minutes in the live browser (desktop viewport).

- The opening works: camp loads, Hero at the south path with Tatl and Tael, HUD shows Hero and Miri.
- Opening objective: "Find the mage clearing north of the camp." with "Leave camp by the south path…". Items had Healing Herb ×2 and **Warm Seed-loaf ×1** ("Still warm from Gran's oven.").
- Journal showed only "Current task — Find the mage clearing north of the camp." Nothing pointed to Gran or Wren.
- Walking to the Elder tent and the cook fire: **"Elder — [Draft placeholder — Elder dialogue pending.]"** and **"Cook — [Draft placeholder — Cook dialogue pending.]"**. No Gran, Wren, Tobin, Maud, Pip or Sella stood anywhere, and no spring existed. (F2, F3 confirmed on live.)
- First fight: walking up L4-8 triggered the Hollow Husk battle on the new shared engine; attack + Miri auto won, "Victory!", LV 2, Dry Husk added, CONTINUE returned to the camp spawn (F12 still open).
- Map name on L4-8 was **"Dungeon 42 (draft name)"** (toast + map name), and chest / POI / instance NPC text showed draft notes.
- Screenshots: `out/hour2-01-camp-fresh.png`, `out/hour2-02-elder-placeholder.png`, `out/hour2-03-journal.png`.

### 1.2 Camp reachability scan (new)

I re-implemented the hero walk model (`walkable`: feet box ±8/±4, extraWalk +5, blocked ±14, circles r+12, NPC r34) and ran a grid BFS from the spawn. Result: **the reachable area stopped at x = 1304**. The east camp — training clearing east half, bridge, stream, Scout, lantern, log pile, the deep-forest exit to L5-7 and any spring spot — could not be reached on foot at all. `window.lop.warp` could still land there, which is why earlier checks never noticed.

Cause (data only, `MAP_ENCAMPMENT`): collision padding around the training props sealed the clearing.
- Training dummy (1310, 705, r28 → 40 with pad) and stump (1348, 778, r30 → 42) were 82.3 px apart with 82 px of combined radius — a 0.3 px gap.
- Fence (+14), right tent (+14), weapon rack (1435..1530, 680..755 +14) and a stump circle at (1478, 812) closed the path to the bridge.
- The `stream south of bridge` rect (1290..1820, 870..1130 +14) covered a large grass/dirt area west of the painted stream.
- The Scout stood at (1540, 845) with r34, inside the only bridge corridor.

## 2. Fixed this hour: pass 10 (DRAFT, story early game)

Smokey approval for item 1 was not in the feed; the slice ships DRAFT, so I shipped the fix that was already in the Hour 1 plan and kept every line DRAFT.

### 2.1 Camp: quest NPCs, spring, and an open east side (`src/play/data.js`, `src/play/scenes/world.js`)

- Placed the quest cast on the encampment with their existing handlers: **Elder Maud** (1040, 395), **Gran** (1076, 786, campfire; uses the approved elder sheet), **Tobin** (1125, 730, cook fire), **Wren** (378, 988, inside the garden by the west gate), **Pip** (878, 1080, south path), **Sella** (1220, 796, clearing edge). Removed the placeholder Elder and Cook.
- Added the **spring hotspot** at (1822, 836) on the east bank beside the bridge: `requiresFlag: 'promise_001_started'`, `doneFlag: 'got_spring_water'`; `interactables()` now hides done hotspots. A small animated **spring pool** is painted in the world render (drawn for the spring hotspot; works before and after pickup).
- Gated the handlers: Maud gives her idle line and does **not** set `asked_maud` until Promise #001 is active; Wren asks for Gran's loaf if the hero has not taken it; Tobin already waits for the promise.
- Opened the east camp in the collision data:
  - dummies/stumps shrunk to their painted bases: (1310, 714, r16), axe stump (1372..1414 base → 1380, 800, r18), stump (1268, 836, r20);
  - weapon rack trimmed to the painted rack `(1460, 678, 82, 68)`; south sword rack base `(1424, 842, 90, 42)`; log pile `(1310, 846, 120, 66)`;
  - south stream replaced by three stepped rects that follow the painted river (`1580,862,180,96`, `1480,946,170,100`, `1336,1034,190,110`);
  - Scout moved to the training fence corner (1398, 660), away from the bridge.
- Result (same BFS model, `out/validate-enc.mjs`): reachable cells 13,627 → 13,984, **max x 1,304 → 1,892**; deep-forest auto-exit has 168 reachable cells; every NPC and hotspot has a reachable interaction point within its threshold. On the dev build, keyboard walking from (1310, 772) through the corridor to (1783, 844) on the east bank works (stops at 1353,758 → 1407,758 → 1421,772 → 1464,786 → 1539,815 → 1640,829 → 1783,844).

### 2.2 Objective and Journal (`src/play/data.js`)

- After opening: "Take Gran's warm seed-loaf to Wren by the garden." + "Gran is by the campfire, south of the promise-tree. Wren tends the herb garden on the west side of camp."
- While Promise #001 is active: three checklist lines with locations — "Spring water — spring by the east bridge", "Oven ash — Tobin by the cook fire", "An answer from Elder Maud — tent path north". Both HUD and Journal show the checklist (shared `promiseChecklist`).
- Wren's turn-in lines now name the spring, Tobin and Maud's positions (previously "ask Elder Maud" with no place).
- After the promise is kept: "PROMISE #001 — KEPT" + "Find the mage clearing north of the camp." / "Head north through the forest path to the mage clearing." (or the portal line when `portal_open`).
- Journal keeps "Promise #001 — Kept" and adds a separate "Dark portal" entry when `portal_open`.
- In the dark world with `portal_open`: "DARK WORLD / Explore the dark world. / Follow the shadowed path south from the portal…" (closes F13 in `objectiveFor` / `journalFor`; verified at data level only).

### 2.3 Draft and placeholder text removed from player view

- One display name per map (`MAPS[id].name`), shared by the map, the POI prompt and the World Map panel (`worldCells`): v2 instance tiles keep their cleaned instance name (e.g. L4-10 "Cobblebrook Riverbend — Falls, Stone Bridge & Teahouse Landing", D4-8 "Dark South Forest — Blood River & Ruined Meadery"), 8 hand-built tiles use curated `PLACE_NAMES` (L4-8 "Southwood Path", L4-5 "Mage Ambush Clearing", D4-7 "Shadow Forest Encampment", L5-7 "Deep Forest Path", …), and anything else is stripped of "(draft name)" / "(placeholder …)" by `cleanPlaceName`. Checked all 207 maps and both World Map regions (80 POIs each): no map name, hotspot label, World Map place name, NPC name or dialogue table entry contains "draft" or "placeholder".
- Chest: label "Inspect chest", text "The old chest is bound with iron rings. Its lid will not move yet." (no loot-table, seed or Bogey notes).
- POI: `<place name> — the way in is closed for now.` (no quest id, loot or encounter notes).
- Instance NPCs: curated two-line `INSTANCE_NPC_TEXT` for L4-9, L4-10, L4-11, L4-12, D4-8, D4-9, D4-10, D4-11, D4-12; fallback drops text that looks like a design note and never prints "Quest draft". D4-8 brewer answers: "The barrel's been empty for years. Still, I stir it. Old habit." / "Mind the hives south of the ruins."
- `NPC_PLACEHOLDER_LINES` replaced with real one-liners and a neutral default; the world fallback is no longer a placeholder string.
- `ui.js` party card: "Lv 1 · placeholder name" → "Lv 1 · Travel companion".

### 2.4 Fixes from the audit of pass 10

The auditor found a real remaining leak and a few consistency gaps; I fixed them in the same pass before the final deploy.

- **World Map panel showed raw draft names.** `worldCells` returned `t.poi.name` ("L4-8 — Deep Forest · Dungeon 42 (draft name)" on the live bundle). It now reads the single owner `MAPS[id].name`; checked in the dev browser: the Map panel shows "L4-7 — Forest Encampment · Forest Encampment" and "L4-8 — Deep Forest · Southwood Path", 0 draft titles.
- **Instance names were overridden** by invented `PLACE_NAMES` entries (e.g. "Dustbound Tea House"). Now 9 instance tiles keep their cleaned instance names; `PLACE_NAMES` holds only the 8 non-instance tiles.
- **`INSTANCE_NPC_TEXT` direction lines** for L4-10, L4-11, L4-12, D4-9, D4-10, D4-12 were rewritten against `tile.connections` (e.g. L4-10: "Sorrelwood Bridge is north. The Sunmill road runs south.").
- **Portal objective precedence** restored: if the portal opens before Promise #001 is kept, light maps show "DARK PORTAL / The portal is open." again (the first pass 10 draft hid it behind the loaf step).
- Dead code removed: `TEXT.promiseSub`, `TEXT.promiseKeptTitle`, the unreachable `.hud-kept` branch in `ui.js`, 7 dead `NPC_PLACEHOLDER_LINES` keys, a redundant regex in `cleanPlaceName`; stale comments in `art.js` / `world.js` fixed.
- **Regression test added:** `src/play/encampment-reach.test.js` (run by `npm test`) guards east-camp reachability, NPC/hotspot reach, clean display names in `MAPS` + `worldCells`, and every objective/journal stage.

## 3. Confirmed findings (Hour 2)

| ID | Finding | How | Status |
| --- | --- | --- | --- |
| F24 | **Encampment east half unreachable on foot** (x stops at 1304): bridge, stream, Scout, deep-forest exit, training clearing east, log pile and the new spring are cut off by prop collision padding. | Play, BFS, live key-walk | **Fixed in pass 10** |
| F25 | **Herb garden west entry is pinned by the tool rack + bed padding**; the garden is only reachable through the south-path link and the bottom strip. | BFS | Open (Wren now stands inside the garden; players can reach her from the south link). Idea 20. |
| F2 | **Promise #001 could not be started** (quest NPCs and spring placed on no map). | Play, Code | **Fixed in pass 10** (re-verified end to end in browser) |
| F3 | **Draft text in player view** (Elder/Cook placeholders, "Dungeon 42 (draft name)", chest/POI/instance draft notes, "placeholder name", World Map panel draft place names). | Play, Code; audit found the World Map leak | **Fixed in pass 10 + audit fixes** for the story-mode surfaces checked (camp, tile maps, chest/POI/instance NPCs, Journal, World Map); generator JSON still holds draft notes (not shown). |
| F13 | **Dark world objective / journal stale.** | Code, data-level check | Fixed in data; not played with `portal_open` on a dark map this hour. |
| F12 | **First Husk win teleports the hero to camp** (spawn 950,1120) instead of the L4-8 fight spot. | Play (still happens on live) | Open (Hour 1 item 2). |
| F29 | **Camp corridor through the training props is narrower than the rest of the map** (about 24 px centre band between the dummy/stump and weapon rack). It works with keys but is tight for tap-to-move. | Code, BFS, dev walk | Open; idea 19 (widen prop gaps / half-step). |
| F30 | **Smoke bot flake:** on a reused local Worker state, smoke failed once at `W.fight` (timeout waiting for `pve battle_start`, errors `too_far`, hero at 140,247.5) right after the locked-ladder approach; on a **fresh** Worker state the same smoke passed 112/112. | Run | Open (Hour 1 idea 18: harden the smoke bot). |

## 4. Golden Sun comparison notes (opening / tutorial)

| Golden Sun (GBA) | Legend of Promise (after pass 10) |
| --- | --- |
| Safe 3D prologue that teaches move, interact, menu before any danger. | Text opening + safe camp; the first quest is now a guided loop: Gran → Wren → three named helpers → back. No movement tutorial card (controls live in Options). |
| Clear "where next" cues: NPCs stand where you expect them, dialogue names the place, a simple overworld goal. | Every active step names the helper and the place ("spring by the east bridge", "Tobin by the cook fire", "tent path north"); the spring is a visible bright pool by the bridge. |
| Journal / Psynergy-style quest tracking in the menu. | Checklist in the HUD and in the Journal, kept card stays, dark-portal entry is separate. |
| No developer text inside the world. | Draft names and design notes removed from story-mode names, labels and dialogue (fixed this hour). |
| First fights are quick and teach one idea (attack, Psynergy, Djinn). | First Husk is still a plain attack fight; LISTEN does nothing yet, and the win returns the hero to camp (F12, F14). |

## 5. Checks run (Hour 2)

- `npm test` — 32/32 pass (28 in `combat-engine.test.js`, 4 in the new `encampment-reach.test.js`).
- `npm run typecheck` — pass (`tsc --noEmit`).
- `npm run build` — pass, bundle `assets/index-CmuL1A-J.js` (after the audit fixes; the first pass 10 build was `index-rXQ5dc5O.js`).
- `node out/validate-enc.mjs` — VALIDATION_OK (BFS reach, NPCs, hotspots, spring, exits, objective/journal smoke). Script lives in `out/` only (untracked).
- Dev browser flow (`vite` on :3000 through the preview hostname): fresh save → delivery objective → Maud early (idle, `asked_maud` stays false) → Gran → Wren (choice) → Promise #001 checklist (loaf removed from Items) → spring prompt "E Draw spring water" → `got_spring_water` and checklist tick → Tobin → Maud → Wren → kept; HUD "PROMISE #001 — KEPT / Find the mage clearing north of the camp."; Journal kept card; screenshots `out/hour2-05-camp-fixed.png`, `out/hour2-06-camp-gran-sheet.png`, `out/hour2-07-spring-pool.png`, `out/hour2-08-journal-kept.png`.
- Dev browser text checks: L4-8 name "Southwood Path", POI text clean; D4-8 "Dark South Forest — Blood River & Ruined Meadery", brewer curated lines, chest clean text; L4-10 "Cobblebrook Riverbend — Falls, Stone Bridge & Teahouse Landing" with the teahouse apprentice line; World Map panel 0 draft titles; no "(draft" / "placeholder" on screen.
- Live browser checks on `index-rXQ5dc5O.js` (first pass 10 build): fresh save → delivery objective → Maud early (idle, `asked_maud` false) → Gran → Wren choice → Promise #001 checklist → spring prompt "E Draw spring water" → `got_spring_water` → Tobin → Maud → Wren → "PROMISE #001 — KEPT / Find the mage clearing north of the camp."; screenshot `out/hour2-09-live-camp.png`. Live `index-CmuL1A-J.js` (audit fixes) was re-checked after deploy: bundle served, World Map panel clean, status OK (26 characters, 2 agents).
- Local Worker smoke on a fresh persist state — `SMOKE_PASS 112 checks`.
- `node workers/depths-room/check-reach.mjs https://legend-of-promise.pages.dev` — 0 issues (local fresh floors 1–50, live stored floors 1–20).

## 6. Ranked ideas after Hour 2 (changes to the Hour 1 list)

1. Hour 1 item 1 (Promise #001 / placeholder / draft text) is done. Next early-game wins: F12 (return hero to the fight spot after a win), LISTEN effect in the story battle, and a real mage boss (Hour 1 item 2).
2. Idea 19 (prop gaps): apply the same "collision matches painted base" pass to the remaining cramped spots — start with the training corridor (F29) and the garden west gate (F25: trim the tool rack / first bed padding so the west path reopens).
3. Idea 18 (smoke bot): make `walkNear`/`goToRoom` retry when `too_far` comes back, so the ladder-approach flake (F30) cannot fail the whole run.
4. Dark world: play D4-5 → D4-8 with `portal_open` to confirm the new objective/journal live and check the dark instance names.

## 7. What I could not verify this hour

- Full Promise #001 loop on the second live bundle `index-CmuL1A-J.js` (audit fixes): the loop was played live on `index-rXQ5dc5O.js`, then the audit fixes touched naming, one dialogue table, objective precedence and dead code; on `index-CmuL1A-J.js` I re-checked the live bundle, the World Map panel and the L4-8 map name, and ran the 32 tests + typecheck + build. The dev-browser full loop ran on the fixed code.
- Tap-to-move and pointer input through the training corridor; only keyboard walking was tested.
- Dark-world objective with real `portal_open` (data-level check only).
- Touch/mobile controls, audio, and the Depths flow (not changed this hour; smoke + check-reach passed).
