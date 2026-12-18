# Legend of Promise — Reference Games Research (DRAFT)

- Report date: 2026-12-17 (requested by Smokey). Written 2026-12-18.
- Status: DRAFT research notes. No code changes. Nothing deployed.
- Product name: **Legend of Promise** (LOP).
- Scope: 15 web pages about Golden Sun 1 and 2, The Legend of Zelda: A Link to the Past, retro JRPG design, Asda Story, and Regnum Online (Champions of Regnum).
- Unchanged on purpose: turn timer, formation switching, depth-10 boss tuning, Floor 1 lush remake, and Bogey's Golden Clouds work.
- **Firecrawl follow-up pass (2026-12-18)**: 12 more sources are merged in the companion file [2026-12-17-reference-games-firecrawl.md](2026-12-17-reference-games-firecrawl.md) and summarized at the end of this report. Ideas found only by the Firecrawl pass are marked **NEW (Firecrawl)**. The companion file notes the 10 full scrape URLs plus 2 snippet sources that Firecrawl actually read.

## How to read this report

1. **Sources**: each page has its URL, title, what it says, and one idea for Legend of Promise.
2. **Ranked ideas**: the best fits for Legend of Promise, tied to real files and systems in this repo. Each has a work size (S, M, L) and why it helps the player.
3. **What to hold**: rules that need Smokey's decision before any work starts.

Work size guide: **S** = a short pass in one or two files. **M** = a new panel, small server change, or a few linked files. **L** = new content or a rule change that needs a plan and approval.

## Sources

### 1. Golden Sun Basics: Djinn, Summons and Field Psynergy
- URL: https://gemelog.jp/en/games/golden-sun/basics
- Site: gemelog (game guide)
- What it says:
  - A Djinni has three states. **Set** counts toward stats and class and can be unleashed in battle. **Standby** means the Djinni was unleashed, its Set bonus is off, and it can fuel a summon. **Recovery** means it was used in a summon and is not usable for some turns.
  - Field abilities match a landmark. Move pushes crates, pillars and statues. Whirlwind clears vines and bushes. Frost freezes a puddle into a platform. Reveal shows hidden footholds. Growth grows sprouts. Douse and Halt clear tornadoes and fleeing Djinn.
  - Some field abilities come from the character. Some come from an item or a different Djinn setup.
- Idea for Legend of Promise:
  - Legend of Promise already has Djinn with set, standby and recovering states (`workers/depths-room/game.js`, `src/play/depths-client.js`). Add a one-line plain-words legend in the battle and formation panels: "Set = stats on. Standby = summon fuel. Recovering = back in N turns." This teaches the rule where it matters, like the guide table does.
  - The field-obstacle table is also a good model for small world "spots" that react to one hero element or item. Use it later for soft gates, not for extra battle rules.

### 2. Battle — Golden Sun Universe
- URL: https://goldensunwiki.net/wiki/Battle
- Site: Golden Sun Universe wiki
- What it says:
  - Primary commands are Fight, Switch (when the party has more than four members), Flee, and Status. Secondary commands are Attack, Psynergy, Djinn, Summon, Item, and Defend.
  - Input order is not the same as speed order. Speed decides who acts first.
  - Options the player cannot use show in red. Unusable Psynergy shows in gray.
  - Summon only appears when the party has standby Djinn. A summon button can still be picked, and the character then gets a "not enough standby Djinn" message. Faster characters can unleash Djinn first to set up a slower summoner.
  - Defend halves damage. If an attack target dies before the actor's turn, the actor defends automatically.
- Idea for Legend of Promise:
  - Copy the clarity, not the turn timer. In the Legend of Promise battle command panel (`src/play/depths-client.js`), show disabled actions clearly and say why: "needs 1 more standby Djinn", "not enough PP". In the server (`workers/depths-room/game.js`), keep the auto-defend fallback when a chosen target is already down. Players lose fewer turns to hidden rules.

### 3. Golden Sun – Djinn/Class Mechanics FAQ
- URL: https://gamefaqs.gamespot.com/gba/468548-golden-sun/faqs/15080
- Author: Terence (GameFAQs)
- What it says:
  - The class system comes from how the player gives Djinn to each character. Up to 7 Djinn on one character can open up to 22 classes per character.
  - The visible stat is `(Base Stat + Djinni Bonus + Equip Bonus) * Class Bonus`.
  - A new class changes stats by a large amount and changes which abilities the character can use. The exact Djinni in a set matters too, not just the element count.
  - Choosing classes for one hero takes Djinn away from another, so party setup is a trade-off.
