# Legend of Promise — Hour 10 final audit (DRAFT)

Date: 2026-12-19. Scope: Hour 10 of the plan in `docs/audits/2026-12-18-hour1-playthrough-audit.md` §6 — the last hour: ship the safe title-screen carry-over (Continue shortcut and save summary, F67), close the Hour 8 live UI gaps with one real play run on a local full stack, run the final regression, and write the 10-hour wrap-up. Pass 18 with review follow-up pass 18b (DRAFT). Builds on the Hour 1–9 reports.

## 1. Result in one paragraph

The title screen now has a **CONTINUE** button and a one-line save summary when a save exists, and it is live. I checked it in the browser on live: fresh (no save) shows no CONTINUE and NEW is the main button; after NEW → return to title it shows `CONTINUE`, NEW is secondary and the line reads "Lv 1 · Forest Encampment — A quiet morning in the camp. · saved just now"; after a full page reload the line is still there; clicking CONTINUE loads the field and shows "Journey loaded." I also closed the open Hour 8 UI gaps in **one real play run** on a fresh local worker, driven through the real browser UI (arrow keys, E, clicks): real hero walking to the Blacksmith, forge tier 1 → 5 (gold 396 → 121, max-tier disabled button), Oak Ward and Sun Charm purchases with disabled "(equipped)" buttons, HUD max HP with gear (140/185) and ATK 50 / DEF 32, the smith quest handing in one Depth Crystal for 25 gold, the "Continue as H10hero" lobby shortcut, a real battle against a Bone Sentry with the turn-order strip ("Turn order (last round): H10hero → Bone Sentry"), battle item menu with only Healing Herb / Ether Drop / Smoke Bomb, Ether Drop restoring 25 PP (33 → 58), Healing Herb restoring 40 HP, tier 1–3 weapon skills in the SKILL menu, and a round-4 victory (+45 EXP, +16 gold, loot). No new bug came out of that run. **Review follow-up pass 18b** fixed the one user-visible regression the review found: with a save, the extra CONTINUE row and summary pushed OPTIONS off-screen on 1440×900 and 390×844 because the saved title introduced its own height and the title box hid overflow. Now the saved title keeps the long map name short ("Shadow Gravewool Commons"), the summary is clamped to 3 lines at 52ch, the title box scrolls vertically if needed, and a compact layout applies to saved titles on desktop heights up to 1000px; at 1440×900 with a finished Depth 4-12 save the title fits (scroll height 900 = viewport) and Continue and OPTIONS are both in view and clickable, and 390×844, 375×667, 1280×800, 1366×768, 1920×1080 and 844×390 were checked too. The review's other small items are also in: the mount template is static and `showTitle()` is the only owner of the title button state, one save read feeds both the flag and the summary, the fallback place name is "Forest Encampment", and the smoke bot got its one `goToRoom` retry. Final regression on the shipped code: `npm test` 51/51, typecheck passes, `check-reach.mjs` 0 issues on fresh 1–50 and live stored 1–20, local smoke passed 113/113 on the first attempt. Front end deployed (Pages `42180b30`, bundle `index-A7sKk-ws.js`); the worker did not change this hour (still `32262d7c-8937-4869-9e25-acfac06374b4`).

## 2. What changed (F67 — Continue shortcut and save summary)

Front end only; no worker or game-rule change.

