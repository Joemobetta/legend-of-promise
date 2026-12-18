# Legend of Promise — Reference Games Research, Firecrawl Pass (DRAFT)

- Report date: 2026-12-17. Written 2026-12-18.
- Follow-up to [2026-12-17-reference-games.md](2026-12-17-reference-games.md) (first pass, commit `4479797` on `main`).
- Input: attached `firecrawl-reference-notes.md` (Firecrawl scrape/search pass, 2026-12-17).
- Status: DRAFT research notes. No code changes. Nothing deployed.
- Product name: **Legend of Promise** (LOP).
- Unchanged on purpose: turn timer, formation switching, depth-10 boss tuning, Floor 1 lush remake, and Bogey's Golden Clouds work.

## How to read this file

1. **Sources Firecrawl actually read**: 12 sources with URL, title, what it says, and one idea for Legend of Promise.
2. **Merged ranked list**: all ideas from both passes in one order. Ideas first found by the Firecrawl pass are marked **NEW (Firecrawl)**. A few expand a first-pass idea; those say so.
3. **What still needs Smokey's ruling**.

Work size: **S** = a short pass in one or two files. **M** = a new panel, small server change, or a few linked files. **L** = new content or a rule change that needs a plan and approval.

## Sources Firecrawl actually read

The 10 full scrape pages named in the task:
- https://en.wikipedia.org/wiki/Golden_Sun
- https://en.wikipedia.org/wiki/Golden_Sun_(video_game)
- https://en.wikipedia.org/wiki/Golden_Sun:_The_Lost_Age
- https://en.wikipedia.org/wiki/The_Legend_of_Zelda:_A_Link_to_the_Past
- https://www.vg247.com/a-link-to-the-past-deep-dive-part-4-why-a-link-to-the-pasts-dungeons-were-perfect
- https://en.wikipedia.org/wiki/Asda_Story
- https://regnum.fandom.com/wiki/Game_Overview
- https://www.championsofregnum.com/index.php?l=1&sec=2&subsec=10
- https://www.championsofregnum.com/index.php?l=1&sec=2&subsec=9
- https://sinisterdesign.net/12-ways-to-improve-turn-based-rpg-combat-systems/

Plus 2 search/snippet sources (for the 12-source count):
- Asda Global overview (mmos.com): https://mmos.com/games/asda-global
- Retro JRPG quality-of-life threads and snippets:
  - https://www.reddit.com/r/JRPG/comments/164h5oa/quality_of_life_features_a_modern_jrpg_absolutely/
  - https://www.dualshockers.com/jrpgs-that-aged-like-milk/

Note: Regnum Online Wiki Game Overview and the GameFAQs Golden Sun Djinn/Class FAQ also appeared in the first pass. The Firecrawl read adds new details from them; those details are listed below.

### 1. Golden Sun series — Wikipedia
- URL: https://en.wikipedia.org/wiki/Golden_Sun
- Title: Golden Sun (series)
- What it says:
  - Psynergy is usable in battle and in the field. Some spells work in only one place.
  - Field spells unlock new areas and secrets. The player comes back to old places with a new spell to finish a puzzle.
  - Djinn: Set gives stats and changes class and spells. Standby loses the stats and gives summon fuel. A summon puts Djinn on cooldown and gives an elemental power boost for the rest of the battle.
  - Field puzzles include pushing pillars, building bridges over rivers, climbing or rappelling cliffs, and moving mine carts.
- Idea for Legend of Promise:
  - Give a few hero or Tame skills a field use too, so one skill has a job in battle and a job in the world or in a Depths room. This is a strong fit for Depths shortcuts and chest nooks.
  - The Djinn state rule is the same model Legend of Promise already uses. Show it in plain words next to Tames and Djinn in the battle and formation panels (`workers/depths-room/game.js`, `src/play/depths-client.js`).