- Idea for Legend of Promise:
  - Build an out-of-battle "loadout preview" card. Show the hero's stats and skills now, then show what changes if a different Tame or Djinn is set. Legend of Promise already stores `djinn`, `tames` and `team` on each character (`workers/depths-room/game.js`). The current formation view (`src/play/depths-client.js`) is read-only, so a preview card fits without changing battle actions. This is the best way to teach the setup game without forcing players into menus mid-fight.

### 4. Overworld Overload: An Analysis of Link to the Past's Light World, Part 3
- URL: https://www.gamedeveloper.com/design/overworld-overload-an-analysis-of-link-to-the-past-s-light-world-part-3
- Author: Benjamin Marshalkowski (Game Developer)
- What it says:
  - The opening is tightly guided so the game can teach controls. After the intro, about 60% of the map opens up.
  - "Available to visit" is not the same as "available to use in a meaningful way". Players can reach a dungeon or item early and see that they lack the right tool.
  - Item gates set the flow. After the second dungeon, the player has tools for almost the whole map.
  - Only one main item comes from a main dungeon. Other key items come from towns, side trips and small quests.
  - Sparse gates give a stronger feeling of freedom than many small locks.
- Idea for Legend of Promise:
  - For the shared overworld (`src/play/world100.js`, `src/play/data.js`, `src/play/instances/*.json`), let players walk into later tiles early when possible, but show a clear reason when a path or place is locked. A sign, a guard line, or a short "needs ..." note is better than an invisible wall. This keeps the world open while still making progress feel real.

### 5. Dungeon Design: Self-Contained Adventure Spaces
- URL: https://gamedesign.gg/articles/dungeon-design
- Site: GameDesign.gg
- What it says:
  - A Link to the Past set the common dungeon pattern: map, compass, big key, one unique item, and a boss that is weak to that item.
  - The item usually appears about two-thirds of the way in, after several rooms have shown the barrier it can pass. The last third practices the item. The boss is the final test.
  - "Show the lock before you give the key." A door the player cannot open yet is a question. A key found before the door is just an item.
  - Every room should have a job: combat, puzzle, travel, hub, reward, or rest. Three rooms of the same job in a row feel flat.
  - A generated floor still needs an arc: entrance, build-up, and a choice about when to go deeper. Teach the rules of the systems, since the map itself cannot teach a fixed sequence.
- Idea for Legend of Promise:
  - LEGENDS DEPTHS already has the right loop: clear monsters, unlock the chest, open the chest, unlock the ladder (`workers/depths-room/game.js`, `floor-layouts.js`). Make the lock visible from the start of the floor and add a small room progress row in `src/play/depths-client.js`: room dots, chest state, ladder state. Show what each room is for: "entry", "fight", "vault". This fits the existing 5-room floors and helps players read a new floor in seconds.
  - Make the depth-10 boss test the floor's theme (for example, its weak element or a hazard) instead of only having more HP. Keep all depth-10 numbers DRAFT until Smokey approves.

### 6. 30 Years Later: A Link to the Past is as Legendary as Ever
- URL: https://goombastomp.com/a-link-to-the-past-30-year-retrospective
- Site: Goomba Stomp Magazine
- What it says:
  - The intro moves fast. The player is in a dungeon before getting a sword, and exploring Hyrule within an hour.
  - The early world is dense with secrets: heart pieces, bottles, upgrades. It feels like a full game before the main story starts.
  - The Light World has a fixed dungeon order. The Dark World lets the player take levels 2 through 7 in many orders, so replays differ.
  - Regions have strong themes and landmarks. Kit upgrades visibly change the hero.
  - The game mostly shows instead of tells. Real consequences exist: one late boss needs the Ice Rod, and a player without it must go back for it.
- Idea for Legend of Promise:
  - Show growth on the hero and in the HUD. A weapon tier, a small badge, or a floor record ("deepest: 11") gives the player a visible sign of progress, like Link's shield and tunic changes. Legend of Promise already saves `deepestDepth` (`workers/depths-room/game.js` leaderboard and character state).
  - Give each depth a clear theme name at entry and let some optional side rooms hold a small secret reward. Keep the depth-10 boss as the fixed checkpoint.

### 7. The Zeboyd Games Approach to JRPG Design
- URL: https://www.gamedeveloper.com/design/the-zeboyd-games-approach-to-jrpg-design
- Author: Robert Boyd (Game Developer)
- What it says:
  - Four goals: depth, accessibility, density, customization.
  - Fast turn-based combat matters. Cut long animations and load times, not strategy. Keep new monsters, skills and areas coming, and keep grinding low.
  - Accessibility: save anywhere, difficulty choices, and a limited number of retries on a lost fight.
  - Each area can have a limited number of random fights. After the limit, random fights stop, and the player can still pick a fight on purpose.
  - Enemy power rises each round, so "heal and attack forever" stops working and players must win with speed and efficiency.
  - If the player finds a fun way to play (for example, clearing all fights first), let them. Respect the player.