| File | Change |
| --- | --- |
| `src/play/engine/save.js` | New `loadSaveRecord()` returns `{ state, savedAt }`; `loadGame()` reads from it. |
| `src/play/data.js` | New `saveSummary(state, savedAt, now)` returns `{ place, level, objective, when }`: map name cut at the first ` — ` (e.g. "Shadow Gravewool Commons"), level, current objective, and saved time (`just now` / `N min ago` / `N h ago` / `N d ago`); fallback place is "Forest Encampment". `saveSummaryLine()` formats it (`Lv 3 · Forest Encampment — objective · saved 5 min ago`). |
| `src/play/ui.js` | Static title template (`mount()` takes no arguments): CONTINUE hidden, LOAD marked empty, NEW plain, `#title-save` hidden. `showTitle(hasSave, summary)` is the only owner of the title state: toggles CONTINUE, the main style on NEW (only with no save), the LOAD empty style, the summary line (hidden when there is no line), and a `has-save` class on the title box. Clicking CONTINUE or LOAD loads the save; LOAD with no save still shows "No saved journey yet." |
| `src/play/main.js` | New `titleInfo()` reads the save record once and returns `{ hasSave, summary }`; `refreshTitle()` passes it to `ui.showTitle`. All six title refresh points and the initial mount use it. |
| `src/play/play.css` | `.lop-title` scrolls vertically (`overflow-y: auto`); `.title-save` (14px, `max-width: min(100%, 52ch)`, clamped to 3 lines, hidden rule for `[hidden]`); `.lop-title.has-save` compact layout for desktop heights up to 1000px (smaller logo, 44px buttons, tighter padding and menu gap) placed before the existing short-screen guard. |
| `src/play/encampment-reach.test.js` | Two tests (more assertions): default summary, time text, line format, empty case; progress-following summary (level, shortened dark map names, objective matches `objectiveFor`, unknown map id falls back to "Forest Encampment"). |
| `workers/depths-room/smoke.mjs` | `goToRoom` gets one clean retry (reset input, 250ms pause, run again) after a single door timeout, then throws as before. Not deployed (dev script). |

### Live check in the browser (Pages `42180b30`, bundle `index-A7sKk-ws.js`)

| Step | What the browser showed |
| --- | --- |
| Fresh save key removed, reload | Title: buttons `load, new, depths, home, admin-console, agent-login, options`; CONTINUE hidden; summary hidden; LOAD marked empty; NEW is the main button; `has-save` class absent. |
| NEW → wait → return to title | CONTINUE visible and main style; NEW secondary; LOAD normal; summary "Lv 1 · Forest Encampment — A quiet morning in the camp. · saved just now". |
| Full page reload | CONTINUE and the same summary line persist. |
| Click CONTINUE | Field mode, title hidden, toast "Journey loaded.". |
| Live saved title at 1440×900 (20 min later) | Summary "… · saved 20 min ago", not clipped; title scroll height 900 = viewport; Continue and OPTIONS in view and hit-tested; Continue click → "Journey loaded.". |
| Live saved title at 390×844 | Continue and OPTIONS hit-tested; title scrolls (892 vs 844) to reach the footer; summary not clipped. |

The same flow was run first on the local copy of the build.

### Review follow-up pass 18b — title fit check

The review measured the new saved title as 997–1058px tall with `overflow: hidden` on the title box, so OPTIONS was off-screen (unclickable) at 1440×900 and 390×844. After the pass 18b CSS and summary changes, the local build was loaded in the browser with a finished Depth 4-12 save ("Lv 9 · Shadow Gravewool Commons — You brought the meadery find back to the light. · saved 1 min ago", 99 chars, 2 lines, not clipped):

| Viewport (saved title) | Title scroll / viewport | Continue hit | OPTIONS hit | Notes |
| --- | --- | --- | --- | --- |
| 1440×900 | 900 / 900 | yes | yes | Fits without scroll; OPTIONS click opened the options panel. |
| 1920×1080 | 1080 / 1080 | yes | yes | Full-size layout (height > 1000px). |
| 1280×800 | 800 / 800 | yes | yes | Short-screen guard. |
| 844×390 | 390 / 390 | yes | yes | Landscape short-screen guard. |
| 390×844 | 892 / 844 | yes | yes | Scrolls 48px to the footer; OPTIONS click opened the options panel. |
| 375×667 | 738 / 667 | yes | yes | Scrolls, as before this feature. |

Fresh title (no save) at 1440×900 still fits exactly (900 / 900) and is unchanged from before.