### 2. Golden Sun (2001 video game) — Wikipedia
- URL: https://en.wikipedia.org/wiki/Golden_Sun_(video_game)
- Title: Golden Sun (video game)
- What it says:
  - 28 Djinn, 7 per element, across 4 elements: Venus earth, Mars fire, Jupiter wind, Mercury water.
  - Each set Djinni has an active skill: attack, buff, debuff, or heal.
  - Standby Djinn lose their stat bonus.
  - A loss sends the party back to the last town sanctum and costs money.
  - Design goal: magic usable outside battle for puzzles, high freedom in how to approach events, and replay value.
- Idea for Legend of Promise:
  - Let set Tames change the hero's stats and skills, and let standby Tames give up those bonuses to fuel a strong action. Legend of Promise already keeps Tames on the character and in the battle (`character.tames`, `HEROES[].djinn`, `formationSlots` in `src/play/depths-client.js`). The rule change needs Smokey.
  - Keep Legend of Promise's gentler defeat rule: a PvE loss keeps all loot and XP and wakes the hero at the floor entry with full HP and PP (`applyPveDefeat` in `workers/depths-room/game.js`). Do not copy the money loss.

### 3. Golden Sun: The Lost Age — Wikipedia
- URL: https://en.wikipedia.org/wiki/Golden_Sun:_The_Lost_Age
- Title: Golden Sun: The Lost Age
- What it says:
  - Many objectives can be done in any order, and the game pushes the player to return to old places.
  - Known flaw: if an enemy dies before a party member's queued action, that member guards instead of hitting the next enemy. The notes call this a common RPG annoyance that Legend of Promise can beat.
  - Summons are the strongest attack and the riskiest: they need standby Djinn and put them on cooldown.
  - More Djinn means more class options. The Lost Age has 11 Djinn per element.
- Idea for Legend of Promise:
  - **Retarget queued actions to the next living enemy when the chosen target is already down.**
  - Repo check: both battle engines already avoid the guard-on-dead-target flaw. In `workers/depths-room/game.js`, `pickFoe` falls back to `foes[0]` (first living enemy). In `src/play/engine/battle.js`, `resolveEnemyTarget` picks a random living enemy. The remaining work is small: use one clear rule ("next living enemy in row order" or the lowest-HP living enemy), write it in the battle log ("X turns to Y!"), and add a focused test for both engines. This is a rule detail for Smokey if the choice of target matters in PvP.
  - Also: more Tames should open more build choices, not only more bodies in the front row.

### 4. The Legend of Zelda: A Link to the Past — Wikipedia
- URL: https://en.wikipedia.org/wiki/The_Legend_of_Zelda:_A_Link_to_the_Past
- Title: The Legend of Zelda: A Link to the Past
- What it says:
  - Top-down view, a Light World and a Dark World that mirror each other, and item gating.
  - Progress comes from new items that open new places and secrets.
- Idea for Legend of Promise:
  - Use the Light/Dark mirror as a shape for the world pairs in `src/play/world100.js` and the `L4-*` / `D4-*` instances: the dark place shows the same landmark in a changed state, so the player can read where they are. Keep gates soft and readable.

### 5. Why A Link to the Past's Dungeons Were Perfect — Jeremy Parish, VG247
- URL: https://www.vg247.com/a-link-to-the-past-deep-dive-part-4-why-a-link-to-the-pasts-dungeons-were-perfect
- Title: Why A Link to the Past's Dungeons Were Perfect (A Link to the Past deep dive, part 4)
- What it says:
  - Each dungeon has one central theme or mechanic that comes back again and again in moment-to-moment play.
  - Each dungeon is self-contained: the tool needed to finish it is found inside it.
  - Rooms read at a glance. A statue of an odd color or a map that shows the room is bigger than it looks tells the player something before the puzzle asks for it.
  - Teaching is progressive: a trick shown early comes back later in a subtler form.
  - Dungeons stay small and quick. If the player is stuck, the world lets them go elsewhere. Bosses are beaten with the item found in that dungeon.