- Idea for Legend of Promise:
  - Legend of Promise already shows enemies on the map, so the "encounter limit" lesson is mostly done. Copy the other parts: cut waiting in battle messages and menus, and keep each floor's enemy mix fresh (multiple groups, an early mini-boss such as the vault guard in `generateFloor`). A rising-pressure rule for long fights is a battle tuning change, so ask Smokey before touching it.

### 8. Re-imagining JRPG: Designing for Mobile Audiences (Part 2)
- URL: https://www.gamedeveloper.com/design/re-imagining-jrpg-designing-for-mobile-audiences-part-2-
- Site: Game Developer
- What it says:
  - Mobile play happens in small bursts. Scenes and jokes should stand alone so the player keeps context.
  - Have at least two save slots (A/B). That way a player can hand the phone to a friend without erasing a run.
  - Auto-save, with no need to think about manual saving. A phone call or a closed tab should not cost progress.
  - No random encounters. Let players pick targets. Unavoidable fights can show an accept/cancel prompt when possible.
  - Use small visual animations and clear on-screen cues, because many mobile users play with sound off.
  - Decide features in three lists: Must have, Nice to have, Not needed. Keep the core cast small.
- Idea for Legend of Promise:
  - The field save uses one key, `legend-of-promise.save.v1` (`src/play/engine/save.js`). `saveNow` runs on map changes and some actions (`src/play/main.js`, `src/play/scenes/world.js`), but there is no second slot and no save on tab hide.
  - Add a second slot plus auto-save on `visibilitychange` / `pagehide`. Show the saved time and place on the title screen. `save.js` already stores `savedAt`, but `loadGame` throws it away. This is a small change that helps every phone player.
  - Keep damage flashes and text cues strong, because sound is often off.

### 9. JRPG Pacing: Why Older JRPGs Still Feel Better to Play
- URL: https://neta.art/blog/jrpg-pacing-why-older-jrpgs-hold-up
- Site: Neta Studio
- What it says:
  - The old loop has four beats, each with a different job: town (restock, info, tone), road (test the build), dungeon (drain resources, pose a space problem), save (a place to stop).
  - Healthy lengths: town 3 to 6 minutes, road 5 to 10, dungeon 15 to 25, save 1 screen. Do not merge town into road.
  - Encounters should follow a fair, learnable budget. Do not fire a fight within 2 seconds of a zone change or a save prompt, or right after a menu closes.
  - Menu speed matters. A good command cycle is about 1.5 seconds. A normal fight should last about 20 to 35 seconds, with 30 to 60 seconds of walking between fights.
  - If a normal fight needs a second heal, it is a boss. Move it or cut its HP by about 40%.
  - Save points are a promise that the player can stop. Quest markers can erase the town beat if the town has nothing useful to say.
- Idea for Legend of Promise:
  - In `src/play/scenes/world.js`, add a short grace window after map load, warp, dialog close, or menu close before an encounter spot can trigger. This is a small fairness fix.
  - Time the battle loop in `src/play/scenes/battle.js` and `src/play/depths-client.js`: count seconds from menu open to command confirm, and check floor fights against the 20 to 35 second target. Cut text and animation waits, not strategy.
  - Give Home Base and each depth entry a clear "safe" feel: a rest/save marker and useful NPC lines. Do not add a marker that skips NPC talk.

### 10. Asda Story Review for PC: Asda Story: WoW that Won't Steal Your Sowel
- URL: https://gamefaqs.gamespot.com/pc/949623-asda-story/reviews/136185
- Author: crawlerxp (GameFAQs)
- What it says:
  - Cute, bright early monsters contrast with darker later enemies.
  - Instanced dungeons start around level 17. They have their own quests, monsters, bosses and gear and need about two or three players at level.
  - Field bosses spawn about every hour in many areas and drop unique items. Elite maps add sub-bosses, bosses and a summonable superboss.
  - The Soulmate system gives two players a shared XP bar, special skills (heal, revive, buffs) and an "apple" that stores XP from kills together.
  - The Soul Guardian meter fills in battle. At half it can do a special attack. At full it gives class buffs.
  - Quest tracking shows up to 5 quests. Pets come from eggs and give stat bonuses. Titles come from many actions, such as kills, digging or dancing.
  - Chat has color-coded modes: world, trade, party finder, whisper, soulmate. World chat has a 30-second cooldown, which cuts spam.
  - Job advances come at levels 5, 20 and 40. Threat/aggro makes tanking matter.
