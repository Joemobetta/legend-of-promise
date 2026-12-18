# Legend of Promise — Hour 6 Input & layout audit (DRAFT)

Date: 2026-12-18. Scope: Hour 6 of the plan in `docs/audits/2026-12-18-hour1-playthrough-audit.md` §6 — narrow/mobile viewports, a keyboard-only run, click-to-move against keys, and map readability. Pass 14 (DRAFT), updated after the pass-14 review. Builds on the Hour 1–5 reports.

## 1. Result in one paragraph

I ran the title screen, the Depths lobby, the Depths play view and a battle at 360×640, 320×568, 640×360 and 1024×768 on live, then made a keyboard-only run from the title screen through a lobby login, a walk, Leave, a second login, a fight and a battle victory using only Tab and Enter. **Eighteen layout and input defects came out of the first pass and the review (F45–F60) and all are fixed live, plus one new input feature (F53, tap-to-move).** The first pass found nine defects (F45–F52, F54) and built F53; re-tests while fixing found four more (F45b, F46b, F53b, F55); the review of pass 14 found five more (F56–F60), two of them serious in tap-to-move: a room change made by walking through a doorway left the server input latched, so the hero **kept sliding in the new room** (F56); and tapping a monster that stands near a wall door sent the hero through the door instead of into a fight (F57). Earlier, the first re-tests had also exposed three defects: the global game `Input` called `preventDefault()` on Enter and Space even when a button had focus, so **no title, lobby or battle button could be activated by keyboard at all** (F46b); a door tap next to a prop stopped short of the doorway (F53b); and the message log could slip behind the top bar after a resize because its top was computed before the bar re-wrapped (F45b). **Two real input features were added:** click/tap-to-move with tap-to-interact on the room canvas (floor, enemies, chest, ladder and doorways, including a doorway partly covered by a prop), and a focus trap plus canvas focus so Tab stays inside the overlay and Enter on the room means Interact. Measured after the fixes: battle command buttons are 34 px tall on phones (was 24 px), HUD cards keep full names and scroll sideways, the log always sits 4 px under the top bar at 360×640, 320×568 and 640×360, the title fits at 360×640 and 640×360 (OPTIONS is scrollable at 320×568), Continue is at the top of the lobby, the landscape room grew from 181×121 to 207×136 px, and actor names stay readable through a constant label scale. After the review fixes, tapping a door in Center Ribcage Arena changed room in 0.96 s and the hero stood still at the entry point for 2.4 s (12 samples, 0 px drift); tapping the wall-side Cave Bat at (130,362) from (166,197) in the Store walked to (147,286) — target `door:false` — and started the fight in the Store, room unchanged. `npm test` 37/37, typecheck and build pass; Pages deployment `a687e40f` serves bundle `index-DpWSNEtj.js`; worker unchanged (`23f1ff50`).

## 2. What I ran

| Run | Viewport | Result |
| --- | --- | --- |
| Before-fix audit on live (title, lobby, play, battle, landscape, 320) | 360×640, 320×568, 640×360, 1024×768 | F45–F54 evidence, screenshots `out/hour6-01…13.png` |
| After-fix mobile checks on live (title, lobby, play, tap floor, tap door, label readability) | 360×640 | `out/hour6b-01…05.png`, `out/hour6c-*` |
| Tap enemy → battle → resize battle → attack to result → Return (BuffyHour1 vs Bone Sentry, 360×640 → 640×360 → 320×568) | 360×640, 640×360, 320×568 | Victory +63 EXP · +21 gold, `out/hour6b-06…09.png` |
| Keyboard-only run on desktop (BuffyHour1 dry run, then BuffyHour4 for lobby entry) | 1024×768 | Tab trap, keyboard login, Leave, Enter-to-fight, Tab+Enter battle, Return, `out/hour6b-10-keyboard-battle-end.png` |
| Title and landscape measurements (no token for title; BuffyHour1 for play) | 640×360, 320×568, then resize 640→320→360→640 | `out/hour6c-01…05.png`, F45b resize fix |
| Door-tap lane and landscape battle re-check (BuffyHour1: Spawn Seal → Center Ribcage Arena, Ember Wisp) | 1024×768 → 640×360 | door in 265 ms, fight in 271 ms, Victory +69 EXP · +24 gold (+1 egg, Hollow Husk Egg), `out/hour6c-06-battle-640x360.png`, `out/hour6c-07-battle-result-desktop.png` |
| PvE defeat check (BuffyHour1 at 6/243 HP lost to Ember Wisp) | 1024×768 | Defeat text: falls, keeps all loot and XP, wakes at the floor entrance, full heal 243/243 |
| Pass-14 review probes (auditor) | 1024×768 live | Reproduced F56 (hero slid 400 px after a door) and F57 (Store Cave Bat tap exited west); hero moved and auto-won a Depth Golem fight offline (kept loot and XP) |
| Review-fix check 1: door tap in Center Ribcage Arena (676,275, door) → Store | 1024×768 | room change in 962 ms, entered at (140,275); 12 samples over 2.4 s all (140,275), 0 px drift |
| Review-fix check 2: Store, tap Gloom Slime at (120,170) from (166,197) | 1024×768 | battle vs Gloom Slime in Store (room unchanged), Victory +47 EXP · +15 gold, `out/hour6d-01-wall-monster-fight.png`, `hour6d-02-wall-monster-result.png` |
| Review-fix check 3: Store, tap Cave Bat at (130,362) from (166,197), 169 px away | 1024×768 | target (147,286) `door:false, act:enemy`; walk 710 ms; battle vs Cave Bat 62/62 in Store (room unchanged); Victory +34 EXP · +11 gold, `out/hour6d-03-walkup-bat-fight.png`, `hour6d-04-walkup-bat-result.png` |
| Review-fix check 4: ArrowRight on the canvas (hero at (166,197), Store) | 1024×768 | dx +39 px; D-pad buttons no longer in the Tab order |