- Idea for Legend of Promise:
  - For LEGENDS DEPTHS (`workers/depths-room/floor-layouts.js`, `generateFloor` in `workers/depths-room/game.js`, `src/play/depths-client.js`): give each floor one theme and make the floor self-contained. The chest key or tool for the last room sits inside that floor.
  - Add one odd-color or odd-tile signal in the entry rooms before a room asks the player to solve something. Add a room progress row so a floor reads at a glance.
  - Keep floors short. A stuck player can return to an old floor or to the shared world.

### 6. Asda Story — Wikipedia
- URL: https://en.wikipedia.org/wiki/Asda_Story
- Title: Asda Story
- What it says:
  - Soul Mate system: two players pair up. When one is offline, the partner can level the offline character, and the XP is saved for them. Soul Mates get special skills.
  - Digging: every character gets a shovel at the start and can dig for items anywhere outside towns. The quality of the result scales with character level.
  - Titles come from many actions, such as picking things up, helping NPCs with quests, and joining a clan. A title shows over the name.
  - Jobs: beginner, then Warrior, Archer or Mage at level 5, a second job at 24, and a third at 40. Leveling does not stop, so a player can postpone the job quest.
  - Faction War uses level brackets (24–39, 40–59, 60+) so lower and middle level players get a fair war.
  - Sowels are socketable items that boost stats. Stats rise on their own. Each first-tier class has three skill trees, gated by points in lower skills.
  - Criticism: recycled monster animations and few classes.
- Idea for Legend of Promise:
  - Soul Mate style offline growth: two linked players earn stored XP for the partner who is offline, plus a small shared bonus. This fits the shared world room, but needs a server rule and a cap (L).
  - Digging or gathering outside towns: a cheap activity with level-scaled results gives players something to do between quests. Home Base is a town, so keep digging out of Home Base and in the shared fields.
  - Titles over names for small deeds (first boss, 100 chests, clan join) are low cost and give identity.
  - Level brackets for shared PvP or world events protect new players.
  - A subclass or job split at a tier (offensive or supportive) fits the existing hero bodies and class tiers.

### 7. Asda Global overview — MMOS.com
- URL: https://mmos.com/games/asda-global
- Title: Asda Global overview
- What it says:
  - Asda Global is the sequel to Asda Story.
  - Three gods live in an uneasy peace in an anime fantasy MMORPG.
- Idea for Legend of Promise:
  - This page adds little system detail. Its only use is tone: a bright surface with a darker story under it. Legend of Promise already does this with the light and dark world pair in `docs/NESTED-INSTANCES.md` and the world files.

### 8. Game Overview — Regnum Online Wiki
- URL: https://regnum.fandom.com/wiki/Game_Overview
- Title: Game Overview (Regnum Online Wiki)
- What it says:
  - Three realms. Realm vs realm is the main game. PvE feeds XP and gear.
  - The War Zone is not instanced. Players capture forts and castles, hunt enemy players, and control map points such as bridges and grinding spots.
  - Players of different realms cannot talk or trade; they can only fight.
  - Zones follow player level: Beginner's Area, Inner Realm, and War Zone behind a wall. War Zone opens after level 10, and players are useful there around level 40–50.
  - Three base classes (Archer, Mage, Warrior), each splits into two subclasses at level 10: one offensive, one supportive.
  - Powers sit in "disciplines" of 10 powers. Levels give points to unlock skills and points to raise existing skills.
  - Invasions: steal 4 enemy gems, place them in a 6-slot portal, then add your own 2 gems to open a realm-wide wish.
- Idea for Legend of Promise:
  - Mark the three zones clearly (Home Base = safe, shared overworld = PvE and friends, Depths = shared PvPvE) and warn at the Depths gate.
  - A subclass split per tier (offensive or supportive) for each hero is a natural later step (`HEROES` and `BODIES` in `workers/depths-room/game.js`). It needs Smokey because it changes hero power.
  - A discipline-style progress track (points to unlock a skill and points to make it stronger) is a later option for hero skills.