- Idea for Legend of Promise:
  - Tame eggs already drop: `applyPveVictory` in `workers/depths-room/game.js` gives an 18% Hollow Husk Egg and a 6% Tame join, up to 4 Tames. There is no hatch or Tame panel yet. Add a hatch step and a "merge 3 duplicates" Tame upgrade so the drops have a clear payoff.
  - Add a quest tracker for up to 5 quests. Legend of Promise already has produce, potion and smith hand-ins in `src/play/home-base.js` and draft quest data in the instance files.
  - Add a 30-second cooldown for any shared-room shout/room chat. It is a proven spam fix from this review.
  - A Tame/Djinn burst meter is a battle rule change. Sketch it only after Smokey rules on battle systems.

### 11. Asda Story – Impression
- URL: https://archive.rpgamer.com/games/mmo/asdastory/asdastoryimp.html
- Author: Anna Marie Neufeld (RPGamer)
- What it says:
  - The look is cute, but the build choices are serious. Three classes each have three skill trees, and points are hard to refund.
  - Click-to-move and click-on-map travel can walk the hero across zones, including through portals.
  - Soul Mates gain powers over time. These include teleport, a healing spell each partner can use, and a spell that gives the offline partner XP so the pair stays close in level.
  - Introducing a Soul Mate is optional. The game works alone, and the bond gives an extra edge.
- Idea for Legend of Promise:
  - Legend of Promise has agent companions and rivals (`AGENT_ROLES` in `workers/depths-room/game.js`: companion, guide, rival, merchant, and more). A light "bond" track for a companion could mirror this: shared kills fill a small meter; a full meter gives a once-per-floor assist, such as a call-to-companion or a small heal. Offline XP for a companion would need a server rule and a cap. Mark this M or L and ask Smokey first, because it changes party power.

### 12. My Asda Story USA Guide
- URL: https://asdastoryfan.proboards.com/thread/3/asda-story-usa-guide
- Author: Memo (Asda Story fan forum)
- What it says:
  - The channel select screen shows diamonds for how full each channel is. The guide notes only 3 channels at that time.
  - The mini-map shows party members in green, the soulmate in pink, and the player as an arrow. A channel changer sits above the map.
  - Dungeons sit on separate maps inside the open fields: Queen's Palace in Rein River, Castle of Chess in Silaris, and so on. Dungeon levels are a few levels above the field.
  - A party takes up to 6 players. The party UI shows a leader star and a "share target" sword. Players can follow a party member. If the leader leaves, a new leader is picked.
  - `Q` opens quests. `U` opens soulmate, clan, friends and who tabs. Friends are listed with map and channel.
  - Moving Crystals in towns and fields cost gold and move the player to another map. Faction war is won by holding bases.
- Idea for Legend of Promise:
  - The shared world room already accepts any room id (`public/_worker.js`, `docs/WORLD-ROOM.md`), and a room status route already reports player counts. Add a channel picker with 2 or 3 rooms (for example `overworld-1`, `overworld-2`, `overworld-3`) and show how full each one is. Friends see each other's channel.
  - Add party/companion dots to the room view and a small list of who is online. The Asda mini-map colors are a simple, readable model.

### 13. Game Overview — Regnum Online Wiki
- URL: https://regnum.fandom.com/wiki/Game_Overview
- Site: Regnum Online Wiki (Fandom)
- What it says:
  - The game centers on realm vs realm (RvR) PvP in a non-instanced open War Zone. Players fight for forts and castles and control key points such as bridges and grinding spots.
  - There are three realms: Syrtis, Ignis and Alsius. Each realm has a Beginner's Area, an Inner Realm and a War Zone, divided by a wall and gate.
  - A player can enter the War Zone after level 10, but the game recommends waiting. Most players are useful in the War Zone around levels 40 to 50.
  - Each class picks one of two subclasses at level 10, one more offensive and one more supportive: Marksman/Hunter, Warlock/Conjurer, Barbarian/Knight.
  - The long-term goal is an invasion: steal 4 enemy gems and place them in the Gem Portal to open a reward area. Each realm has its own quests, bosses and special items.
- Idea for Legend of Promise:
  - The three-zone shape maps well to Legend of Promise: Home Base is the safe area, the shared overworld is the PvE/co-op area, and LEGENDS DEPTHS is the shared PvPvE area. Make the boundary explicit at the Depths gate: a short warning that PvP challenges happen inside, the reward and loss rule (loot and XP pool only), and a suggested level.
  - Consider a level band for PvP challenges in `workers/depths-room/game.js` (for example, a new character cannot be challenged before level 5). This is a rule change and needs Smokey.