Test viewports after the fixes:

| Viewport | Top bar | Log | Controls | Battle commands | Battle HUD | Room |
| --- | --- | --- | --- | --- | --- | --- |
| 360×640 portrait | bottom 170 → log y174 | 207×23, under top bar | D-pad 40 px buttons | 8 × 100×34, x248–356, y271–572 | y575, h61, w352, scrollW 769, cards 132/162 | 198×129 |
| 320×568 portrait | bottom 181 → log y185 | 207×23, under top bar | D-pad 40 px buttons | 8 × 100×34, x212, y203–496 | y503, h61, w312, scrollW 769 | 198×129 |
| 640×360 landscape | 61 px high (was 107) | y65, under top bar | 102 px high (was 124); 30 px D-pad buttons in 92 px pad; 76×32 act | 8 × 96×26 in 102 px column, y54–282 | y292–356 (h64 incl. thin scrollbar), scrollW 711; gap to commands +10 px | 207×136 (was 181×121), scale 0.369 |
| 320×568 play after resize from 640 | bottom 181 → log y185 | below top bar | – | – | – | scale 0.352 |

## 3. Findings and fixes

| ID | Pri | Area | Before | Fix | After (live) |
| --- | --- | --- | --- | --- | --- |
| F45 | P2 | Play layout | `.dp-log` overlapped `.dp-status` hint text at 360×640 (logTop 104, status bottom 152), 320×568 and 640×360 | `positionLog()` sets log top = top bar bottom + 4 | log top = top bottom + 4 at 360, 320, 640×360 |
| F45b | P2 | Play layout | After a resize 640→320 log stayed at old top (y65) and sat on the wrapped status rows | `ResizeObserver` on `.dp-play__top` re-runs `positionLog()`, disconnected in `close()` | resize 640→320→360→640: log y185/174/65, always top bottom + 4 |
| F46 | P1 | Play input | Enter/Space on a focused button was taken by Interact: Tab to Leave + Enter started a battle; Leave could not be used by keyboard | `onKeyDown` returns for Enter/Space on `button, a, [role=button]`; `e` still interacts | "Fight Dry Husk" enabled, Tab→Leave, Enter → overlay closed, no battle |
| F46b | P1 | Global input | `src/play/engine/input.js` mapped Enter/Space to `confirm` with `preventDefault()` on `window`, so Enter/Space never activated a focused button anywhere (title, lobby, battle) | `_onKeyDown` returns early for Enter/Space when the event target is a button, link or `[role=button]`; arrows and typing fields unchanged | keyboard-only run passes from title to battle result and back |
| F47 | P2 | Keyboard | Tab left the Depths overlay to title buttons behind it | `trapFocus()` on Tab; Tab/Shift+Tab wrap inside the overlay (lobby, play, battle); D-pad buttons removed from the Tab order (`tabindex="-1"`, arrow keys are the keyboard move) | lobby cycle Back→Continue→name→6 heroes→Back; play cycle Leave→(Interact when enabled)→Leave (F58); battle end Leave↔Return |
| F48 | P2 | Battle mobile | Command buttons 24 px tall | `@media (max-width:560px)`: 100×34 buttons, command column 108 px | 34 px at 360 and 320; 26 px in the 102 px landscape column |
| F49 | P2 | Battle HUD | Card names and HP clipped ("B…", "18…") | Cards `flex:0 0 auto`, hero min-width 132 px, tame 162 px; HUD scrolls sideways | full "BuffyHour1 223/243 109/109", "Ember TAME 76/76 32/32", "Baby Hollow Husk TAME"; scrollW 769 vs 352/312; landscape cards 118/152, thin scrollbar |
| F50 | P1 | Landscape play | Room 181×121 px; top area 107 px, controls 124 px | `@media (max-height:520px) and (orientation:landscape)`: compact 3-row status (61 px), one-line hint with ellipsis, 92 px D-pad, 32 px action buttons, 102 px controls | room 207×136 px; useable D-pad and act buttons on 640×360 |
| F51 | P2 | Landscape battle | Battle commands ran into the HUD (desktop scrollbar added 10–15 px) | Landscape battle rules: 26 px buttons, 102 px column ending 78 px above the bottom, thin HUD scrollbar in the same landscape block (F60) | commands y54–282, HUD y292–356, gap +10 px; log right edge 488 < column 494 |
| F52 | P1 | Lobby | Continue was below the fold at 360×640 (y1037) and 640×360 (y604) | `#dp-continue` moved into `.dp-resume` at the top of the lobby body, filled by `showResume(text)` | 360×640 y201–251; 640×360 y164–214 |
| F53 | Feature | Tap input | Canvas taps did nothing; movement was keys/D-pad only | `handleCanvasClick` + `updateAutoMove`: tap floor to walk, tap enemy/chest/ladder to walk 78 px from it then interact, wall-slide steering, arrival ≤10 px, stuck (900 ms) and blocked messages, any key/D-pad or room change cancels | tap floor walk; tap Bone Sentry: 1.4 s walk then battle; tap Ember Wisp: 5.7 s around the ribcage then battle; "Fight Dry Husk" enabled on floor-tap pass-by without auto-fight |
| F53b | P2 | Tap doors | Tapping the room 0 east door at y=340 stopped at (657,314): the prop at x618–701, y328–394 covers that part of the doorway, and the clamped point fell back to a nearby floor spot | `clampWalkPoint` searches ±8 px lanes along the wall for a free standing point and returns `door:true`; door targets never "arrive", the hero keeps pushing into the doorway until the server changes room | door tap at y=340 from (657,314): room change in 265 ms, entered room 1 at (179,314) |
| F54 | P1 | Title | 360×640: title had `overflow-y:hidden`, scrollH 757 vs 640, OPTIONS unreachable (bottom 715) | Compact title rules for short/narrow screens + `overflow-y:auto` fallback | 360×640 scrollH 640, last button bottom 596, all 7 visible; 640×360 all 7 in rows y156–234; 320×568 OPTIONS bottom 583, scrolls (scrollH 619) |
| F55 | P2 | Readability | Actor and enemy name labels and HP bars shrank with the room fit: about 4.7 px at 360, 2.4 px at 640×360 | `labelK = max(1, 1/max(0.25, scale))` multiplies label font, box, bar and enemy bars | labelK 2.71 at 640×360, 2.84 at 320×568 / 360×640; "YOU", "Bone Sentry", "Dry Husk", "Ember Wisp" readable in `out/hour6b-03`, `hour6b-05`, `out/hour6c-04`, `hour6c-05` |
| F56 | P1 | Tap input | A room change during a walk called `clearAutoMove()`, which nulled `moveDirSent` without sending `input {dir:null,moving:false}`; the server kept the last direction and the hero slid 100–400 px in the new room | `clearAutoMove()` now calls `haltAutoInput()` first (one owner for stopping: every clear releases the server input) | door tap room 1→2: entry (140,275), 12 samples over 2.4 s, 0 px drift |
| F57 | P1 | Tap input | The 78 px walk-up stop point for an enemy/chest/ladder went through the door-lane rule; a monster near a wall door became a `door:true` target with `act:enemy`, so the hero walked into the door and left the room instead of fighting | `clampWalkPoint(x, y, me, allowDoor)` — door lanes only for plain floor taps; walk-up goals pass `false`; `moveTarget.door` is forced false when an `act` is set | Store: tap Cave Bat (130,362) from (166,197) → target (147,286), `door:false, act:enemy`; walked 710 ms into the Store fight, room unchanged |
| F58 | P2 | Keyboard | D-pad buttons were in the Tab order but only listen to pointer events; Enter/Space on a focused ▲◀▶▼ did nothing | D-pad buttons get `tabindex="-1"`; arrow keys remain the keyboard move | Tab cycle in play is Leave → (Interact) → Leave; ArrowRight moved the hero +39 px |
| F59 | P2 | Tap input | If the tapped enemy died while walking, arrival logged "Move closer." | Log only when the target still exists | code review fix; no live repro needed |
| F60 | P2 | CSS | `.dp-battle__hud { scrollbar-width: thin }` sat in a second, duplicated landscape media block | Merged into the single landscape block | one landscape media query at end of pass 14 rules |