### 9. Invasions guide — Champions of Regnum (official)
- URL: https://www.championsofregnum.com/index.php?l=1&sec=2&subsec=10
- Title: Invasions (Champions of Regnum guide)
- What it says:
  - A multi-step war goal: capture 2 or more buildings, which starts a countdown that opens relic cages. Carry relics to power sources. The realm door becomes vulnerable. Destroy it, capture the wall, then steal gems.
  - Progress can be undone. A defender who touches a flag cancels a capture. Losing a building cancels the relic countdowns.
  - Rewards come for holding and recovering forts. Rewards for freeing relics scale with the time left.
  - More relics give a longer vulnerability window. Two or more relics summon a realm dragon. War camps near the front give forward respawn points.
- Idea for Legend of Promise:
  - Use a multi-step group goal for Depths group events or shared-world events, not the core solo loop. Show a progress bar with short steps, give partial rewards for each step, and let the other side undo a step. The Durable Object room state and alarm in `docs/WORLD-ROOM.md` and `workers/depths-room/index.js` are the place for this (L; needs Smokey).

### 10. Parties and Clans — Champions of Regnum (official)
- URL: https://www.championsofregnum.com/index.php?l=1&sec=2&subsec=9
- Title: Parties and Clans (Champions of Regnum guide)
- What it says:
  - Party members see each other's status.
  - Party kill XP goes only to players who took part, plus a group bonus.
  - Quests count only personal kills, so every party member must take part in each step.
  - Creature difficulty colors change relative to the party.
  - Party mates show on the world map in real time.
  - Clans need 8 players, level 15 or higher, and a large gold cost. They get clan chat and leadership controls, with no XP bonus.
- Idea for Legend of Promise:
  - Add party markers on the map and a small party status panel in the shared room and in Depths. The room snapshot in `docs/WORLD-ROOM.md` and `src/play/room.js` already tracks players on a tile, and `src/play/depths-client.js` already lists players in the room. A full party system needs Smokey; a marker and status list for companions and agents is a small first step.
  - If parties arrive, give quest and kill credit to every member who took part, plus a group bonus, and keep difficulty words relative to the party.

### 11. 12 ways to improve turn-based RPG combat systems — SinisterDesign
- URL: https://sinisterdesign.net/12-ways-to-improve-turn-based-rpg-combat-systems/
- Title: 12 ways to improve turn-based RPG combat systems
- What it says:
  - Four virtues: emergent complexity, clarity, determinism, and tactical tools against bad luck.
  - Twelve options: space; six or more characters; specialized classes; specialized enemies with weaknesses and roles; varied starting distance; directional facing and back/side hits; varied terrain; manipulable terrain; per-turn resource management; multiple attack options per unit; side objectives in battle (protect, harvest, capture); delayed attacks and counterattacks.
  - A comment warns that more complexity means longer battles, so keep speed in mind.
- Idea for Legend of Promise:
  - Enemy roles are the best fit: give each monster type a job (bruiser, ranged, healer, buffer, ambusher). Legend of Promise already has 8 monster kinds with skills and weaknesses (`MONSTER_TEMPLATES` in `workers/depths-room/game.js`). Make those roles clear on screen so target order matters. A balance pass needs Smokey and stays DRAFT.
  - Side objectives in a boss or vault fight (protect an NPC, hold a tile, open a seal) can use existing room props. Keep turns fast and clear.
  - On the turn timer: the source supports a visible countdown over a hidden auto-guard. This stays a question for Smokey; this report does not invent a timer.

### 12. Retro JRPG quality-of-life threads and snippets
- URLs:
  - https://www.reddit.com/r/JRPG/comments/164h5oa/quality_of_life_features_a_modern_jrpg_absolutely/
  - https://www.dualshockers.com/jrpgs-that-aged-like-milk/
  - Snippet sources also read: GameFAQs Golden Sun Djinn/Class FAQ, r/GoldenSun Djinn threads, Game Developer "Building an RPG Battle System Part 1", gamedesignskills combat design.