### 14. PvP and PvE in Champions of Regnum
- URL: https://www.championsofregnum.com/index.php?l=1&sec=2&subsec=2
- Site: official Champions of Regnum site
- What it says:
  - Each zone has a clear job. The Beginner's Area is safe and its town quests teach the game and the region story.
  - The Inner Realm is tougher, with harder quests and hostile creatures. Players can follow the story or team up with friends and parties.
  - The War Zone is open PvP. The three realms fight over forts and castles, and players often join a clan and defend their land here.
  - Players can always move between zones and regions and choose how to play.
- Idea for Legend of Promise:
  - Put a short zone-purpose line in each Legend of Promise HUD: Home Base "safe: restock and quests", shared overworld "explore and fight monsters", Depths "shared dungeon: loot and PvP". Label the Depths entry as a war zone and Home Base as safe. This is a small text/UI change in `src/play/home-base.js`, `src/play/scenes/world.js` and `src/play/depths-client.js`, and it helps players know what they are walking into.

### 15. Champions of Regnum Game Review
- URL: https://mmos.com/review/champions-of-regnum
- Author: MMOS.com staff
- What it says:
  - Good: varied PvP, skill matters more than group size, and skill trees allow different builds.
  - Bad: clunky interface, PvE feels like an afterthought, long runs back after death, and heavy grinding to reach PvP.
  - Monsters show "easy, normal, hard, challenging, impossible" labels instead of levels. Most monsters are not aggressive, so players pick their fights.
  - Healers are useful in PvP early. A small world keeps the action focused.
  - Travel is slow without a mount, which feels like pressure to pay.
- Idea for Legend of Promise:
  - Copy the plain danger words. Show a short threat word next to enemy names or HP in LEGENDS DEPTHS (`src/play/depths-client.js`), based on the enemy's stats against the player. Players can pick a fight with better context.
  - Keep Legend of Promise's generous defeat rule: a PvE loss keeps all loot and XP, and the hero wakes at the floor entrance with full HP and PP (`applyPveDefeat` in `workers/depths-room/game.js`). This review shows why a long run back is a bad penalty.
  - Do not copy the clunky interface or travel friction.

## Ranked improvements for Legend of Promise

Each idea is ranked by fit with what already exists, player value, and low risk. Work size: S, M, or L.