Also changed for keyboard flow: the canvas has `tabindex="-1"` and gets focus in `showPlay()`, so after Continue the next Enter talks to the room instead of the hidden Continue button. Enter on the room with an enemy in range starts the fight; Tab then lands on ATTACK; Enter submits the round; after the result Tab reaches Leave then Return to the depths.

## 4. Click/tap-to-move: how it works and where it stops

- Tap floor: hero walks in 4 directions with a 22 px look-ahead against `room.solids`, slides along an obstacle on the free perpendicular axis, and stops within 10 world px of the point. A blocked point logs "That spot is blocked. Tap another spot or use the D-pad."; no movement for 900 ms logs "The way is blocked. Tap another spot or use the D-pad."
- Tap enemy, chest or ladder: the goal is 78 world px from the target (inside the 110 px interact range); on arrival `interactTarget` fires if the target is still within 112 px. A tap already within 96 px interacts at once. Walk-up goals never use the door lanes (F57).
- Tap a doorway: only plain floor taps use the door lanes. The goal sits past the door trigger on the nearest open lane of the wall; the hero keeps heading into the doorway until the server changes room, and the room change sends the stop input (F56).
- Cancellation: any key press, D-pad press, battle start or room change clears auto-move and releases the server input. Floor taps do not start a fight on pass-by; only the Interact button, the `e` key, Enter on the canvas, or a tap on the enemy itself does.
- Limits (by design): steering is local, not a path-finding grid. It handles convex obstacles and door lanes, but a U-shaped pocket or a target inside a prop pocket can stop with the blocked message. The stop point is fixed at 78 px, so for two enemies standing on almost the same spot the hero stops 78 px from the tapped one and can be within range of both; the fight is with the tapped enemy. With no auto-move active, the server moves the hero only while a direction is held.

