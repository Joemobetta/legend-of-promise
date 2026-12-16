// Extra Navi instances (L4-10, D4-10) built from Navi feed layout specs, 48x36 native.
export const INSTANCE_V2_EXTRA = {
 "source": "Navi 08:15 L4-10 + 08:25 D4-10 messages; grids rebuilt by Buffy pending Navi JSON zip",
 "instances": {
  "L4-10": {
   "id": "L4-10",
   "name_draft": "Cobblebrook Riverbend — Falls, Stone Bridge & Teahouse Landing (draft name, placeholder)",
   "draft": true,
   "world": "light",
   "size_subtiles": [
    48,
    36
   ],
   "subtile_px": 16,
   "seed": 45010,
   "legend": {
    ".": "grass",
    "p": "dirt path",
    "=": "stone bridge / stepping stones (only river crossings)",
    "~": "river/pond/waterfall SOLID",
    "#": "forest wall SOLID",
    "F": "fence SOLID",
    "G": "garden gate passable",
    "H": "teahouse wall/roof SOLID",
    "D": "teahouse door trigger (interior not built)",
    "T": "tree SOLID",
    "R": "rock SOLID",
    "b": "tea bed SOLID (interact from edge)",
    "C": "chest SOLID",
    "L": "lantern SOLID",
    "g": "tall grass walkable, higher encounters",
    "K": "cliff SOLID"
   },
   "grid": [
    "####################pp##########################",
    "#...................pp.........................#",
    "#...................pp.........................#",
    "#...................pp......T..................#",
    "#...................pp...............RRR...T...#",
    "#...............T...pp...............RCR.......#",
    "#...................pp........gggggRgRgRggg....#",
    "#........T..........pp........ggggggggggggg....#",
    "#.........T.........pp...T....ggggggggggggg....#",
    "#KKKKKK.............pp........gggTggggggggg....#",
    "#KKKKKK.......T.....pp........ggggggggggggg....#",
    "#KKKKKK.............pp........ggggggggggggg....#",
    "#KKKKKK.............pp....T...ggggggggggggg.T..#",
    "#KKKKKK.T...........pp..................R......#",
    "#KKRKKK......T......pp.........................#",
    "#KKKKKK.............pp.........................#",
    "#~~~~~~~~~~~~~~~~~~~==~~~~~~~~~~~~==~~~~~~~~~~~#",
    "#~~~~~~~~~~~~~~~~~~~==~~~~~~~~~~~~==~~~~~~~~~~~#",
    "#~~~~~~~~~~~~~~~~~~~==~~~~~~~~~~~~==~~~~~~~~~~~#",
    "#~~~~~~~~~~~~~~~~~~~==~~~~~~~~~~~~==~~~~~~~~~~~#",
    "#...HHHHHHHH........pp.........................#",
    "#...HHHHHHHH........pp.........................#",
    "#...HHHHHHHH....T...pp.....T...................#",
    "#...HHHDHHHH........pp.........................#",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "#...................pp........T............T...#",
    "#..FFFFFFFFFFFF.....pp.........................#",
    "#..F.......bb.F.....ppggggggggggggg.........T..#",
    "#..FRbb.......F.....ppggggggggggggg............#",
    "#..F..........G.....ppggggggggggggg.....~~~~~~.#",
    "#..F.bb....bb.F.....ppggggggggggggg.....~~~~~~.#",
    "#..F..........F.....ppggggggggggggg.....~~~~~~.#",
    "#..FFFFFFFFFFFF.....ppggggggggggggg.....~~~~~~.#",
    "#...................pp......T...........~~~~~~.#",
    "####################pp##########################"
   ],
   "exits": {
    "north": {
     "at": [
      20,
      0
     ],
     "to": "L4-9",
     "spawn": [
      20,
      33
     ],
     "align": "x=20-21 aligns with L4-9 south exit x=20; spawn is in L4-9 40x36 coords"
    },
    "south": {
     "at": [
      20,
      35
     ],
     "to": "L4-11 (not in WORLD100 yet)",
     "spawn": [
      20,
      2
     ],
     "align": "x=20-21; L4-11 north exit must use x=20"
    },
    "west": {
     "at": [
      0,
      24
     ],
     "to": "L3-10 (not in WORLD100 yet)",
     "spawn": [
      37,
      24
     ],
     "align": "y=24-25"
    },
    "east": {
     "at": [
      47,
      24
     ],
     "to": "L5-10 (not in WORLD100 yet)",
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
      23
     ],
     "to": "teahouse-interior (draft, not built)",
     "facing": "up",
     "anim": "door open 4f, fade; exterior+interior+door together next"
    }
   ],
   "npc_event": {
    "npc": "Cobblebrook Teahouse Keeper's Apprentice (draft name) — Bogey outfit-b063-01 (verify id), agent-dwellable (ALL NPCs selectable)",
    "at": [
     9,
     30
    ],
    "wander_radius": 2,
    "event": "Tending the tea garden beside the teahouse; first talk offers quest; repeat sells tea / identifies seed items (draft prices TBD JaySmokey). Teapot Mouse pet."
   },
   "quest": {
    "id": "teacup-for-the-riverbend-draft",
    "giver": "Cobblebrook Teahouse Keeper's Apprentice",
    "steps": [
     "Talk to the Teahouse Keeper's Apprentice in the tea garden (9,30) via gate (14,30)",
     "Recover 3 porcelain cups from NE/SE tall-grass patches (Porcelain Frog / Teapot Mouse guards; seed-randomized from 45010)",
     "Return; apprentice pours Riverbend Tea in thanks"
    ],
    "reward": "Porcelain Teacup Wand (Bogey item-b063-01) + Riverbend Tea x2 (draft effect TBD)",
    "seed_randomized": "tall-grass patch choice and guard counts seed 45010; gate/paths fixed"
   },
   "chest": {
    "at": [
     38,
     5
    ],
    "loot_table_seed_roll": [
     {
      "item": "Coins x120",
      "weight": 45
     },
     {
      "item": "Herb x3",
      "weight": 30
     },
     {
      "item": "Teapot Lid Shield (Bogey item-b063-06)",
      "weight": 20
     },
     {
      "item": "Seed Shard x1",
      "weight": 5
     }
    ],
    "note": "roll once per save seed 45010 + chest id; stone ring open to south, interact from (38,6)"
   },
   "encounters": {
    "rate": "step-based seed 45010; path 3%, grass 7%, tall grass 14%, riverbank 9%, stepping stones 12%; none on bridge/gate/door/garden",
    "table": [
     {
      "mon": "Teapot Mouse (Bogey mon-b063-01)",
      "weight": 30,
      "lvl": "TBD"
     },
     {
      "mon": "Porcelain Frog (Bogey mon-b063-06)",
      "weight": 25,
      "lvl": "TBD"
     },
     {
      "mon": "Dew Slime",
      "weight": 20,
      "lvl": "TBD"
     },
     {
      "mon": "Moss Fox (Bogey mon-b063-08)",
      "weight": 15,
      "lvl": "TBD"
     },
     {
      "mon": "Porcelain Kirin (Bogey mon-b063-11, rare near falls)",
      "weight": 10,
      "lvl": "TBD"
     }
    ],
    "battle_bg": "this instance: waterfall, stone bridge and teahouse landing"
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
    ],
    [
     20,
     19
    ],
    [
     21,
     19
    ],
    [
     34,
     16
    ],
    [
     35,
     16
    ],
    [
     34,
     17
    ],
    [
     35,
     17
    ],
    [
     34,
     18
    ],
    [
     35,
     18
    ],
    [
     34,
     19
    ],
    [
     35,
     19
    ]
   ],
   "qa_bfs_reachable": {
    "north_exit": true,
    "south_exit": true,
    "west_exit": true,
    "east_exit": true,
    "chest_front": true,
    "npc_front": true,
    "gate": true,
    "bridge_mid": true,
    "stepping_stones": true,
    "pond_bank": true,
    "garden_inside": true
   },
   "qa_notes": [
    "Grid rebuilt by Buffy from Navi 08:15 L4-10 layout message until Navi JSON arrives; replace with Navi authoritative JSON when zip is delivered.",
    "All 4 exits, chest approach, gate, NPC, bridge, stepping stones, pond bank reachable in BFS."
   ]
  },
  "D4-10": {
   "id": "D4-10",
   "name_draft": "Bloodfall Riverbend — Bone Bridge & Ruined Teahouse (draft name, placeholder)",
   "draft": true,
   "world": "dark",
   "mirror_of": "L4-10 (skewed)",
   "size_subtiles": [
    48,
    36
   ],
   "subtile_px": 16,
   "seed": 45011,
   "legend": {
    ".": "ash dirt walkable",
    "p": "dirt path",
    "=": "bone bridge / skull stones (only blood-river crossings)",
    "B": "blood river/pond/waterfall SOLID",
    "#": "dead forest wall SOLID",
    "F": "bone fence SOLID",
    "G": "gate passable",
    "H": "ruined teahouse wall/roof SOLID",
    "D": "teahouse door trigger (interior not built)",
    "T": "dead tree SOLID",
    "R": "obsidian rock SOLID",
    "b": "withered bed SOLID",
    "C": "chest SOLID",
    "L": "purple lantern SOLID",
    "a": "corpse-grass walkable, higher encounters",
    "c": "corpse decal walkable",
    "K": "cliff SOLID"
   },
   "grid": [
    "##################pp############################",
    "#.................pp...........................#",
    "#.................pp...........................#",
    "#.................pp...........................#",
    "#........T..RRR...pp...........T...............#",
    "#...........RCR...pp...........................#",
    "#...........R.R...pp....aaaRaaaaaa.............#",
    "#.........T.......pp....aaaaaaaaaa.............#",
    "#KKKKKK.........T.pp....aTaaaaaaaa.............#",
    "#KKKKKK...........pp....aaaaaaaaaa........T....#",
    "#KKKKKK........T..pp....aaaaaaaaaa.............#",
    "#KKKKKK...........pp....aaaaaaaaaa.............#",
    "#KKRKKK.T.........pp......T.................T..#",
    "#KKKKKK...........pp.......................R...#",
    "#KKKKKK...........pp...........................#",
    "#BBBBBBBBBBBBBBBBB==BBBBBBBBBBBB==BBBBBBBBBBBBB#",
    "#BBBBBBBBBBBBBBBBB==BBBBBBBBBBBB==BBBBBBBBBBBBB#",
    "#BBBBBBBBBBBBBBBBB==BBBBBBBBBBBB==BBBBBBBBBBBBB#",
    "#BBBBBBBBBBBBBBBBB==BBBBBBBBBBBB==BBBBBBBBBBBBB#",
    "#.......T.........pp...........................#",
    "#.................pp................HHHHHHHH...#",
    "#.................pp................HHHHHHHH...#",
    "#.............T...pp.......T........HHHHHHHH...#",
    "#.................pp................HHHDHHHH...#",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "#...........R.....pp..........T.............T..#",
    "#.................pp..............FFFFFFFFFFFF.#",
    "#..BBBBBBBBB......pp..aaaaaaaaaa..F.......bb.F.#",
    "#..BBBBBBBBB......pp..aaaaaaaaaa..F..bb......F.#",
    "#..BBBBBBBBB......pp..aaaaaaaaaa..G..........F.#",
    "#..BBBBBBBBB......pp..aaaaaaaaaa..F.......bb.F.#",
    "#..BBBBBBBBB......pp..aaaaaaaaaa..F..........F.#",
    "#..BBBBBBBBB......pp..aaaaaaaaaa..FFFFFFFFFFFF.#",
    "#..BBBBBBBBB......pp.........T.................#",
    "##################pp############################"
   ],
   "exits": {
    "north": {
     "at": [
      18,
      0
     ],
     "to": "D4-9",
     "spawn": [
      18,
      33
     ],
     "align": "x=18-19 aligns with D4-9 south exit x=18; spawn is in D4-9 40x36 coords"
    },
    "south": {
     "at": [
      18,
      35
     ],
     "to": "D4-11 (not in WORLD100 yet)",
     "spawn": [
      18,
      2
     ],
     "align": "x=18-19; D4-11 north exit must use x=18"
    },
    "west": {
     "at": [
      0,
      24
     ],
     "to": "D3-10 (not in WORLD100 yet)",
     "spawn": [
      45,
      24
     ],
     "align": "y=24-25"
    },
    "east": {
     "at": [
      47,
      24
     ],
     "to": "D5-10 (not in WORLD100 yet)",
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
      39,
      23
     ],
     "to": "ruined-teahouse-interior (draft, not built)",
     "facing": "up"
    }
   ],
   "npc_event": {
    "npc": "Teahouse Apprentice Shade (draft name)",
    "at": [
     40,
     30
    ],
    "wander_radius": 2,
    "event": "Tending the bone-fenced dead garden via gate (34,30). Content pending wire-up."
   },
   "quest": {
    "id": "broken-cups-for-the-shade-draft",
    "giver": "Teahouse Apprentice Shade",
    "steps": [
     "Talk to Shade in the dead garden (40,30) via gate (34,30)",
     "Recover 3 broken cups from corpse-grass NE + south",
     "Return to Shade"
    ],
    "reward": "Shadow Teacup Wand (draft) + Bloodfall Tea x2 (draft)"
   },
   "chest": {
    "at": [
     13,
     5
    ],
    "loot_table_seed_roll": [
     {
      "item": "Cursed Coins x120",
      "weight": 45
     },
     {
      "item": "Cursed Herb x3",
      "weight": 30
     },
     {
      "item": "Bone Teapot Shield (draft)",
      "weight": 20
     },
     {
      "item": "Dark Seed Shard x1",
      "weight": 5
     }
    ],
    "note": "roll once per save seed 45011 + chest id; bone ring open to south"
   },
   "bridge_cells": [
    [
     18,
     15
    ],
    [
     19,
     15
    ],
    [
     18,
     16
    ],
    [
     19,
     16
    ],
    [
     18,
     17
    ],
    [
     19,
     17
    ],
    [
     18,
     18
    ],
    [
     19,
     18
    ],
    [
     32,
     15
    ],
    [
     33,
     15
    ],
    [
     32,
     16
    ],
    [
     33,
     16
    ],
    [
     32,
     17
    ],
    [
     33,
     17
    ],
    [
     32,
     18
    ],
    [
     33,
     18
    ]
   ],
   "qa_bfs_reachable": {
    "north_exit": true,
    "south_exit": true,
    "west_exit": true,
    "east_exit": true,
    "chest_front": true,
    "npc_front": true,
    "gate": true,
    "bridge_mid": true,
    "skull_stones": true,
    "pond_bank": true,
    "garden_inside": true
   },
   "qa_notes": [
    "Grid rebuilt by Buffy from Navi 08:25 D4-10 layout message; tile link added now, D4-10 content wire-up later.",
    "All exits, chest approach, gate, bridge, skull stones reachable in BFS."
   ]
  }
 }
};