| # | Idea | Source | Where it fits in this repo | Size | Why it helps the player |
| --- | --- | --- | --- | --- | --- |
| 1 | Two save slots, auto-save on tab hide, and show saved time/place on the title | Mobile JRPG Part 2; Neta pacing | `src/play/engine/save.js`, `src/play/main.js`, `src/play/ui.js` | S–M | Phone players lose less progress when the tab closes or a call comes in. A friend can start a new run without erasing the old one. The save data already has `savedAt`, so the title can show it. |
| 2 | Show the floor lock first: room progress dots, chest/ladder state, and room jobs on each Depths floor | Dungeon Design; ALttP retrospective | `src/play/depths-client.js`, `workers/depths-room/game.js` (`generateFloor`), `floor-layouts.js` | S–M | Players see what is left and why the vault is closed. No rule change: clear monsters, open chest, unlock ladder. It also gives a new 5-room floor a clear arc. |
| 3 | Enemy threat words and clear "why disabled" battle options | Regnum wiki; GS wiki Battle; MMOS review | `src/play/depths-client.js` battle panel and enemy list, `workers/depths-room/game.js` (`validateBattleAction`, enemy `weak`, `isBoss`) | S | Players can pick targets with better info and stop wasting turns on actions that cannot work. Keep the turn timer and formation rules unchanged. |
| 4 | No ambush grace window after map load, warp, dialog close, or menu close | Neta pacing | `src/play/scenes/world.js` encounter checks, `src/play/main.js` transitions, `map.encounter` in `src/play/data.js` | S | A fight in the first second after a screen change feels unfair. A short safe beat makes the road and the world feel fair. |
| 5 | Quest tracker for active hand-ins and world quests (up to 5) | Asda Story review; Asda guide | `src/play/home-base.js` quests and hints, `src/play/ui.js` HUD, `src/play/scenes/world.js` quest lines, instance `quest` data | M | Players stop forgetting which item goes to the produce, potion, or smith vendor. It also gives draft world quests a visible home. |
| 6 | Tame eggs hatch, and duplicate Tames can merge or evolve | Asda Story review; GamesIndustry update (pet evolution) | `workers/depths-room/game.js` (`applyPveVictory` egg and Tame drops, max 4 Tames), `src/play/depths-client.js` Tame list, Home Base UI | M | The 18% Hollow Husk Egg drop has no payoff today. Hatching and merging give Tames a collection goal and a reason to keep fighting deeper. |
| 7 | Channel picker for the shared world room with population count | Asda Story review; Asda guide | `public/_worker.js` and `docs/WORLD-ROOM.md` (room id routing and status), `src/play/room.js` | M | The room route already takes any room id. Channels keep the shared world alive without crowding and let friends meet on the same channel. |
| 8 | Party/companion presence: online list, channel of friends, colored dots | Asda guide; Asda Story impression | `src/play/room.js`, `docs/WORLD-ROOM.md` room snapshot/log, Depths players list in `src/play/depths-client.js` | M | Players can find each other and see who is nearby. This is a first small social step before a full party system. |
| 9 | Zone purpose labels and a clear PvP warning at the Depths gate | Official Champions of Regnum page; Regnum wiki | `src/play/home-base.js` gate text, `src/play/depths-client.js`, `workers/depths-room/game.js` challenge rules | S | Players know Home Base is safe and Depths is a shared PvPvE zone before they walk in. A level band (for example, no PvP below level 5) protects new players, but needs Smokey. |
| 10 | Out-of-battle loadout preview for Djinn and Tames (stats and skills before/after) | GS Djinn/Class FAQ; GS Basics | `src/play/depths-client.js` formation view, `workers/depths-room/game.js` hero stats, `djinn`, `tames`, `team` | M | It teaches the class-like trade-off of set Djinn/Tames without changing battle flow. The formation view is read-only today, so this starts as a preview. Ask Smokey before any real switch action. |
| 11 | One theme lesson per floor, and make the depth-10 boss test that lesson | Dungeon Design; ALttP retrospective | `workers/depths-room/game.js` `FLOOR_THEMES` and boss block, `floor-layouts.js`, `src/play/depths-client.js` | M–L | Floors feel like places with a purpose, and boss fights feel earned. Depth-10 boss numbers and Floor 1 remake stay DRAFT for Smokey. |
| 12 | Save/safe beat at each depth entry and Home Base, with a quick return to the floor entry | Neta pacing; Regnum review | `workers/depths-room/game.js` entry point and `respawnAtEntry`, `src/play/depths-client.js`, `src/play/home-base.js` | S | Players get a clear place to stop and regroup. Keep the current generous PvE defeat rule. |
| 13 | Visible progress on the hero and title badges for deeds | ALttP retrospective; Asda Story review | `src/play/depths-client.js` hero HUD, `workers/depths-room/game.js` `deepestDepth`/leaderboard, `src/play/home-base.js` equipment list | M | Players see their growth, not only a depth number. Titles give small optional goals. |
| 14 | Shared-room chat modes with a 30-second shout cooldown | Asda Story review; Asda guide | `docs/WORLD-ROOM.md` talk/log, `src/play/room.js`, `public/_worker.js` | M | A shout channel with a rate limit helps players ask for help without spam. Keep normal talk as it is. |
| 15 | A weekly or daily shared-world goal marker (for example, a goal depth) | Regnum wiki (invasions) | `docs/WORLD-ROOM.md` room alarm/state, `workers/depths-room/index.js` status/leaderboard | L | Gives the shared world a common target. This is the largest idea and is not needed for the first pass. |

### Top 10 from the table
1. Two save slots, auto-save on tab hide, and a saved time/place label.
2. Show the floor lock first with room progress dots and room jobs.
3. Enemy threat words and clear "why disabled" battle options.
4. No-ambush grace window after map load, warp, dialog close, or menu close.
5. Quest tracker for active hand-ins and world quests.
6. Tame egg hatch and duplicate Tame merge/evolve.
7. Channel picker for the shared world room with player counts.
8. Party/companion presence list with channel and colored dots.
9. Zone-purpose labels and a clear PvP warning at the Depths gate.
10. Out-of-battle loadout preview for Djinn and Tames.

## What to hold for Smokey

- **Turn timer**: do not invent one. Still waiting on Smokey's ruling. The pacing ideas above are about menu speed and grace windows, not turn time.
- **Formation switching**: the formation view stays read-only until Smokey decides how switching works. Idea 10 is only a preview card.
- **Depth-10 boss tuning** and the **Floor 1 lush remake**: stay DRAFT. Idea 11 must not change boss numbers.
- **PvP level band** (idea 9): this changes who can be challenged. Needs a rule from Smokey.
- **Tame merge stats** (idea 6): needs a small rule for cost, level, and stat gain before coding.
- **Bond/offline XP for companions** (source 11): changes party power and needs a server rule. Hold until Smokey wants a companion system.
- **Battle rule changes** (for example, rising enemy power per round from source 7): hold until Smokey wants battle tuning work.
- **Bogey's Golden Clouds batches** and **Navi's pending items**: not touched by this report.