## 5. Golden Sun comparison and improvements

Golden Sun on GBA has no pointer input at all: the field and battle are D-pad + A/B/Start only, every menu wraps, and the selected option is always visible. Ports (Wii U, Switch Online) keep that scheme. On a 240×160 screen every sprite is large, so Golden Sun never needs a 26 px touch target or a sideways-scrolling party bar; party status lives on a dedicated status screen instead.

| Point | Golden Sun | Legend of Promise now | Improvement to queue |
| --- | --- | --- | --- |
| Keyboard-only menus | 100 % by D-pad + A; no focus glitches | Works after F46/F46b/F47/F58: title, lobby, play, battle and Return by Tab/Enter; arrow keys move | Keep as a smoke check; add Enter/Space activation check to browser tests |
| Pointer input | None (GBA) | Tap-to-move, tap-to-interact, tap-to-fight, tap doors (F53/F53b/F56/F57) | Ahead of Golden Sun on touch; add a short "tap a spot to walk" hint the first time |
| Battle commands on phone | 4 fixed commands, always visible | 8 commands, 34 px tall, readable, one column | Consider 2 columns at 360 px so ATTACK/ITEM sit higher for the thumb |
| Party HUD | Dedicated status screen | Sideways-scrolling cards; 5 cards on 352 px shows ~2.5; no scroll hint | Add a page/scroll cue or a compact 2-row wrap, or a TAME tab like Golden Sun's status pages |
| Name labels | Sprites only, no floating names needed | Floating names + HP bars, now constant size (F55) | Resolve label overlap: "Ember Wisp" and "YOU" collide when the hero stands near it; Depth Golem and Dry Husk shared nearly the same spot in room 1 and their labels overlapped |
| Landscape touch targets | N/A (buttons) | D-pad buttons 30 px, action 32 px at 640×360 | Below the 44 px touch guideline; add swipe/drag on the canvas as an alternative to the D-pad |
| Battle overlay in landscape | Fixed layout | "Choose a command." overlaps the hero's floating "PP 109/109" label when the hero stands mid-left | Move combatant labels off the message band in landscape |
| Focus after battle | N/A | After Return, focus falls to `body`, next Tab starts again at Leave | Focus the canvas again after Return |
| Story-mode field | Same tap-free GBA layout | Hour 6 checked only the Depths overlay; story mode at 360×640 was not re-audited by me (the review checked title NEW, dialogue and field at desktop only) | Audit title NEW/LOAD story flow at small viewports in Hour 7 |

