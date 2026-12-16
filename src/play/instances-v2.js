// Navi map instance data (v2 draft zip, 2026-12-16). Full 40x36 grids kept for the tile rebuild.
export const INSTANCE_V2 = {
 "source": "Navi files/maps 2026-12-16 (lop-map-instances-v2.zip)",
 "registry": {
  "draft": true,
  "tile_size_subtiles": [
   32,
   32
  ],
  "instances": [
   {
    "id": "encampment",
    "exits": {
     "south": "south-forest",
     "west": "great-tree",
     "north": "mage-clearing"
    }
   },
   {
    "id": "south-forest",
    "art": "media-generation-are-you-building-the-maps-also-0-b9d68d74-5053-45cc-bc1a-7d0f133b3f02.webp",
    "exits": {
     "north": "encampment",
     "south": "deep-forest",
     "east": "beginner-cave",
     "west": "lumberjack-opening"
    },
    "encounters": [
     "seed-husk",
     "sporecap",
     "dew-slime"
    ],
    "chest": "herb x2",
    "quest": "lumberjack trail"
   },
   {
    "id": "great-tree",
    "art": "media-generation-build-playable-map-instance-we-0-99fbe1b9-2938-427d-82f3-4796b1f51f12.webp",
    "exits": {
     "east": "encampment"
    },
    "npc_event": "sleeping great tree spirit curse",
    "chest": "root chest"
   },
   {
    "id": "beginner-cave",
    "art": "media-generation-build-playable-map-instance-be-0-b9b92034-d88b-47bd-8c8c-14e2e884a9d6.webp",
    "exits": {
     "west": "south-forest",
     "north": "cave-interior"
    },
    "encounters": [
     "gloom-bat",
     "horn-beetle"
    ],
    "chest": "coins"
   },
   {
    "id": "lumberjack-opening",
    "art": "media-generation-build-playable-map-instance-lu-0-1b398e59-311e-4a3b-b15d-16c43143ffc1.webp",
    "exits": {
     "east": "south-forest"
    },
    "npc_event": "lumberjack quest",
    "chest": "wood axe draft"
   },
   {
    "id": "D4-8",
    "world": "dark",
    "art": "media-generation-transform-the-first-image-into-0-91c6c746-fc5d-45dd-8df7-7c9d7b73dc0b.webp",
    "data": "D4-8-dark-south-forest-instance.json",
    "exits": {
     "north": "D4-7 shadow-encampment",
     "south": "D4-9",
     "west": "D3-8",
     "east": "D5-8"
    },
    "encounters": [
     "Shadow Meadery Bee (mon-b062-01 corrupted)",
     "Ash Fox (Bogey mon-b063-08 Moss Fox, shadow variant)",
     "Blood Slime (dew-slime dark mirror)",
     "Corpse Husk (seed-husk dark mirror)",
     "Eye Treant (Bogey mon-b063-13 Elder Treant, cursed rare)"
    ],
    "npc_event": "Cursed Honeywharf Brewer (Bogey outfit-b062-01)",
    "quest": "mead-for-the-dead-draft",
    "chest": "seed-roll loot table"
   },
   {
    "id": "L4-9",
    "world": "light",
    "art": "media-generation-top-down-3-4-golden-sun-gba-jr-0-cfd837b6-88c1-4be7-86b7-009c823d8ff4.webp",
    "data": "L4-9-light-deep-forest-instance.json",
    "exits": {
     "north": "L4-8 south-forest",
     "south": "L4-10",
     "west": "L3-9",
     "east": "L5-9"
    },
    "encounters": [
     "Herb Hedgehog (Bogey mon-b063-03)",
     "Moss Fox (Bogey mon-b063-08)",
     "Seed Husk",
     "Dew Slime",
     "Elder Treant (Bogey mon-b063-13, rare near elder tree)"
    ],
    "npc_event": "Sorrelwood Herbalist Apprentice (Bogey outfit-b063-03)",
    "quest": "sorrel-for-the-encampment-draft",
    "chest": "seed-roll loot table"
   },
   {
    "id": "D4-9",
    "world": "dark",
    "art": "media-generation-transform-the-first-image-into-0-95a25079-f181-4e6b-8b6f-f6ec3d9b0e93.webp",
    "data": "D4-9-dark-deep-forest-instance.json",
    "exits": {
     "north": "D4-8",
     "south": "D4-10",
     "west": "D3-9",
     "east": "D5-9"
    },
    "encounters": [
     "Shadow Herb Hedgehog (Bogey mon-b063-03 corrupted)",
     "Ash Fox (Bogey mon-b063-08 Moss Fox, shadow variant)",
     "Corpse Husk (seed-husk dark mirror)",
     "Blood Slime (dew-slime dark mirror)",
     "Eye Treant (Bogey mon-b063-13 Elder Treant, cursed rare near eye trees)"
    ],
    "npc_event": "Cursed Sorrelwood Herbalist (Bogey outfit-b063-03 shadow)",
    "quest": "grave-sorrel-for-the-dead-draft",
    "chest": "seed-roll loot table"
   }
  ]
 },
 "instances": {
  "L4-9": {
   "id": "L4-9",
   "name_draft": "Deep Forest — Herbalist Clearing & River Bridge (draft name, placeholder)",
   "draft": true,
   "world": "light",
   "mirror_of": "D4-9 (future dark mirror, skewed)",
   "size_subtiles": [
    40,
    36
   ],
   "subtile_px": 16,
   "seed": 44909,
   "art": "media-generation-top-down-3-4-golden-sun-gba-jr-0-cfd837b6-88c1-4be7-86b7-009c823d8ff4.webp",
   "art_flags": [
    "concept art only: rebuild from LOP tiles, do not ship as walkable background",
    "art east path meets riverbank; engine east exit is south-bank row y=24 per grid (authoritative)",
    "hut in art sits inside garden; grid hut fronts the y=24 path with door at (7,24), garden gate (16,29)"
   ],
   "legend": {
    ".": "grass",
    "p": "dirt path",
    "=": "wooden bridge (only river crossing)",
    "~": "river/pond SOLID",
    "#": "forest wall SOLID",
    "F": "fence SOLID",
    "G": "garden gate passable",
    "H": "hut wall/roof SOLID",
    "D": "hut door trigger",
    "E": "elder tree trunk SOLID 2x2 canopy overhead",
    "r": "roots SOLID",
    "T": "tree SOLID",
    "R": "rock SOLID",
    "S": "stump SOLID",
    "O": "log SOLID",
    "b": "herb bed SOLID (interact from edge)",
    "C": "chest SOLID",
    "N": "NPC SOLID",
    "L": "lantern SOLID",
    "g": "tall grass walkable, higher encounters"
   },
   "grid": [
    "####################pp##################",
    "####################pp##################",
    "##..................pp................##",
    "##..................pp................##",
    "##....RR..R.........pp.........EE.....##",
    "##......C..R........pp.........EE.....##",
    "##....R...R.........pp........rrrr....##",
    "##..................pp................##",
    "##..........T.......pp................##",
    "##...T..............pp..ggTggg........##",
    "##..................pp..gggggg........##",
    "##..............S...pp..gggggg.....T..##",
    "##....R.............pp..gggRgg........##",
    "##............O.....ppL...............##",
    "##..................pp................##",
    "##~~~~~~~~~~~~~~~~~~==~~~~~~~~~~~~~~~~##",
    "##~~~~~~~~~~~~~~~~~~==~~~~~~~~~~~~~~~~##",
    "##~~~~~~~~~~~~~~~~~~==~~~~~~~~~~~~~~~~##",
    "##~~~~~~~~~~~~~~~~~~==~~~~~~~~~~~~~~~~##",
    "##..................pp................##",
    "##..HHHHHHH.........pp................##",
    "##..HHHHHHH.........pp............O...##",
    "##..HHHHHHH.......L.pp................##",
    "##..HHHHHHH.........pp................##",
    "ppppHHHDHHHppppppppppppppppppppppppppppp",
    "pppppppppppppppppppppppppppppppppppppppp",
    "##.FFFFFFFFFFFFFF...pp................##",
    "##.F............F...pp.........~~~~~~.##",
    "##.F.bb.bb.bbN..F...pp.gggggg..~~~~~~.##",
    "##.F............Gppppp.gggggS..~~~~~~.##",
    "##.F............F...pp.gggggg..~~~~~~.##",
    "##.F.bb.bb.bb...F...pp.gggggg.........##",
    "##.F............F...pp...T..........T.##",
    "##.FFFFFFFFFFFFFF...pp................##",
    "####################pp##################",
    "####################pp##################"
   ],
   "exits": {
    "north": {
     "at": [
      20,
      0
     ],
     "to": "L4-8 south-forest",
     "spawn": [
      20,
      33
     ],
     "align": "x=20-21 matches south-forest south exit"
    },
    "south": {
     "at": [
      20,
      35
     ],
     "to": "L4-10 (next deep forest / mage clearing chain)",
     "spawn": [
      20,
      2
     ],
     "align": "x=20-21; L4-10 north exit must use x=20"
    },
    "west": {
     "at": [
      0,
      24
     ],
     "to": "L3-9",
     "spawn": [
      37,
      24
     ],
     "align": "y=24-25"
    },
    "east": {
     "at": [
      39,
      24
     ],
     "to": "L5-9",
     "spawn": [
      2,
      24
     ],
     "align": "y=24-25"
    }
   },
   "doors": [
    {
     "at": [
      7,
      24
     ],
     "to": "herbalist-hut-interior (draft, build with exterior+interior+door link together)",
     "spawn_inside": [
      7,
      22
     ],
     "facing": "up",
     "anim": "4-frame door open fwd, reverse on exit, fade; steer to center, never clip"
    }
   ],
   "npc_event": {
    "npc": "Sorrelwood Herbalist Apprentice (draft name) — Bogey outfit-b063-03, agent-dwellable (ALL NPCs selectable)",
    "at": [
     13,
     28
    ],
    "wander_radius": 2,
    "event": "Tending herb beds inside fenced garden; first talk offers quest, repeat sells herbs / identifies seed items (draft prices TBD JaySmokey). Herb Hedgehog pet circles beds."
   },
   "quest": {
    "id": "sorrel-for-the-encampment-draft",
    "giver": "Sorrelwood Herbalist Apprentice",
    "steps": [
     "Talk in garden (13,28) via gate (16,29)",
     "Gather 3 moon-sorrel from tall-grass patches NE (24-29,9-12) and SE (23-28,28-31); each patch may spawn Herb Hedgehog guard",
     "Return; apprentice brews Sorrel Tonic for encampment elder"
    ],
    "reward": "Herb Bundle Satchel (Bogey item-b063-03) + Sorrel Tonic x2 (draft effect TBD)",
    "seed_randomized": "patch choice + guard count 1-2 from seed 44909; gate/paths fixed"
   },
   "chest": {
    "at": [
     8,
     5
    ],
    "loot_table_seed_roll": [
     {
      "item": "Herb x3",
      "weight": 50
     },
     {
      "item": "Coins x90",
      "weight": 30
     },
     {
      "item": "Sorrelwood Longbow (Bogey item-b063-08)",
      "weight": 15
     },
     {
      "item": "Seed Shard x1",
      "weight": 5
     }
    ],
    "note": "roll once per save seed 44909+chest id; rock ring leaves south approach, interact from (8,6)"
   },
   "encounters": {
    "rate": "step-based seed 44909; path 3%, grass 7%, tall grass 14%, riverbank 9%; none on bridge/gate/door front/garden",
    "table": [
     {
      "mon": "Herb Hedgehog (Bogey mon-b063-03)",
      "weight": 30,
      "lvl": "4-6"
     },
     {
      "mon": "Moss Fox (Bogey mon-b063-08)",
      "weight": 25,
      "lvl": "5-7"
     },
     {
      "mon": "Seed Husk",
      "weight": 20,
      "lvl": "4-6"
     },
     {
      "mon": "Dew Slime",
      "weight": 15,
      "lvl": "4-5"
     },
     {
      "mon": "Elder Treant (Bogey mon-b063-13, rare near elder tree)",
      "weight": 10,
      "lvl": "8-10"
     }
    ],
    "battle_bg": "this instance: river bridge + elder tree canopy"
   },
   "animated_tiles": [
    "river ripples/foam flowing west->east under bridge, wind-synced",
    "whole tree canopies sway as one layer over trunks on global windflow, gust wave travels map",
    "every blade of tall grass bends with per-blade phase",
    "hut door 4 frames, chimney smoke drifts with wind",
    "lanterns swing+flicker wind-synced glow",
    "garden gate creak 4 frames",
    "pond lily pads bob, dragonflies",
    "chest lid sparkle pulse"
   ],
   "scale_qa": {
    "hero": "32px = 2 subtiles tall, hut door 2 subtiles, hut 7x5 subtiles, elder trunk 2x2 canopy 6 wide",
    "camera": "12-16 subtiles wide mobile follow, never full-map tiny",
    "y_sort": "feet y; canopy/roof/bridge rails overhead"
   },
   "collision_prompt_for_buffy": "COLLISION (no noclip): river/pond water, fences, trees/elder trunk+roots, hut walls/roof, rocks, stumps, logs, herb beds, lanterns, chest and NPCs SOLID. Only wooden bridge (20-21,15-18) crosses river; only gate (16,29) passes garden fence; only hut door (7,24) passes hut. Feet-only box smaller than sprite, slide along collision axis-separated, tap-to-move A* around solids, Y-sort by feet. Test left/right/diagonal at bridge ends, gate, door: never clip into water/fence/wall. Canopy overhead: walk behind trunk only where trunk cell not solid.",
   "qa_bfs_reachable": {
    "north_exit": true,
    "south_exit": true,
    "west_exit": true,
    "east_exit": true,
    "chest_front": true,
    "npc_front": true,
    "hut_door_front": true,
    "gate": true,
    "bridge_mid": true,
    "elder_tree_front": true,
    "pond_bank": true,
    "garden_inside": true
   },
   "bridge_cells": [
    [
     20,
     15
    ],
    [
     21,
     15
    ],
    [
     20,
     16
    ],
    [
     21,
     16
    ],
    [
     20,
     17
    ],
    [
     21,
     17
    ],
    [
     20,
     18
    ],
    [
     21,
     18
    ]
   ],
   "qa_notes": [
    "BFS from north exit reaches all 4 exits, chest approach, NPC front, hut door front, gate, bridge mid, elder front, pond bank, garden",
    "river solid everywhere except bridge rect (20,15)-(21,18); fence solid except gate (16,29)"
   ]
  },
  "D4-9": {
   "id": "D4-9",
   "name_draft": "Dark Deep Forest — Ruined Herbalist Clearing & Bone Bridge (draft name, placeholder)",
   "draft": true,
   "world": "dark",
   "mirror_of": "L4-9 light deep forest",
   "skewed_mirror": true,
   "size_subtiles": [
    40,
    36
   ],
   "subtile_px": 16,
   "seed": 44910,
   "art": "media-generation-transform-the-first-image-into-0-95a25079-f181-4e6b-8b6f-f6ec3d9b0e93.webp",
   "art_flags": [
    "concept art only: rebuild from LOP tiles, do not ship as walkable background",
    "some purple flowers/living plants remain in art: engine tiles must be all dead — ash dirt, corpses, dead bushes only, no green/living grass",
    "corpses sparse in art: scatter more corpse/ribcage decals on dirt, never on paths/bridge",
    "west/east exits not clear gaps in art: clear 2-tile gaps at (0,25) and (39,25); grid authoritative"
   ],
   "legend": {
    ".": "ash dirt walkable, corpse decals",
    "p": "dirt path",
    "=": "bone bridge (only blood-river crossing)",
    "B": "blood river/pond SOLID",
    "#": "dead forest wall SOLID",
    "F": "bone fence SOLID",
    "G": "garden gate passable",
    "H": "ruined hut wall/roof SOLID",
    "D": "hut door trigger",
    "E": "eye tree trunk SOLID 2x2, pupils follow player, canopy overhead",
    "r": "roots SOLID",
    "T": "dead tree SOLID",
    "R": "obsidian rock SOLID",
    "S": "stump SOLID",
    "O": "charred log SOLID",
    "b": "withered herb bed SOLID (interact from edge)",
    "C": "chest SOLID",
    "N": "NPC SOLID",
    "L": "purple lantern SOLID",
    "a": "ash tufts walkable, higher encounters",
    "c": "corpse decal walkable, flies",
    "k": "ribcage SOLID"
   },
   "grid": [
    "###################pp###################",
    "###################pp###################",
    "##.................pp.................##",
    "##.................pp.................##",
    "##....RR..R........pp...........EE....##",
    "##......C..R...c...pp...........EE....##",
    "##....R...R........pp...k......rrrr...##",
    "##.................pp.................##",
    "##..........T......pp...aaaaaa...c....##",
    "##...T.............pp...aaTaaa........##",
    "##EE.....c.........pp...aaaaaa........##",
    "##EE............S..pp...aaaaaa.....T..##",
    "##....R.......O....pp.L....R..........##",
    "##.................pp.................##",
    "##BBBBBBBBBBBBBBBBB==BBBBBBBBBBBBBBBBB##",
    "##BBBBBBBBBBBBBBBBB==BBBBBBBBBBBBBBBBB##",
    "##BBBBBBBBBBBBBBBBB==BBBBBBBBBBBBBBBBB##",
    "##BBBBBBBBBBBBBBBBB==BBBBBBBBBBBBBBBBB##",
    "##.................pp.................##",
    "##.................pp...............EE##",
    "##..HHHHHHH........pp...c...........EE##",
    "##..HHHHHHH........pp........k........##",
    "##..HHHHHHH.......Lpp.............O...##",
    "##..HHHHHHH.c......pp.................##",
    "##..HHHDHHH........pp.........c.......##",
    "pppppppppppppppppppppppppppppppppppppppp",
    "pppppppppppppppppppppppppppppppppppppppp",
    "##.FFFFFFFFFFFFFF..pp..........BBBBBB.##",
    "##.F............F..pp..aaaaaa..BBBBBB.##",
    "##.F.bb.bb.bbN..F..pp..aaaaaa..BBBBBB.##",
    "##.F............Gpppp..aaaaaS..BBBBBB.##",
    "##.F...c........F..pp..aaaaaa.........##",
    "##.F.bb.bb.bb...F.ppp....T.........EE.##",
    "##.FFFFFFFFFFFFFF.ppp..c...........EE.##",
    "##################pp####################",
    "##################pp####################"
   ],
   "exits": {
    "north": {
     "at": [
      19,
      0
     ],
     "to": "D4-8 dark south forest",
     "spawn": [
      19,
      33
     ],
     "align": "x=19-20 matches D4-8 south exit x=19"
    },
    "south": {
     "at": [
      18,
      35
     ],
     "to": "D4-10",
     "spawn": [
      18,
      2
     ],
     "align": "x=18-19 skewed 1 west vs light; D4-10 north exit must use x=18"
    },
    "west": {
     "at": [
      0,
      25
     ],
     "to": "D3-9",
     "spawn": [
      37,
      25
     ],
     "align": "y=25-26 skewed 1 south vs light y=24"
    },
    "east": {
     "at": [
      39,
      25
     ],
     "to": "D5-9",
     "spawn": [
      2,
      25
     ],
     "align": "y=25-26"
    }
   },
   "doors": [
    {
     "at": [
      7,
      24
     ],
     "to": "ruined-herbalist-hut-interior (draft, build exterior+interior+door link together)",
     "spawn_inside": [
      7,
      22
     ],
     "facing": "up",
     "anim": "4-frame door open fwd, reverse on exit, fade; steer to center, never clip"
    }
   ],
   "npc_event": {
    "npc": "Cursed Sorrelwood Herbalist (draft name) — Bogey outfit-b063-03 shadow palette swap, agent-dwellable (ALL NPCs selectable)",
    "at": [
     13,
     29
    ],
    "wander_radius": 2,
    "agent_dwellable": true,
    "event": "Endlessly tends withered beds in bone-fenced garden; eye trees turn to watch on dialogue. First talk offers quest, repeat sells shadow herbs / identifies seed items (draft prices TBD JaySmokey). Shadow Herb Hedgehog circles beds."
   },
   "quest": {
    "id": "grave-sorrel-for-the-dead-draft",
    "giver": "Cursed Sorrelwood Herbalist",
    "steps": [
     "Talk in garden (13,29) via gate (16,30)",
     "Gather 3 grave-sorrel from ash-tuft patches NE (24-29,8-11) and SE (23-28,28-31); each patch may spawn Shadow Herb Hedgehog guard",
     "Return; herbalist brews Grave Tonic, eye trees blink in unison, curse loosens"
    ],
    "reward": "Grave Sorrel Satchel (Bogey item-b063-03 corrupted) + Grave Tonic x2 (draft effect TBD)",
    "seed_randomized": "patch choice + guard count 1-2 from seed 44910; gate/paths fixed"
   },
   "chest": {
    "at": [
     8,
     5
    ],
    "loot_table_seed_roll": [
     {
      "item": "Shadow Herb x3",
      "weight": 50
     },
     {
      "item": "Cursed Coins x110",
      "weight": 30
     },
     {
      "item": "Gravewood Longbow (Bogey item-b063-08 corrupted)",
      "weight": 15
     },
     {
      "item": "Void Shard x1",
      "weight": 5
     }
    ],
    "note": "roll once per save seed 44910+chest id; rock ring leaves south approach, interact from (8,7)"
   },
   "encounters": {
    "rate": "step-based seed 44910; path 4%, ash dirt 8%, ash tufts 15%, bloodbank 10%; none on bridge/gate/door front/garden",
    "table": [
     {
      "mon": "Shadow Herb Hedgehog (Bogey mon-b063-03 corrupted)",
      "weight": 30,
      "lvl": "6-8"
     },
     {
      "mon": "Ash Fox (Bogey mon-b063-08 Moss Fox, shadow variant)",
      "weight": 25,
      "lvl": "6-9"
     },
     {
      "mon": "Corpse Husk (seed-husk dark mirror)",
      "weight": 20,
      "lvl": "6-8"
     },
     {
      "mon": "Blood Slime (dew-slime dark mirror)",
      "weight": 15,
      "lvl": "5-7"
     },
     {
      "mon": "Eye Treant (Bogey mon-b063-13 Elder Treant, cursed rare near eye trees)",
      "weight": 10,
      "lvl": "9-11",
      "note": "pupils converge before swirl"
     }
    ],
    "battle_bg": "this instance: blood river + bone bridge + eye trees, pupils track active party member"
   },
   "animated_tiles": [
    "blood river/pond ripples flowing west->east under bone bridge, wind-synced, blood lily bob",
    "eye tree pupils (all 4 eye trees): offset toward player clamped 3px, smooth lerp, blink 4-7s staggered, all blink on quest turn-in",
    "whole dead canopies sway as one layer over trunks on global windflow, gust wave travels map, branches creak",
    "ash tufts bend per-tuft phase; ash/leaves drift; NO living grass",
    "ruined hut door 4 frames, purple chimney smoke drifts with wind",
    "purple lanterns swing+flicker wind-synced glow",
    "bone garden gate creak 4 frames",
    "corpse cloth flutter + fly specks",
    "chest gem lock pulse"
   ],
   "scale_qa": {
    "hero": "32px = 2 subtiles tall, hut door 2 subtiles, hut 7x5 subtiles, eye trunk 2x2 canopy 6 wide",
    "camera": "12-16 subtiles wide mobile follow, never full-map tiny",
    "y_sort": "feet y; canopy/roof/bridge rails overhead"
   },
   "collision_prompt_for_buffy": "COLLISION (no noclip): blood river/pond, bone fences, dead+eye trees/roots, ruined hut walls/roof, obsidian rocks, stumps, charred logs, ribcages, withered beds, lanterns, chest and NPCs SOLID. Only bone bridge (19-20,14-17) crosses blood river; only gate (16,30) passes garden fence; only hut door (7,24) passes hut. Feet-only box smaller than sprite, slide along collision axis-separated, tap-to-move A* around solids, Y-sort by feet. Test left/right/diagonal at bridge ends, gate, door, exits: never clip into blood/fence/wall. Eye canopy overhead: walk behind trunk only where trunk cell not solid.",
   "qa_bfs_reachable": {
    "north_exit": true,
    "south_exit": true,
    "west_exit": true,
    "east_exit": true,
    "chest_front": true,
    "npc_front": true,
    "hut_door_front": true,
    "gate": true,
    "bridge_mid": true,
    "elder_eye_front": true,
    "blood_pond_bank": true,
    "garden_inside": true,
    "west_eye_front": true,
    "east_eye_front": true
   },
   "bridge_cells": [
    [
     19,
     14
    ],
    [
     20,
     14
    ],
    [
     19,
     15
    ],
    [
     20,
     15
    ],
    [
     19,
     16
    ],
    [
     20,
     16
    ],
    [
     19,
     17
    ],
    [
     20,
     17
    ]
   ],
   "qa_notes": [
    "BFS from north exit reaches all 4 exits, chest approach, NPC front, hut door front, gate, bridge mid, elder/west/east eye fronts, blood pond bank, garden",
    "blood solid everywhere except bridge rect (19,14)-(20,17); bone fence solid except gate (16,30)",
    "skew vs L4-9: river 1 up, paths 1 west/1 south, south exit x=18"
   ]
  },
  "D4-8": {
   "id": "D4-8",
   "name_draft": "Dark South Forest — Blood River & Ruined Meadery (draft name, placeholder)",
   "draft": true,
   "world": "dark",
   "mirror_of": "L4-8 south-forest",
   "skewed_mirror": true,
   "size_subtiles": [
    40,
    36
   ],
   "subtile_px": 16,
   "seed": 44808,
   "art": "media-generation-transform-the-first-image-into-0-91c6c746-fc5d-45dd-8df7-7c9d7b73dc0b.webp",
   "art_flags": [
    "west exit obscured by eye tree in art: clear 2-tile gap at (0,18)-(1,19) in engine tiles",
    "corpses sparse in art: scatter more corpse/ribcage decals on dirt, never on paths",
    "concept art only: rebuild from LOP tiles, do not ship as walkable background"
   ],
   "legend": {
    ".": "ash dirt (walkable, corpse decals)",
    "p": "dirt path",
    "=": "bone bridge (only river crossing)",
    "B": "blood river SOLID",
    "#": "dead forest wall SOLID",
    "F": "bone fence SOLID",
    "G": "gate (passable, creak anim)",
    "H": "hut wall/roof SOLID",
    "D": "hut door trigger",
    "V": "cave maw door trigger",
    "E": "eye tree trunk SOLID 2x2, canopy overhead Y-sort",
    "T": "dead tree SOLID",
    "R": "obsidian rock SOLID",
    "S": "stump SOLID",
    "O": "charred logs SOLID",
    "C": "chest SOLID interact from front",
    "N": "NPC SOLID",
    "L": "lantern SOLID",
    "c": "corpse decal walkable, 0.85x speed, flies",
    "k": "ribcage SOLID"
   },
   "grid": [
    "####################pp###########BB#####",
    "####################pp###########BB#####",
    "##........EE........pp..........BBB...##",
    "##.EE.....EE........pp..........BB....##",
    "##.EE...............pp.........BBB..EE##",
    "##..........T.......ppT........BB...EE##",
    "##....T.............pp........BBB.....##",
    "##..................pp.......BEE......##",
    "##................pppp...c...BEE......##",
    "##..............Cp..pp......BBB....RRRR#",
    "##..................pp.R...BBB.....RRRR#",
    "##..................pp.....BB......RVRR#",
    "##EE.....R........c.pp....BBB......pp.##",
    "##EE......S...F.....pp...BBB.......p..##",
    "##....S.......F..T..pp...BB....R..p...##",
    "##.......OOO..F.....pp..BBB.......p...##",
    "##...T..S.....F.....pp..BB........pR..##",
    "##............F.....pp.BBB....k..p....##",
    "ppppppppppppppGppppppp=====ppppppppppppp",
    "ppppppppppppppGppppppp=====ppppppppppppp",
    "##.EE......p..F..k..pp..BB...c........##",
    "##.EE.....pT..F.....pp..BBB...........##",
    "##........p...F.....pp...BBB......T...##",
    "##..HHHHHHH...F.....pp....BBB.........##",
    "##..H.....H.c.......pp.....BBB........##",
    "##..H.....H.....R...pp......BBB..c....##",
    "##..H.....H.........pc.......BBBB.....##",
    "##..HHHDHHH........ppp.....R..BBBB....##",
    "##....LpNL.........pp...........BBBB..##",
    "##...........T.....pp...T........BBBB.##",
    "##.................pp..............BB.##",
    "##......EE.........pp.......T.......EE##",
    "##......EE.....EE..pp...............EE##",
    "##.............EE..pp.................##",
    "###################pp###################",
    "###################pp###################"
   ],
   "exits": {
    "north": {
     "at": [
      20,
      0
     ],
     "to": "D4-7 shadow-encampment",
     "spawn": [
      20,
      33
     ],
     "align": "x=20 matches D4-7 south exit"
    },
    "south": {
     "at": [
      19,
      35
     ],
     "to": "D4-9",
     "spawn": [
      19,
      2
     ],
     "align": "x=19 skewed 1 tile vs light mirror, D4-9 north exit must use x=19"
    },
    "west": {
     "at": [
      0,
      18
     ],
     "to": "D3-8",
     "spawn": [
      37,
      18
     ],
     "align": "y=18"
    },
    "east": {
     "at": [
      39,
      18
     ],
     "to": "D5-8",
     "spawn": [
      2,
      18
     ],
     "align": "y=18"
    }
   },
   "doors": [
    {
     "at": [
      7,
      27
     ],
     "to": "ruined-meadery-interior (draft, build next dark interior)",
     "spawn_inside": [
      7,
      25
     ],
     "facing": "up",
     "anim": "4-frame flap/door open fwd, reverse on exit, fade"
    },
    {
     "at": [
      36,
      11
     ],
     "to": "dark-beginner-cave (future instance)",
     "spawn_inside": [
      36,
      13
     ],
     "facing": "up",
     "anim": "maw teeth part 4 frames, fade"
    }
   ],
   "npc_event": {
    "npc": "Cursed Honeywharf Brewer (draft name) — Bogey outfit-b062-01 LOP conversion sample, shadow palette swap",
    "at": [
     8,
     28
    ],
    "wander_radius": 3,
    "agent_dwellable": true,
    "event": "Brewer endlessly stirs an empty barrel; eye trees turn to watch when dialogue opens. First talk: quest offer. Repeat: sells shadow herb / cursed coins exchange (draft prices TBD JaySmokey)."
   },
   "quest": {
    "id": "mead-for-the-dead-draft",
    "giver": "Cursed Honeywharf Brewer",
    "steps": [
     "Talk to brewer at ruined meadery (8,28)",
     "Collect 3 grave-honey from eye-tree hives at (3,20),(30,7),(36,31) — each hive guards: 2x Shadow Meadery Bee (Bogey mon-b062-01 corrupted)",
     "Return across bone bridge/gate; brewer brews Grave Mead, eye trees blink in unison, curse loosens"
    ],
    "reward": "Barrel Lid Shield (Bogey item-b062-06) + Grave Mead x1 (draft effect: revive at 25% HP, TBD)",
    "seed_randomized": "hive guard count 2-3 and bee level +/-1 from instance seed 44808; hive positions fixed so paths stay valid"
   },
   "chest": {
    "at": [
     16,
     9
    ],
    "loot_table_seed_roll": [
     {
      "item": "Shadow Herb x2",
      "weight": 50
     },
     {
      "item": "Cursed Coins x120",
      "weight": 30
     },
     {
      "item": "Puppet String Dagger (Bogey item-b062-02)",
      "weight": 15
     },
     {
      "item": "Void Shard x1",
      "weight": 5
     }
    ],
    "note": "roll once per save from seed 44808 + chest id; chest stays open, red gem lock anim"
   },
   "encounters": {
    "rate": "step-based, seed 44808; paths 4%, ash-dirt 8%, corpsefield/ashfield SE 14%, bloodbank 10%; no encounters on bridge/gate/door fronts",
    "table": [
     {
      "mon": "Shadow Meadery Bee (mon-b062-01 corrupted)",
      "weight": 30,
      "lvl": "6-8"
     },
     {
      "mon": "Ash Fox (Bogey mon-b063-08 Moss Fox, shadow variant)",
      "weight": 25,
      "lvl": "6-9"
     },
     {
      "mon": "Blood Slime (dew-slime dark mirror)",
      "weight": 20,
      "lvl": "5-7"
     },
     {
      "mon": "Corpse Husk (seed-husk dark mirror)",
      "weight": 15,
      "lvl": "7-9"
     },
     {
      "mon": "Eye Treant (Bogey mon-b063-13 Elder Treant, cursed rare)",
      "weight": 10,
      "lvl": "9-11",
      "note": "only near eye trees, pupils converge before swirl"
     }
    ],
    "battle_bg": "this instance: blood river + eye trees, pupils track active party member"
   },
   "animated_tiles": [
    "blood river ripples + waterfall foam, flow direction NE->SE, wind-synced",
    "eye tree pupils: offset toward player, clamped 3px, smooth lerp, blink every 4-7s staggered, all blink on quest turn-in",
    "whole dead canopies sway as one layer over trunks on global windflow, branches creak, ash/leaves drift with gust wave",
    "purple lanterns swing+flicker wind-synced, glow radius pulses",
    "gate creak swing 4 frames",
    "hut door 4 frames",
    "corpse cloth flutter + fly specks",
    "chest gem lock pulse",
    "grass = none: dirt/ash only, ash tufts bend with wind"
   ],
   "scale_qa": {
    "hero": "32px = 2 subtiles tall, door 2 subtiles, hut 7x5 subtiles (~3.5 hero heights roof), eye tree trunk 2x2 canopy 5 wide",
    "camera": "12-16 subtiles wide mobile, follow hero, never full-map tiny",
    "y_sort": "sort by feet y; canopy/roof/bridge rails overhead layer"
   },
   "collision_prompt_for_buffy": "COLLISION (no noclip): blood river/water, bone fences, dead+eye trees, hut walls/roof, obsidian rocks, stumps, charred logs, ribcages, lanterns, chest and NPCs are all SOLID. Only the bone bridge crosses the blood river; only the gate passes the fence; only doors/cave maw pass buildings/cliffs. Feet-only collision box smaller than sprite, slide along collision (axis-separated resolve), tap-to-move A* around solids, Y-sort by feet. Test approaches from left/right/diagonal at bridge ends, gate, door, cave: never clip into river/fence/wall. Eye-tree canopy is overhead (walk behind trunk base only where trunk cell is not solid).",
   "qa_bfs_reachable": {
    "north_exit": true,
    "south_exit": true,
    "west_exit": true,
    "east_exit": true,
    "chest_front": true,
    "npc_front": true,
    "hut_door_front": true,
    "cave_front": true,
    "bridge_mid": true,
    "gate": true,
    "ashfield_SE": true,
    "east_bank": true
   },
   "bridge_cells": [
    [
     22,
     18
    ],
    [
     23,
     18
    ],
    [
     24,
     18
    ],
    [
     25,
     18
    ],
    [
     26,
     18
    ],
    [
     22,
     19
    ],
    [
     23,
     19
    ],
    [
     24,
     19
    ],
    [
     25,
     19
    ],
    [
     26,
     19
    ]
   ],
   "qa_notes": [
    "BFS from north exit reaches all 4 exits, chest front, NPC front, hut door front, cave front, gate, bridge mid, SE ashfield",
    "river solid everywhere except bridge rect (22,18)-(26,19); fence solid except gate (14,18-19)"
   ]
  }
 },
 "darkRegistry": {
  "count": 100
 }
};