## What not to copy

- Regnum's long run back after death and its feeling that PvE is an afterthought. Legend of Promise's defeat rule (keep loot and XP, wake at floor entry with full HP) is better.
- Asda Story's heavy cash-shop and travel friction. Keep Legend of Promise free of paid travel pressure.
- Quest markers that skip the town beat. Keep NPC talk useful and let the player read the world.
- Unavailable actions with no reason. Show the cost or missing state instead.
- Invisible walls in an open world. Show the lock or the reason.

## Checked pages (all 15)
1. https://gemelog.jp/en/games/golden-sun/basics
2. https://goldensunwiki.net/wiki/Battle
3. https://gamefaqs.gamespot.com/gba/468548-golden-sun/faqs/15080
4. https://www.gamedeveloper.com/design/overworld-overload-an-analysis-of-link-to-the-past-s-light-world-part-3
5. https://gamedesign.gg/articles/dungeon-design
6. https://goombastomp.com/a-link-to-the-past-30-year-retrospective
7. https://www.gamedeveloper.com/design/the-zeboyd-games-approach-to-jrpg-design
8. https://www.gamedeveloper.com/design/re-imagining-jrpg-designing-for-mobile-audiences-part-2-
9. https://neta.art/blog/jrpg-pacing-why-older-jrpgs-hold-up
10. https://gamefaqs.gamespot.com/pc/949623-asda-story/reviews/136185
11. https://archive.rpgamer.com/games/mmo/asdastory/asdastoryimp.html
12. https://asdastoryfan.proboards.com/thread/3/asda-story-usa-guide
13. https://regnum.fandom.com/wiki/Game_Overview
14. https://www.championsofregnum.com/index.php?l=1&sec=2&subsec=2
15. https://mmos.com/review/champions-of-regnum

Extra pages skimmed for background only (not counted in the 15): Regnum Online Wiki Classes, Wikipedia entries for Asda Story and Champions of Regnum, a GamesIndustry.biz Asda Story update note, and the Nintendo Japan Djinn/class page. Their points were not needed for the final ranking.

## Firecrawl follow-up pass (added 2026-12-18)

Full source records and the merged ranked list are in [2026-12-17-reference-games-firecrawl.md](2026-12-17-reference-games-firecrawl.md). This section is the short merge for readers of this file only.

### Sources Firecrawl actually read
- https://en.wikipedia.org/wiki/Golden_Sun
- https://en.wikipedia.org/wiki/Golden_Sun_(video_game)
- https://en.wikipedia.org/wiki/Golden_Sun:_The_Lost_Age
- https://en.wikipedia.org/wiki/The_Legend_of_Zelda:_A_Link_to_the_Past
- https://www.vg247.com/a-link-to-the-past-deep-dive-part-4-why-a-link-to-the-pasts-dungeons-were-perfect
- https://en.wikipedia.org/wiki/Asda_Story
- https://mmos.com/games/asda-global
- https://regnum.fandom.com/wiki/Game_Overview
- https://www.championsofregnum.com/index.php?l=1&sec=2&subsec=10
- https://www.championsofregnum.com/index.php?l=1&sec=2&subsec=9
- https://sinisterdesign.net/12-ways-to-improve-turn-based-rpg-combat-systems/
- QoL snippets: https://www.reddit.com/r/JRPG/comments/164h5oa/quality_of_life_features_a_modern_jrpg_absolutely/ and https://www.dualshockers.com/jrpgs-that-aged-like-milk/

### Highlighted new ideas from the Firecrawl pass
These are in the merged ranked list in the companion file. Rank numbers below are from that merged list.