## 3. Hour 8 UI gaps closed in one real play run (local full stack)

Setup: a fresh local worker (port 8788, empty state). A fresh hero `H10hero` was created and played by the existing `advance.mjs` bot on that worker to Depth 4, level 3, **23 kills** (15 kills after Depth 3), 396 gold (earned in real floor 1–3 fights: 35 gold on floor 1, 75 after floor 2, 215 after floor 3, 396 after floor 4). The built `dist` was served on the chat's preview port with `/api/lop/depths/*` (HTTP and WebSocket) proxied to the local worker, and driven in the browser through the real controls. Nothing was seeded into the hero's gold, loot or gear.

| Hour 8 gap | What the browser showed |
| --- | --- |
| Home Base with a saved token | HOME BASE opens straight into town (no name form), HUD `H10hero · Lv 3 · HP 140/185 · PP 33/74 · ATK 50 · Gold 108 · Depth 4 (best 4)`. |
| Walking and prompts | Hero walked from the spawn (480, 520) with arrow keys around the well to the smith (1430, 681); prompt "Interact: Blacksmith — weapon at max tier, armor, charm (quest done)"; `E` opened the Blacksmith panel. |
| Forge tier 1 → 5 | Each click on the forge button raised the tier: costs 25, 40, 55, 70, 85; gold 396 → 371 → 331 → 276 → 206 → 121. Log text for tiers 1–3: "Forged blade tier N. Your battle skills now include the tier N skill."; tiers 4–5: "Forged blade tier 5. Your weapon stats rise." After tier 5 the button is replaced by a disabled "Weapon at max tier (5)". |
| Gear purchase and disabled buttons | Oak Ward: gold 101, equipment `armor:oak-ward`, button disabled and reads "Armor: Oak Ward (+4 DEF) — 20 gold (equipped: Oak Ward)". Sun Charm: gold 83, `maxHp` 173 → 185, button disabled with "(equipped: Sun Charm)". |
| Gear stats in the HUD | `attackPower` 50 (40 + 10 from tier-5 blade), `defensePower` 32 (28 + 4 Oak Ward); HUD shows ATK 50 and HP 140/185. (`atk`/`def` stay the raw base values 40/28; the HUD reads the power fields.) |
| Smith quest | Click handed in 1 Depth Crystal (the hero had 5 from normal drops; 4 left after), paid 25 gold (83 → 108), log "Quest done (Crystal temper): the blacksmith pays 25 gold for the Depth Crystal.", button "Blacksmith quest: done". |
| Depths lobby resume | LEGENDS DEPTHS shows "Continue as H10hero"; the button enters play directly. |
| Depths status with gear | Depth 4 · Collapsed Entry; status `H10hero · Lv 3 · HP 140/185 · PP 33/74 · EXP 260/540 · Gold 108`; Interact button reads "Fight Bone Sentry" (enabled). |
| Real battle start | Clicking Interact started round 1 vs Bone Sentry (88 HP, Lv 4). Main commands: ATTACK, SKILL, TAME 1, ITEM, DEFEND, END TURN, FORMATION, RUN. |
| Turn-order strip | Hidden during round 1 (no order rolled yet); after round 1 it shows "Turn order (last round): H10hero → Bone Sentry". |
| Item menu whitelist | ITEM lists only "Healing Herb x15 · heal 40", "Ether Drop x1 · +PP", "Smoke Bomb x2 · escape" (plus END TURN / Back). No gear, eggs or plain loot. |
| Ether Drop (round 1) | Log "H10hero uses Ether Drop. H10hero recovers 25 PP."; PP 33 → 58. |
| Healing Herb (round 2) | Log "H10hero uses Healing Herb. H10hero recovers 40 HP."; HP 113 → 153, then Bone Sentry hit for 9 → 144. |
| Weapon skills from the forge | SKILL lists Flame Slash 5 PP, Flare Wave 9 PP, Rally 6 PP, Cleave 5 PP, Tempest Edge 9 PP, Renewing Ward 7 PP. |
| Victory and rewards | Two attacks won the fight: round 3 took Bone Sentry 88 → 41 (47 damage with the tier-5 blade), round 4 took 41 → 0. "Victory! · +45 EXP · +16 gold", Iron Shard x2; log also showed "found a Hollow Husk Egg" and "found Wind Boots". |