- Titles: r/JRPG "Quality of Life features a modern JRPG absolutely must have"; DualShockers "Classic JRPGs difficult to revisit"
- What it says:
  - Players expect fast text, a way to skip scenes, save anywhere or auto-save, a clear objective marker, a battle log, and no forced grind wall.
  - Old JRPGs can be hard to revisit when these are missing.
- Idea for Legend of Promise:
  - Fold this into the first-pass save and pacing ideas: two save slots, auto-save on tab hide, a saved-time label, faster battle text, a scene skip where safe, and a clear next-step line in the HUD. No forced grind wall fits Legend of Promise already, because enemies are visible and a PvE loss keeps loot and XP.

## Merged ranked list (both passes)

Ideas marked **NEW (Firecrawl)** were found by the Firecrawl pass and were not in the first-pass ranked list. Some say "expands pass-1 #N" when they add a sharper form of an earlier idea.

| Rank | Idea | Origin | Source | Where it fits in Legend of Promise | Size | Why it helps the player |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Two save slots, auto-save on tab hide, and a saved time/place label | Pass 1 | Mobile JRPG Part 2; Neta pacing; QoL snippets | `src/play/engine/save.js`, `src/play/main.js`, `src/play/ui.js` | S–M | Phone players lose less progress when the tab closes or a call comes in. A friend can start a run without erasing the old one. |
| 2 | Retarget a queued action to the next living enemy when its target is already down | **NEW (Firecrawl)** | Golden Sun: The Lost Age (Wikipedia) | `workers/depths-room/game.js` (`pickFoe`, `applyBattleAction`), `src/play/engine/battle.js` (`resolveEnemyTarget`) | S | Both engines already retarget (server: first living enemy; local: random living enemy). Make the rule clear and the same in both, and log the new target. No wasted or confusing turn. |
| 3 | Show the floor lock first: room progress dots, chest and ladder state, room jobs | Pass 1 | Dungeon Design; ALttP retrospective | `src/play/depths-client.js`, `workers/depths-room/game.js` (`generateFloor`), `floor-layouts.js` | S–M | Players see what is left and why the vault is closed. No rule change: clear monsters, open chest, unlock ladder. |
| 4 | No-ambush grace window after map load, warp, dialog close, or menu close | Pass 1 | Neta pacing; QoL snippets | `src/play/scenes/world.js` encounter checks, `src/play/main.js` transitions, `map.encounter` in `src/play/data.js` | S | A fight in the first second after a screen change feels unfair. A short safe beat makes the road feel fair. |
| 5 | Enemy threat words and clear "why disabled" battle options | Pass 1 | Regnum wiki; Golden Sun Battle wiki; MMOS review | `src/play/depths-client.js` battle panel, `workers/depths-room/game.js` (`validateBattleAction`, `weak`, `isBoss`) | S | Players pick targets with better info and stop wasting turns on actions that cannot work. Keep the turn timer unchanged. |
| 6 | One theme per floor, and the depth-10 boss tests that floor's lesson | Both | VG247 (Jeremy Parish); Dungeon Design; ALttP retrospective | `workers/depths-room/game.js` (`FLOOR_THEMES`, boss block), `floor-layouts.js`, `src/play/depths-client.js` | M–L | Floors feel like places with a purpose and bosses feel earned. Depth-10 boss numbers stay DRAFT. |
| 7 | Self-contained floors: the key or tool for a floor's last room sits inside that floor | **NEW (Firecrawl)** | VG247 (Jeremy Parish) | `floor-layouts.js`, `workers/depths-room/game.js` (`generateFloor` chest and ladder rules), `src/play/depths-client.js` | S–M | No floor sends the player away for a missing item. If a floor needs something from earlier, show a clear sign and a way back. |
| 8 | Readable odd-color or odd-tile signals before a puzzle asks for an answer | **NEW (Firecrawl)** | VG247 (Jeremy Parish) | `src/play/depths-client.js` room drawing, `floor-layouts.js`, art crops in `src/play/data.js` | S | A signal teaches the rule before the room tests it. This cuts guesswork and "what now?" moments. |
| 9 | Quest tracker for active hand-ins and world quests (up to 5) | Pass 1 | Asda Story review; Asda guide | `src/play/home-base.js` quests, `src/play/ui.js` HUD, `src/play/scenes/world.js` quest lines, instance `quest` data | M | Players stop forgetting which item goes to which vendor. Draft world quests get a visible home. |
| 10 | Tame eggs hatch, and duplicate Tames can merge or evolve | Pass 1 | Asda Story review; GamesIndustry update | `workers/depths-room/game.js` (`applyPveVictory` egg and Tame drops, max 4 Tames), `src/play/depths-client.js`, Home Base UI | M | The 18% Hollow Husk Egg drop gets a payoff. Tames become a collection goal. |
| 11 | Tames as set/standby class-and-skill engines | **NEW (Firecrawl)**, expands pass-1 #10 | Golden Sun (2001) Wikipedia; Golden Sun series Wikipedia | `workers/depths-room/game.js` (`HEROES`, `tames`, `makeHeroCombatant`, djinn states), `src/play/depths-client.js` (`formationSlots`, battle commands) | M–L | Set Tames change stats and skills. Standby Tames fuel a strong action and go on cooldown. Gives formation a real tactical reason to exist. Needs Smokey. |
| 12 | One small skill used in battle and in the field | **NEW (Firecrawl)** | Golden Sun series Wikipedia | `workers/depths-room/game.js` skills, `src/play/scenes/world.js` field spots, `src/play/instances/*.json`, `floor-layouts.js` | M | One skill with two jobs opens a shortcut, a chest nook, or a Depths door. It links battle growth to world progress. |
| 13 | Out-of-battle loadout preview for Djinn and Tames (stats and skills before/after) | Pass 1 | Golden Sun Djinn/Class FAQ; Golden Sun Basics | `src/play/depths-client.js` formation view, `workers/depths-room/game.js` hero stats, `djinn`, `tames`, `team` | M | Teaches the class-like trade-off without changing battle flow. The formation view is read-only today. |
| 14 | Channel picker for the shared world room with player counts | Pass 1 | Asda Story review; Asda guide | `public/_worker.js`, `docs/WORLD-ROOM.md` (room id routing and status), `src/play/room.js` | M | Channels keep the shared world alive without crowding and let friends meet on the same channel. |
| 15 | Party markers on the map and party status in the HUD | **NEW (Firecrawl)**, expands pass-1 #8 | Champions of Regnum Parties and Clans; Asda guide | `docs/WORLD-ROOM.md` room snapshot, `src/play/room.js`, `src/play/depths-client.js` player list | M | Players can find each other and see who is near, hurt, or offline. A marker list for companions and agents fits now; a full party needs Smokey. |
| 16 | Zone-purpose labels and a clear PvP warning at the Depths gate | Pass 1 | Official Champions of Regnum; Regnum wiki | `src/play/home-base.js` gate text, `src/play/depths-client.js`, `workers/depths-room/game.js` challenge rules | S | Players know Home Base is safe and Depths is a shared PvPvE zone before they walk in. |
| 17 | Level brackets for shared threats (PvP and world events) | **NEW (Firecrawl)**, expands pass-1 #9 | Asda Story Wikipedia; Regnum wiki | `workers/depths-room/game.js` challenge rules, `workers/depths-room/index.js` room events, `src/play/depths-client.js` | S–M | New and mid-level players can join and contribute without being farmed. Needs Smokey. |
| 18 | Enemy roles: bruiser, ranged, healer, buffer, ambusher | **NEW (Firecrawl)** | SinisterDesign; Asda Story criticism | `workers/depths-room/game.js` (`MONSTER_TEMPLATES`, skills), `src/play/depths-client.js` enemy display | M | Target order starts to matter and each monster type feels different. Tuning stays DRAFT and needs Smokey. |
| 19 | Titles over names for small deeds (first boss, 100 chests, clan join) | **NEW (Firecrawl)**, expands pass-1 #13 | Asda Story Wikipedia; Asda Story review | `src/play/scenes/world.js` nameplates, `src/play/depths-client.js` name tags, `workers/depths-room/game.js` character and leaderboard | S–M | Low cost and high identity. Gives small optional goals beyond depth number. |
| 20 | Digging or gathering outside towns with level-scaled results | **NEW (Firecrawl)** | Asda Story Wikipedia; Asda Story review | `src/play/scenes/world.js` interact, `src/play/data.js`, `src/play/home-base.js` inventory | M | A cheap activity between quests. Keep it out of Home Base and Depths so those places stay clean. |
| 21 | Soul Mate style offline growth: stored XP for an offline partner plus a small pair bonus | **NEW (Firecrawl)**, relates to pass-1 source 11 note | Asda Story Wikipedia; Asda Story Impression | `workers/depths-room/index.js` character storage, `docs/WORLD-ROOM.md`, `src/play/depths-client.js` | L | Lets friends who play at different times stay close in level. Needs a server rule, a cap, and Smokey's approval. |
| 22 | Multi-step group goal with visible progress, partial rewards, and a way to undo a step | **NEW (Firecrawl)** | Champions of Regnum Invasions guide | `workers/depths-room/index.js` room state and alarms, `docs/WORLD-ROOM.md`, `src/play/depths-client.js` | L | Gives group events a shared story: short steps, rewards along the way, and real back-and-forth. Not for the core solo loop. Needs Smokey. |
| 23 | Subclass split per tier (offensive or supportive path) | **NEW (Firecrawl)** | Regnum wiki; Asda Story Wikipedia | `workers/depths-room/game.js` (`HEROES`, `BODIES`, `makeCharacter`), `src/play/depths-client.js`, `src/play/home-base.js` | L | Gives each hero a clear identity choice at a tier. The choice should be made once and explained well. Needs Smokey. |
| 24 | Visible progress on the hero (gear or badge) | Pass 1 | ALttP retrospective; Asda Story | `src/play/depths-client.js` hero HUD, `workers/depths-room/game.js` `deepestDepth` and leaderboard, `src/play/home-base.js` equipment list | M | Players see growth, not only a depth number. |
| 25 | Save/safe beat at each depth entry and Home Base, with a quick return to the floor entry | Pass 1 | Neta pacing; Regnum review | `workers/depths-room/game.js` entry point and `respawnAtEntry`, `src/play/depths-client.js`, `src/play/home-base.js` | S | Players get a clear place to stop and regroup. Keep the generous PvE defeat rule. |
| 26 | Party quest credit for every member who takes part, plus a group bonus | **NEW (Firecrawl extra)** | Champions of Regnum Parties and Clans | `workers/depths-room/game.js` rewards, `src/play/home-base.js` quests, room state in `docs/WORLD-ROOM.md` | M–L | Nobody in a party does the work for no credit. Needs a party system first, and Smokey. |
| 27 | Side objectives inside battles (protect, harvest, capture) | **NEW (Firecrawl extra)** | SinisterDesign | `workers/depths-room/game.js` battle setup, `src/play/depths-client.js`, `floor-layouts.js` | M–L | Makes boss and vault fights about more than damage. Keep turns short. Needs Smokey. |
| 28 | Discipline-style progression (points to unlock a skill and points to strengthen it) | **NEW (Firecrawl extra)** | Regnum wiki | `workers/depths-room/game.js` hero skills and level-up, `src/play/depths-client.js` | L | Lets players shape a favorite skill. Later step. Needs Smokey. |
| 29 | Socket gear (Sowels-style stat gems) | **NEW (Firecrawl extra)** | Asda Story Wikipedia; Asda review | `src/play/home-base.js` equipment, `workers/depths-room/game.js` loot and shop | M–L | Build depth without new weapon types. Only after the core gear slots work. |
| 30 | QoL pass: fast text, safe scene skip, clear next-step line, battle log | Firecrawl + Pass 1 | r/JRPG QoL thread; DualShockers; Neta pacing | `src/play/scenes/battle.js`, `src/play/depths-client.js` battle log and command buttons, `src/play/ui.js` | S–M | Cuts waiting and confusion on phone screens. Fast text and menu speed do not need a turn-timer change. |
| 31 | Shared-room chat modes with a 30-second shout cooldown | Pass 1 | Asda Story review; Asda guide | `docs/WORLD-ROOM.md` talk/log, `src/play/room.js`, `public/_worker.js` | M | A shout channel with a rate limit helps players ask for help without spam. |
| 32 | Weekly or daily shared-world goal marker | Pass 1 | Regnum wiki (invasions) | `docs/WORLD-ROOM.md` room alarm/state, `workers/depths-room/index.js` | L | Gives the shared world a common target. Covered in spirit by rank 22. |