| Rank | New idea | Source | Legend of Promise hook | Size |
| --- | --- | --- | --- | --- |
| 2 | Retarget a queued action to the next living enemy when its target is already down | Golden Sun: The Lost Age (Wikipedia) | `workers/depths-room/game.js` (`pickFoe`), `src/play/engine/battle.js` (`resolveEnemyTarget`). Both engines already retarget; make the rule clear, the same, and logged. | S |
| 7 | Self-contained floors: the floor's key or tool sits inside that floor | VG247 (Jeremy Parish) | `floor-layouts.js`, `generateFloor` in `workers/depths-room/game.js`, `src/play/depths-client.js` | S–M |
| 8 | Readable odd-color or odd-tile signals before puzzles | VG247 (Jeremy Parish) | `src/play/depths-client.js` room drawing, `floor-layouts.js`, art crops | S |
| 11 | Tames as set/standby class-and-skill engines | Golden Sun (2001) Wikipedia | `workers/depths-room/game.js` (`HEROES`, `tames`, djinn states), `src/play/depths-client.js` (`formationSlots`) | M–L (needs Smokey) |
| 12 | One small skill used in both battle and the field | Golden Sun series Wikipedia | `workers/depths-room/game.js` skills, `src/play/scenes/world.js` field spots, `floor-layouts.js` | M |
| 15 | Party markers on the map and party status | Champions of Regnum Parties and Clans | `docs/WORLD-ROOM.md` room snapshot, `src/play/room.js`, `src/play/depths-client.js` player list | M |
| 17 | Level brackets for shared threats | Asda Story Wikipedia; Regnum wiki | `workers/depths-room/game.js` challenge rules, `workers/depths-room/index.js`, `src/play/depths-client.js` | S–M (needs Smokey) |
| 18 | Enemy roles: bruiser, ranged, healer, buffer, ambusher | SinisterDesign; Asda Story criticism | `workers/depths-room/game.js` (`MONSTER_TEMPLATES`), `src/play/depths-client.js` enemy display | M (DRAFT, needs Smokey) |
| 19 | Titles over names for small deeds | Asda Story Wikipedia; Asda review | `src/play/scenes/world.js` nameplates, `src/play/depths-client.js` name tags, `game.js` character and leaderboard | S–M |
| 20 | Digging or gathering outside towns with level-scaled results | Asda Story Wikipedia | `src/play/scenes/world.js` interact, `src/play/data.js`, `src/play/home-base.js` inventory | M |
| 21 | Soul Mate style offline growth (stored XP for an offline partner) | Asda Story Wikipedia; RPGamer impression | `workers/depths-room/index.js` character storage, `docs/WORLD-ROOM.md`, `src/play/depths-client.js` | L (needs Smokey) |
| 22 | Multi-step group goals with partial rewards and a way to undo a step | Champions of Regnum Invasions guide | `workers/depths-room/index.js` room state and alarms, `docs/WORLD-ROOM.md` | L (needs Smokey) |
| 23 | Subclass split per tier (offensive or supportive) | Regnum wiki; Asda Story Wikipedia | `workers/depths-room/game.js` (`HEROES`, `BODIES`, `makeCharacter`), client and Home Base UI | L (needs Smokey) |
| 26 | Party quest credit for every member who takes part, plus a group bonus | Champions of Regnum Parties and Clans | `workers/depths-room/game.js` rewards, `src/play/home-base.js` quests | M–L (needs party design and Smokey) |
| 27 | Side objectives inside battles (protect, harvest, capture) | SinisterDesign | `workers/depths-room/game.js` battle setup, `src/play/depths-client.js` | M–L (needs Smokey) |
| 28 | Discipline-style progression (unlock and strengthen skills) | Regnum wiki | `workers/depths-room/game.js` hero skills and level-up | L (needs Smokey) |
| 29 | Socket gear (Sowels-style stat gems) | Asda Story Wikipedia | `src/play/home-base.js` equipment, `workers/depths-room/game.js` loot and shop | M–L |
| 30 | QoL pass: fast text, safe scene skip, clear next-step line, battle log | r/JRPG QoL thread; DualShockers; Neta pacing | `src/play/scenes/battle.js`, `src/play/depths-client.js`, `src/play/ui.js` | S–M |

### Merge notes
- Rank 6 in the merged list (one theme per floor, boss tests the lesson) combines pass-1 idea 11 with the Firecrawl VG247 read. Depth-10 boss tuning stays DRAFT.
- Rank 11 (Tames as class engine) and rank 13 (loadout preview) are linked. The preview card can come first without changing any battle rule.
- Rank 15 (party markers) expands pass-1 idea 8 (companion presence list). Rank 17 (level brackets) expands pass-1 idea 9 (PvP level band). Rank 19 (titles over names) expands pass-1 idea 13 (title badges).
- Rank 2 is a polish item, not a bug fix: both battle engines already retarget when a target dies. The server picks the first living enemy; the local engine picks a random living enemy.
- The Firecrawl notes also argue that a visible countdown is better than a hidden auto-guard for the turn timer. This stays a question for Smokey; no timer was invented.
- No code changes and nothing deployed in this follow-up pass. Bogey's Golden Clouds work was not touched.