No bug was found in this run. The only test-harness slip was mine: the first automated close click hit the open forge panel (it correctly blocks the Close button behind it); closing the forge first worked.

## 4. Final regression on the shipped code

| Check | Result |
| --- | --- |
| `npm test` | 51/51 pass (2 F67 tests with extra assertions for short names and the fallback; pass 17b's 49 still pass). |
| `npm run typecheck` | 0 errors. |
| `node workers/depths-room/check-reach.mjs https://legend-of-promise.pages.dev` | LOCAL fresh floors 1–50: 0 issues (also deterministic, idempotent repair, layout untouched). LIVE stored floors 1–20: 0 issues. |
| Local smoke (`smoke.mjs` on a fresh worker, same script as Hour 9) | Attempt 1 exit 0, `SMOKE_PASS 113 checks`. The `goToRoom` one-retry guard was added after this run; the passing path is unchanged and the retry path was not hit. |
| Live pages | Bundle `index-A7sKk-ws.js` served on `/play`; saved title checked at 1440×900 and 390×844; Continue flow checked in the browser (§2). |
| Worker | Unchanged this hour: `32262d7c-8937-4869-9e25-acfac06374b4`. |

## 5. Ten-hour summary

Hours 1–10 took the game from "first live walk-through" to a checked, hardened draft slice. The main work each hour:

- **Hour 1:** live play-through, audit, Golden Sun comparison, prioritized improvement list (the plan for hours 2–10).
- **Hour 2:** early game: camp reachability on foot, clean place names, Promise #001 objective and journal clarity.
- **Hour 3:** Depths 6 → 13 bot run, Depth 10 boss beaten, layout and seal bugs fixed (P0), Depth 10 / 20 tuning notes (pass 11).
- **Hour 4:** economy and inventory: proved the shared-floor P0 for new heroes (cleared floors 1–8 give 0 fights), fixed F5 hatch-egg and the smith / produce prompt spots (pass 12).
- **Hour 5:** PvP duels end to end; found and fixed F41 (closed sockets stayed "online" and duels could start against nobody); measured bracket and pause rules for Smokey (pass 13).
- **Hour 6:** narrow viewports, keyboard-only run, click-to-move, map readability (pass 14, with review fixes).
- **Hour 7:** dark-world quest and chest claim, save/load, continue-after-return (pass 15).
- **Hour 8:** build hour: F6/F7/F8/F15/F18/F11/F5 and small safe carry-overs F19, F32, F36, F38, F39, F65 (pass 16 with fix 16b).
- **Hour 9:** full regression; found and fixed F66 (door landings into sealed pockets) and the Depth 16 pocket enemies, shared landing rule for server and audit, bot and smoke hardening (pass 17 + 17b; 0 bad landings over 4,663 live crossings).
- **Hour 10:** Continue shortcut and save summary (F67), real local full-stack play run closing the Hour 8 UI gaps, review follow-up title fit fix, smoke `goToRoom` retry, final regression, this wrap-up (pass 18 + 18b).

### Golden Sun comparison (end of Hour 10)

| Point | Golden Sun | Legend of Promise now | Improvement to queue |
| --- | --- | --- | --- |
| Title and saves | Continue from a summary of the last save | CONTINUE button with a one-line summary (level, short place name, objective, saved time) that fits on desktop and small screens; LOAD still there; one save slot | Save slots (3) and a play-time line |
| Dungeon doors and rooms | Hand-built rooms; every door lands on safe floor | 5-room generated floors; landings pick a safe spot (F66); pocket enemies relocated; live audit and server share one rule; 0 bad landings over 4,663 live crossings | More hand-built room layouts (F16 depth 4 / 36), floor NPCs (F17) |
| Battle UI | Turn order per round, clear item and skill menus, gear stats on the sheet | Real battle shows the last round's turn order, ITEM lists only battle items, Ether Drop / Healing Herb work, forge tiers 1–3 add skills, HUD shows ATK/DEF/HP with gear | Show turn order before choosing (Golden Sun rolls per round after input, so keep the last-round strip); show PP restore from floor clear in the log |
| Economy | Shops, gear, forge-like upgrades, many gold sinks | Shop + tier-capped forge (max 5, 25 + 15 per tier), 4 gear slots, one repeatable smith quest (1 Depth Crystal for 25 gold) | Sell items, more repeatable quests, more gold sinks (F21) |
| Story slice | Long quest with many dungeons and chests | Camp → Promise #001 → mage → portal → dark world → one claimable chest → done; speedrun, reload → LOAD and Continue pass live | Dark-world encounters and a 2–3 step dark quest with a boss (F4/F14/F37); unlock the other 8 story chests with approved rewards |
| Dungeon content | Many screens, NPCs, puzzles, bosses | Floors 1–12 cleared on live; D13+ hold enemies; D10/D20 bosses tuned; Rift Chimera not built | F37 Rift Chimera, F25 garden west entry |
| Fairness rules | — | F31 per-hero floors, F42 duel bracket, F43 pause rules, F35 defeat rule wait for Smokey | Ask Smokey (still open), then build |
| Regression | — | 113-check smoke (with one `goToRoom` retry), 51 unit tests, `check-reach.mjs` (fresh 1–50 + live 1–20), live hero bot 1→10, story speedrun, real browser play run, title fit checks | Keep the set in every future pass |

## 6. What is left (in priority order for Smokey)

1. **Decide the fairness rules:** F31 per-hero floors (the shared-floor P0 for new heroes is still the biggest new-player issue: live floors 1–12 are cleared, so a new hero meets level 13 enemies first), F42 duel bracket, F43 pause rules, F35 defeat rule.
2. **Dark-world content:** encounters on D4-6..D4-12 and a 2–3 step dark quest with a boss (F4/F14/F37); the current dark world is one chest and a return portal.
3. **Unlock the other 8 story chests** (`L4-9..12`, `D4-9..12`): they show as locked; needs approved rewards.
4. **More gold sinks (F21):** sell items, more repeatable quests; a geared hero can still bank gold after the forge cap.
5. **Content variety:** F16 depth 4 and 36 layouts, F17 floor NPCs, F25 garden west entry, F37 Rift Chimera.
6. **Small polish:** save slots and play-time in the title summary; show the 10% PP restore from floor clear / descend in the battle log.

## 7. Not verified / limits

- A real live Depths battle, live gear purchase and live forge: live floors 1–12 are cleared and new heroes start with 0 gold, so these ran on a fresh local worker with a real hero and the real browser UI (both build and worker are the live code); the live bundle itself was checked for the title Continue flow only.
- The title layout was checked by hit tests and real clicks at the viewports in §2.1 (and two live viewports), not by eye on screenshots; tablet widths between 761px and 1279px with a save were not measured.
- Not exercised in the browser: another player's HP bar in a two-player room, a Smoke Bomb escape (the item shows in the battle menu with "escape"; unit tests cover the escape logic), the "Not enough gold" UI message (the server 400 paths are covered by tests and earlier HTTP checks), and the 10% PP restore event text on floor clear / descend (unit test covers it).
- Real phones and screen readers.
- The smoke bot's rare `goToRoom timeout` did not appear in the final 113/113 run; the new one-retry guard was added after that run and was not exercised.
- The 2 new tests in this hour cover the summary helpers only; the Continue button and title fit were checked in the browser, not by an automated DOM test.