### The highlighted Firecrawl-new ideas (quick list)
- Rank 2: Retarget to the next living enemy when a queued target dies. Both engines already retarget; make the rule clear and the same.
- Rank 7: Self-contained floors: the floor's key sits inside it.
- Rank 8: Readable odd-color signals before puzzles.
- Rank 11: Tames as set/standby class-and-skill engines.
- Rank 12: One small skill used in both battle and the field.
- Rank 15: Party markers on the map and party status.
- Rank 17: Level brackets for shared threats.
- Rank 18: Enemy roles (bruiser, ranged, healer, buffer, ambusher).
- Rank 19: Titles over names.
- Rank 20: Digging or gathering outside towns.
- Rank 21: Soul Mate style offline growth.
- Rank 22: Multi-step group goals with partial rewards and undo.
- Rank 23: Subclass split per tier.
- Also from the Firecrawl search: rank 26 party quest credit, rank 27 battle side objectives, rank 28 discipline progression, rank 29 socket gear, rank 30 QoL pass.

## What still needs Smokey's ruling

- **Turn timer**: the Firecrawl sources argue for a visible countdown instead of a hidden auto-guard. Still waiting on Smokey. No timer was invented here.
- **Formation switching**: the strongest case is Tames as set/standby engines (rank 11). That changes battle rules, so formation stays read-only until Smokey decides.
- **Depth-10 boss tuning** and the **Floor 1 lush remake**: stay DRAFT. Rank 6 must not change boss numbers.
- **Retarget rule** (rank 2): pick one clear rule (next in order or lowest HP) for both the server and local battle engine. If PvP target choice matters, Smokey should confirm.
- **PvP level brackets** (rank 17): changes who can be challenged. Needs a rule.
- **Tame class engine** (rank 11) and **Tame merge stats** (rank 10): need stat and cost rules.
- **Enemy roles and battle tuning** (rank 18), **battle side objectives** (rank 27): balance changes, keep DRAFT until Smokey approves.
- **Soul Mate offline growth** (rank 21), **multi-step group goals** (rank 22), **subclass split** (rank 23), **party quest credit** (rank 26), **discipline progression** (rank 28): larger systems that need design decisions from Smokey first.
- **Bogey's Golden Clouds batches** and **Navi's pending items**: not touched by this report.

## Repo checks made for this pass

- `workers/depths-room/game.js` `applyBattleAction`: `pickFoe` uses the chosen target if alive, else the first living enemy. `resolveEnemyTarget` in `src/play/engine/battle.js` uses a random living enemy. So the Golden Sun guard-on-dead-target flaw is already avoided in Legend of Promise. Rank 2 is a clarity and consistency polish, not a bug fix.
- `character.tames` max is 4 (`applyPveVictory`); eggs drop at 18% and a Tame joins at 6%. `makeHeroCombatant` passes `djinn` with set/standby/recover state into battle.
- `src/play/engine/save.js` has one save key and stores `savedAt`; `loadGame` returns only `state`.
- No files outside `docs/research/` were changed. Nothing was deployed.