## 6. Pass 14 changes

- `src/play/depths-client.js`: F45/F45b `positionLog` + `ResizeObserver`; F46/F47/F58 `onKeyDown` button guard, `trapFocus`, D-pad `tabindex="-1"`; F52 `showResume` and resume block; F53/F53b/F56/F57/F59 `handleCanvasClick`, `clampWalkPoint(x,y,me,allowDoor)`, `startAutoMove`, `updateAutoMove`, `clearAutoMove` (now calls `haltAutoInput`), `solidAt`, `roomBoundsNow`, `haltAutoInput`, `interactTarget`; F55 `labelK` in `tag()`, enemy bars and actor labels; canvas `tabindex="-1"` and focus on `showPlay`.
- `src/play/engine/input.js`: F46b Enter/Space skip for focused controls.
- `src/play/play.css`: pass 14 block — `.dp-resume`, compact title (two media queries), phone battle (≤560 px), landscape play and battle (`max-height:520px` landscape, single block with thin battle HUD scrollbar), `.dp-canvas:focus`.
- `src/play/main.js`: debug accessor `window.lop.depths()`.
- No worker or game-rule changes this hour.

## 7. Checks, deploys, versions

- `npm test`: 37/37 pass (ran after the input.js fix and again after the last client patch).
- `npm run typecheck`: exit 0. `npm run build`: exit 0, bundle `index-DpWSNEtj.js`.
- Pages production deploy `a687e40f` → `https://legend-of-promise.pages.dev/play` serves `assets/index-DpWSNEtj.js`. Earlier pass-14 deploys (`720f2333`, `5fb99775`, `3f8158d9`, `a4492902`, `6abbc53a`, `d3d5725f`, `8bd48a1f`, `d3b81e7d`, `152c7950`) are superseded.
- Worker `23f1ff50-d634-49f9-924f-76c316862575` unchanged; the 113-check smoke was not rerun this hour.
- Live `/status` after the runs: characters 33, online 0, activeBattles 0, deepestDepth 13.
- Test hero after Hour 6: `BuffyHour1` Lv 8, depth 13, room 2 (Store), (153,288), HP 121/243, PP 86/109, EXP 973/3840, gold 5,603, loot 197 stacks (includes a Hollow Husk Egg); floor 13 rooms 0–2 cleared, 5 monsters left (4 in room 3 Chest Dais, 1 in room 4 Ladder Pit). `BuffyHour4` unchanged (Lv 1, depth 8 room 0, floor cleared).

## 8. Not verified

- Real phones and real touch hardware: all touch checks used Playwright touch/mouse events in a mobile-emulated Chromium.
- Screen reader output; only `aria-label` on the canvas and focus order were checked.
- Story-mode field, dialogue and menus at 360×640 / 320×568 / 640×360 (Hour 6 covered the title screen and the Depths overlay; the review ran a desktop-only keyboard check of title NEW, dialogue and field).
- Pointer hover, mouse wheel and right-click behaviour on the canvas.
- Landscape battle on a touch device with overlay scrollbars after the final 78 px command-column change (desktop 640×360 measured at +10 px gap; touch math gives +18 px, not re-measured live).
- Local smoke 113 (worker untouched this hour).

## 9. Hour 7 plan (Story content & save hour)

- Story-mode first hour audit at 360×640 and desktop: NEW/LOAD/continue, dialogue and choices by keyboard and touch, quest log, save slots, what is saved and what resets.
- Carry-overs: F31 per-hero floors (needs Smokey), F42 duel bracket + F43 pause rules (needs Smokey), F32 forge cap, F33 gear compare, F35 defeat rule decision (PvE defeat keeps loot and XP and full-heals at the floor entrance — measured again this hour), F36 PP refill, F37 Rift Chimera, F38/F39 small UI, F6/F7 item text and sheet max HP, F20 rule rulings.
- New from Hour 6: label overlap and stacked monsters in room 1, HUD sideways scroll cue, "Choose a command." vs floating labels in landscape, focus canvas after Return, 30 px D-pad touch targets in landscape, story-mode small-viewport layout, one shared helper for the button/Enter guard across `input.js` and `depths-client.js`.
