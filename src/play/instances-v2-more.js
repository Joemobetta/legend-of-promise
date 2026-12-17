// Navi map instances from lop-map-instances-v2.zip (2026-12-16T09:04Z): L4-11, D4-11, L4-12, D4-12.
// 48x36 native, authoritative Navi grids/exits/NPC/quest/chest/encounters. Draft only.
export const INSTANCE_V2_MORE = {
 "source": "Navi lop-map-instances-v2.zip collected 2026-12-16T09:04Z",
 "instances": {
  "L4-11": {
   "id": "L4-11",
   "name_draft": "Sunmill Landing — Watermill, Wheat Fields & Bee Garden (draft name, placeholder)",
   "draft": true,
   "world": "light",
   "mirror_of": "D4-11 (future dark mirror, skewed: blood millpond, dead wheat, eye-tree scarecrow, corpse garden)",
   "size_subtiles": [
    48,
    36
   ],
   "subtile_px": 16,
   "seed": 45012,
   "size_note": "48x36 Buffy deployed engine size. North exit x=20-21 aligns L4-10 south exit x=20 exactly.",
   "art": "media-generation-top-down-3-4-golden-sun-gba-jr-0-c87821aa-6b97-4ae2-b9e2-0d332f8020cc.webp",
   "art_flags": [
    "concept art only: rebuild from LOP tiles, do not ship as walkable background",
    "art matches grid closely: mill+wheel NW, millpond+bridge, wheat NE with scarecrow+chest in hay ring, cobble road mid, fenced bee/veg garden SW, meadow+pond+apple trees SE",
    "grid authoritative: road straightened to y16-17, stream x14-15 with bridge y12, garden gate east (15,26)"
   ],
   "legend": {
    ".": "grass",
    "p": "dirt/cobble path",
    "=": "wooden bridge (stream crossing)",
    "~": "millpond/stream/pond SOLID",
    "#": "forest wall SOLID",
    "F": "fence SOLID",
    "G": "gate passable",
    "H": "mill wall/roof SOLID",
    "D": "mill door trigger",
    "w": "waterwheel SOLID (animated)",
    "T": "tree SOLID",
    "R": "rock SOLID",
    "S": "stump SOLID",
    "b": "veg bed SOLID (interact from edge)",
    "B": "beehive SOLID (interact from edge)",
    "h": "hay bale SOLID",
    "X": "scarecrow SOLID",
    "C": "chest SOLID",
    "N": "NPC SOLID",
    "L": "lantern SOLID",
    "i": "signpost SOLID",
    "g": "wheat/tall grass walkable, higher encounters"
   },
   "grid": [
    "####################pp##########################",
    "####################pp##########################",
    "##..................pp........................##",
    "##..................pp........................##",
    "##.HHHHHHHHww.....R.pp....ggggggggggggggggggg.##",
    "##.HHHHHHHHww.......pp..T.ggggggggggggggggggg.##",
    "##.HHHHHHHHww.......pp....ggggggggggggggggggg.##",
    "##.HHHDHHHHww.......pp....ggggggXggggggghhhgg.##",
    "##....p......~~~~~..pp....gggggggggggggghChgg.##",
    "##....p......~~~~~..pp....gggggggggggggghphgg.##",
    "##....p......~~~~~..pp....ggggggggggggggggggg.##",
    "##....p......~~~~~..pp....ggggggggggggggggggg.##",
    "##....pppppppp==pppppp..L.ggggggggggggggggggg.##",
    "##............~~....pp....ggggggggggggggggggg.##",
    "##...T........~~..L.pp....FFFFGFFFFFFFFFFFFFF.##",
    "##............~~....pp........................##",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "##..................pp........................##",
    "##...S..............pp.i......................##",
    "##................L.pp........................##",
    "##.FFFFFFFFFFFFF....pp....ggggggggggg......T..##",
    "##.F...........F....pp....ggggggggggg.........##",
    "##.F.bb.bb.bb..F....pp....ggggggggggg.........##",
    "##.F...........F....pp....ggggggggggg.~~~~~~~.##",
    "##.F.bb.bb.bb..F....pp....ggggggggggg.~~~~~~~.##",
    "##.FB....N.....G..pppp....ggggggggggg.~~~~~~~.##",
    "##.F...........F....pp....ggggggggggg.~~~~~~~.##",
    "##.FBbb.bb.bb..F....pp....ggggggggggg.~~~~~~~.##",
    "##.F...........F....pp................~~~~~~~.##",
    "##.F.bb.bb.bb..F....pp..L.....................##",
    "##.F...........F....pp.....T........R.........##",
    "##.FFFFFFFFFFFFF....pp...........T......T.....##",
    "##..................pp.....................R..##",
    "####################pp##########################",
    "####################pp##########################"
   ],
   "exits": {
    "north": {
     "at": [
      20,
      0
     ],
     "to": "L4-10 light Cobblebrook Riverbend",
     "spawn": [
      20,
      33
     ],
     "align": "x=20-21 matches L4-10 south exit exactly"
    },
    "south": {
     "at": [
      20,
      35
     ],
     "to": "L4-12 (next light instance)",
     "spawn": [
      20,
      2
     ],
     "align": "x=20-21; L4-12 north must use x=20"
    },
    "west": {
     "at": [
      0,
      16
     ],
     "to": "L3-11",
     "spawn": [
      45,
      16
     ],
     "align": "y=16-17"
    },
    "east": {
     "at": [
      47,
      16
     ],
     "to": "L5-11",
     "spawn": [
      2,
      16
     ],
     "align": "y=16-17"
    }
   },
   "doors": [
    {
     "at": [
      6,
      7
     ],
     "to": "sunmill-interior (draft, build exterior+interior+door link together; interior not yet built)",
     "spawn_inside": [
      6,
      5
     ],
     "facing": "up",
     "anim": "4-frame door open fwd, reverse on exit, fade; steer to center, never clip"
    }
   ],
   "npc_event": {
    "npc": "Sunmill Miller (draft name) — agent-dwellable (ALL NPCs selectable); outfit TBD from Bogey batches, do not invent id",
    "at": [
     9,
     26
    ],
    "wander_radius": 2,
    "event": "Tending veg beds + beehives inside fenced garden via gate (15,26); first talk offers quest, repeat sells flour/honey/bread (draft prices TBD JaySmokey). Bees circle hives (4,26)/(4,28)."
   },
   "quest": {
    "id": "grain-for-the-sunmill-draft",
    "giver": "Sunmill Miller",
    "steps": [
     "Talk in bee garden (9,26) via gate (15,26)",
     "Wheat sprites scattered 3 grain sacks in NE wheat (26-44,4-13) and SE meadow (26-36,21-28); each may spawn guard",
     "Return; miller restarts waterwheel grind, opens mill shop + bread rest"
    ],
    "reward": "Sunmill Loaf x2 + Honey Jar x1 (draft effects TBD JaySmokey)",
    "seed_randomized": "sack patch choice + guard count 1-2 from seed 45012; gate/paths/bridge fixed"
   },
   "chest": {
    "at": [
     41,
     8
    ],
    "loot_table_seed_roll": [
     {
      "item": "Coins x140",
      "weight": 45
     },
     {
      "item": "Herb x3",
      "weight": 30
     },
     {
      "item": "Honeycomb Shield (draft, Bogey id TBD)",
      "weight": 20
     },
     {
      "item": "Seed Shard x1",
      "weight": 5
     }
    ],
    "note": "roll once per save seed 45012+chest id; hay ring leaves south approach, interact from (41,9)"
   },
   "encounters": {
    "rate": "step-based seed 45012; path 3%, grass 7%, wheat/tall grass 14%, pond/millpond bank 9%; none on bridge/gate/door front/garden/road crossing",
    "table": [
     {
      "mon": "Meadery Bee (Bogey mon-b062-01)",
      "weight": 30,
      "lvl": "6-8"
     },
     {
      "mon": "Herb Hedgehog (Bogey mon-b063-03)",
      "weight": 25,
      "lvl": "6-8"
     },
     {
      "mon": "Dew Slime",
      "weight": 20,
      "lvl": "6-7"
     },
     {
      "mon": "Moss Fox (Bogey mon-b063-08)",
      "weight": 15,
      "lvl": "7-9"
     },
     {
      "mon": "Elder Treant (Bogey mon-b063-13, rare near apple trees)",
      "weight": 10,
      "lvl": "10-12"
     }
    ],
    "battle_bg": "this instance: watermill + wheat field + lanterns"
   },
   "animated_tiles": [
    "waterwheel turns 8-frame loop, splash foam where paddles meet millpond, speed follows stream flow",
    "millpond/stream/pond ripples wind-synced, lily pads bob, dragonflies",
    "whole tree canopies sway as one layer on global windflow, gust wave travels map",
    "every wheat stalk + tall-grass blade bends with per-blade phase, golden wave",
    "mill door 4 frames, chimney smoke drifts with wind, lanterns swing+flicker wind-synced glow",
    "garden + wheat gates creak 4 frames",
    "bees orbit hives, scarecrow cloth flaps in wind",
    "chest lid sparkle pulse"
   ],
   "scale_qa": {
    "hero": "32px = 2 subtiles tall, mill door 2 subtiles, mill 8x4 subtiles footprint (roof/wheel overhead Y-sort), bridge 2 wide, road 2 wide",
    "camera": "12-16 subtiles wide mobile follow, never full-map tiny",
    "y_sort": "feet y; canopy/roof/waterwheel top/scarecrow overhead"
   },
   "collision_prompt_for_buffy": "COLLISION (no noclip): millpond/stream/pond water, fences, trees, mill walls/roof, waterwheel, rocks, stump, veg beds, beehives, hay bales, scarecrow, lanterns, signpost, chest and NPC SOLID. Only wooden bridge (14-15,12) crosses stream; only gates (15,26) garden and (30,14) wheat pass fences; only mill door (6,7) passes mill. Feet-only box smaller than sprite, slide along collision axis-separated, tap-to-move A* around solids, Y-sort by feet. Test left/right/diagonal at bridge ends, gate, door, pond banks, waterwheel: never clip into water/fence/wall/wheel.",
   "qa_bfs_reachable": {
    "north_exit": true,
    "south_exit": true,
    "west_exit": true,
    "east_exit": true,
    "chest_front": true,
    "npc_front": true,
    "mill_door_front": true,
    "garden_gate": true,
    "bridge_mid": true,
    "millpond_bank": true,
    "pond_bank": true,
    "garden_inside": true,
    "wheat_field": true,
    "meadow": true,
    "beehive_front": true,
    "scarecrow_front": true
   },
   "bridge_cells": [
    [
     14,
     12
    ],
    [
     15,
     12
    ]
   ],
   "qa_notes": [
    "BFS from north exit reaches all 4 exits, chest approach, NPC front, mill door front, both gates, bridge, millpond/pond banks, garden, wheat, meadow, beehive front",
    "water solid everywhere except bridge (14-15,12); fences solid except gates (15,26) and (30,14)"
   ]
  },
  "D4-11": {
   "id": "D4-11",
   "name_draft": "Bloodmill Landing — Ruined Mill, Dead Wheat & Corpse Garden (draft name, placeholder)",
   "draft": true,
   "world": "dark",
   "mirror_of": "L4-11 Sunmill Landing (skewed curse mirror: path shifted x20->x18, mill/garden shifted west, chest east, blood replaces water, dirt+corpses replace grass, dead/eye trees)",
   "size_subtiles": [
    48,
    36
   ],
   "subtile_px": 16,
   "seed": 45013,
   "size_note": "48x36 Buffy deployed engine size. North exit x=18-19 aligns D4-10 south exit x=18 exactly.",
   "art": "media-generation-transform-the-first-image-into-0-433b9b55-2ea6-4d41-93ae-c130f00b0502.webp",
   "art_flags": [
    "concept art only: rebuild from LOP tiles, do not ship as walkable background",
    "art matches grid closely: ruined mill+bone wheel NW, blood millpond+bone bridge, dead wheat NE eye-scarecrow+chest in hay/bone ring, cracked road mid with blood seep, fenced corpse garden SW, blood pond SE, eye trees",
    "grid authoritative: road y16-17, N-S path x18-19, blood stream x13-14 bone bridge y12, garden gate east (14,26); blood seep on road in art is decoration, road stays walkable"
   ],
   "legend": {
    ".": "dirt/corpse ground (no grass)",
    "p": "cracked dirt path",
    "=": "bone bridge (blood-stream crossing)",
    "~": "blood millpond/stream/pond SOLID",
    "#": "dead forest wall SOLID",
    "F": "bone fence SOLID",
    "G": "gate passable",
    "H": "ruined mill wall/roof SOLID",
    "D": "mill door trigger",
    "w": "bone waterwheel SOLID (animated, creaks)",
    "T": "dead tree SOLID",
    "E": "eye tree SOLID (pupil follows player)",
    "R": "rock SOLID",
    "S": "stump SOLID",
    "b": "corpse bed SOLID (interact from edge)",
    "B": "broken beehive SOLID (interact from edge)",
    "h": "hay/bone bale SOLID",
    "X": "eye-tree scarecrow SOLID",
    "C": "chest SOLID",
    "N": "NPC shade SOLID",
    "L": "cursed lantern SOLID",
    "i": "signpost SOLID",
    "g": "dead wheat/ash grass walkable, higher encounters"
   },
   "grid": [
    "##################pp############################",
    "##################pp############################",
    "##................pp..........................##",
    "##................pp..........................##",
    "##HHHHHHHHww....R.pp.....gggggggggggggggggggg.##",
    "##HHHHHHHHww......pp...E.gggggggggggggggggggg.##",
    "##HHHHHHHHww......pp.....gggggggggggggggggggg.##",
    "##HHHDHHHHww......pp.....ggggggggXggggggghhhg.##",
    "##...p......~~~~~.pp..E..gggggggggggggggghChg.##",
    "##...p......~~~~~.pp.....gggggggggggggggghphg.##",
    "##...p......~~~~~.pp.....gggggggggggggggggggg.##",
    "##...p......~~~~~.pp.....gggggggggggggggggggg.##",
    "##...pppppppp==ppppp...L.gggggggggggggggggggg.##",
    "##...........~~...pp.....gggggggggggggggggggg.##",
    "##..E........~~.L.pp.....FFFFGFFFFFFFFFFFFFFF.##",
    "##...........~~...pp..........................##",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "##................pp.................E........##",
    "##..S.............pp.i........................##",
    "##..............L.pp..........................##",
    "##.FFFFFFFFFFFF...pp.....gggggggggggg......E..##",
    "##.F..........F...pp.....gggggggggggg.........##",
    "##.F.bb.bb.bb.F...pp.....gggggggggggg.........##",
    "##.F..........F...pp.....gggggggggggg.~~~~~~~.##",
    "##.F.bb.bb.bb.F...pp.....gggggggggggg.~~~~~~~.##",
    "##.FB...N.....Gppppp.....gggggggggggg.~~~~~~~.##",
    "##.F..........F...pp.....gggggggggggg.~~~~~~~.##",
    "##.FBbb.bb.bb.F...pp.....gggggggggggg.~~~~~~~.##",
    "##.F..........F...pp..................~~~~~~~.##",
    "##.F.bb.bb.bb.F...pp...L......................##",
    "##.F..........F...pp......E.........R.........##",
    "##.FFFFFFFFFFFF...pp.............T......T.....##",
    "##................pp.......................R..##",
    "##################pp############################",
    "##################pp############################"
   ],
   "exits": {
    "north": {
     "at": [
      18,
      0
     ],
     "to": "D4-10 dark Bloodfall Riverbend",
     "spawn": [
      18,
      33
     ],
     "align": "x=18-19 matches D4-10 south exit exactly"
    },
    "south": {
     "at": [
      18,
      35
     ],
     "to": "D4-12 (next dark instance)",
     "spawn": [
      18,
      2
     ],
     "align": "x=18-19; D4-12 north must use x=18"
    },
    "west": {
     "at": [
      0,
      16
     ],
     "to": "D3-11",
     "spawn": [
      45,
      16
     ],
     "align": "y=16-17"
    },
    "east": {
     "at": [
      47,
      16
     ],
     "to": "D5-11",
     "spawn": [
      2,
      16
     ],
     "align": "y=16-17"
    }
   },
   "doors": [
    {
     "at": [
      5,
      7
     ],
     "to": "bloodmill-interior (draft, build exterior+interior+door link together; interior not yet built)",
     "spawn_inside": [
      5,
      5
     ],
     "facing": "up",
     "anim": "4-frame door open fwd, reverse on exit, fade; steer to center, never clip"
    }
   ],
   "npc_event": {
    "npc": "Bloodmill Miller Shade (draft name) — agent-dwellable (ALL NPCs selectable); outfit TBD, do not invent id",
    "at": [
     8,
     26
    ],
    "wander_radius": 2,
    "event": "Tending corpse beds + broken hives inside fenced garden via gate (14,26); first talk offers quest, repeat trades ash-loaf/blood-honey (draft, TBD JaySmokey). Shadow bees circle broken hives (4,26)/(4,28)."
   },
   "quest": {
    "id": "ash-grain-for-the-shade-draft",
    "giver": "Bloodmill Miller Shade",
    "steps": [
     "Talk in corpse garden (8,26) via gate (14,26)",
     "Recover 3 ash-grain sacks scattered in dead wheat NE (25-44,4-13) and ash meadow SE (25-36,21-28); each may spawn guard",
     "Return; shade turns bone wheel once, opens cursed mill shop + unsafe rest (draft)"
    ],
    "reward": "Ash Loaf x2 + Blood Honey Jar x1 (draft effects TBD JaySmokey)",
    "seed_randomized": "sack patch choice + guard count 1-2 from seed 45013; gates/paths/bridge fixed"
   },
   "chest": {
    "at": [
     42,
     8
    ],
    "loot_table_seed_roll": [
     {
      "item": "Coins x160",
      "weight": 45
     },
     {
      "item": "Grave Herb x3",
      "weight": 30
     },
     {
      "item": "Blood-Honeycomb Shield (draft, Bogey id TBD)",
      "weight": 20
     },
     {
      "item": "Seed Shard x1",
      "weight": 5
     }
    ],
    "note": "roll once per save seed 45013+chest id; hay/bone ring leaves south approach, interact from (42,9)"
   },
   "encounters": {
    "rate": "step-based seed 45013; path 4%, dirt/corpse ground 8%, dead wheat/ash grass 15%, blood bank 10%; none on bone bridge/gate/door front/garden/road crossing",
    "table": [
     {
      "mon": "Shadow Meadery Bee (Bogey mon-b062-01 corrupted)",
      "weight": 28,
      "lvl": "7-9"
     },
     {
      "mon": "Grave Weaver Moth (Bogey mon-b064-02 Weaver Moth, dark variant draft)",
      "weight": 24,
      "lvl": "7-9"
     },
     {
      "mon": "Corpse Lamb (Bogey mon-b064-04 Thistlemoor Lamb, dark variant draft)",
      "weight": 20,
      "lvl": "7-8"
     },
     {
      "mon": "Blood Slime",
      "weight": 16,
      "lvl": "7-9"
     },
     {
      "mon": "Eye-Tree Wraith (rare near eye trees/scarecrow)",
      "weight": 12,
      "lvl": "10-12"
     }
    ],
    "battle_bg": "this instance: ruined bloodmill + dead wheat + cursed lanterns"
   },
   "animated_tiles": [
    "bone waterwheel creaks 8-frame loop, blood foam where paddles meet blood millpond",
    "blood millpond/stream/pond ripples wind-synced, eye-lily pads bob",
    "eye trees + scarecrow: pupils follow player position, blink occasionally; dead canopies sway as one layer on global windflow",
    "every dead wheat stalk + ash-grass blade bends with per-blade phase, grey wave; dust/bone chimes drift",
    "mill door 4 frames, cursed lanterns swing+flicker wind-synced glow, chimney ash drifts with wind",
    "garden + wheat gates creak 4 frames",
    "shadow bees orbit broken hives, scarecrow cloth flaps",
    "chest lid sparkle pulse"
   ],
   "scale_qa": {
    "hero": "32px = 2 subtiles tall, mill door 2 subtiles, mill 8x4 subtiles footprint (roof/wheel overhead Y-sort), bone bridge 2 wide, road 2 wide",
    "camera": "12-16 subtiles wide mobile follow, never full-map tiny",
    "y_sort": "feet y; dead canopy/roof/wheel top/scarecrow overhead"
   },
   "collision_prompt_for_buffy": "COLLISION (no noclip): blood millpond/stream/pond, bone fences, dead/eye trees, ruined mill walls/roof, bone waterwheel, rocks, stump, corpse beds, broken beehives, hay/bone bales, eye-scarecrow, lanterns, signpost, chest and NPC SOLID. Only bone bridge (13-14,12) crosses blood stream; only gates (14,26) garden and (29,14) dead wheat pass fences; only mill door (5,7) passes mill. Feet-only box smaller than sprite, slide along collision axis-separated, tap-to-move A* around solids, Y-sort by feet. Eye-tree/scarecrow pupils follow player. Test left/right/diagonal at bridge ends, gates, door, blood banks, wheel: never clip into blood/fence/wall/wheel.",
   "qa_bfs_reachable": {
    "north_exit": true,
    "south_exit": true,
    "west_exit": true,
    "east_exit": true,
    "chest_front": true,
    "npc_front": true,
    "mill_door_front": true,
    "garden_gate": true,
    "bone_bridge_mid": true,
    "bloodpond_bank": true,
    "blood_pond_bank": true,
    "garden_inside": true,
    "dead_wheat": true,
    "ash_meadow": true,
    "broken_hive_front": true,
    "scarecrow_front": true
   },
   "bridge_cells": [
    [
     13,
     12
    ],
    [
     14,
     12
    ]
   ],
   "qa_notes": [
    "BFS from north exit reaches all 4 exits, chest approach, NPC front, mill door front, both gates, bone bridge, blood banks, garden, dead wheat, ash meadow, broken hive front",
    "blood solid everywhere except bone bridge (13-14,12); fences solid except gates (14,26) and (29,14)"
   ]
  },
  "L4-12": {
   "id": "L4-12",
   "name_draft": "Thistlemoor Shepherd Commons — Hut, Sheep Pasture, Shearing Barn & Thistle Moor (draft name, placeholder)",
   "draft": true,
   "world": "light",
   "mirror_of": "D4-12 (future dark mirror, skewed: corpse pasture, dead thistles, blood pond/stream, eye-tree fence posts)",
   "size_subtiles": [
    48,
    36
   ],
   "subtile_px": 16,
   "seed": 45014,
   "size_note": "48x36 Buffy deployed engine size. North exit x=20-21 aligns L4-11 Sunmill south exit x=20 exactly.",
   "art": "media-generation-top-down-3-4-golden-sun-gba-jr-0-b366dea0-2850-491b-b4af-874df569de17.webp",
   "art_flags": [
    "concept art only (isometric-leaning): rebuild from LOP tiles, do not ship as walkable background",
    "art matches grid closely: hut NW, fenced sheep pasture NE with trough/hay, cobble road mid, shearing barn SW in fenced yard, thistle moor + pond + stream bridge + chest SE",
    "grid authoritative: road straightened y16-17, pasture gate (35,13), yard gate (15,26), bridge (36-37,22)"
   ],
   "legend": {
    ".": "grass",
    "p": "dirt/cobble path",
    "=": "wooden bridge (stream crossing)",
    "~": "pond/stream SOLID",
    "#": "forest wall SOLID",
    "F": "fence SOLID",
    "G": "gate passable",
    "H": "hut/barn wall/roof SOLID",
    "D": "door trigger",
    "T": "tree SOLID",
    "R": "rock SOLID",
    "b": "trough/veg bed SOLID (interact from edge)",
    "h": "hay bale SOLID",
    "a": "sheep SOLID (wanders inside pasture)",
    "d": "sheepdog SOLID",
    "o": "wool sack SOLID",
    "C": "chest SOLID",
    "N": "NPC SOLID",
    "L": "lantern SOLID",
    "i": "signpost SOLID",
    "g": "pasture/thistle tall grass walkable, higher encounters"
   },
   "grid": [
    "####################pp##########################",
    "####################pp##########################",
    "##..................pp........................##",
    "##..................pp........................##",
    "##..HHHHHHH.........pp....FFFFFFFFFFFFFFFFFFF.##",
    "##..HHHHHHH......L..pp....FgggggggggggggggggF.##",
    "##..HHHHHHH.T.......pp..T.FgggggggbbbgggggggF.##",
    "##..HHHDHHH.........pp....FgggagggggggggagggF.##",
    "##.....p............pp....FggggggggggghgggggF.##",
    "##.....p............pp....FggghggggNgdggggggF.##",
    "##.....p......bb....pp....FgggggagggggggggagF.##",
    "##.....p......bb....pp....FgagggggggggggggggF.##",
    "##...T.p............pp....FgggggggggggggggggF.##",
    "##.....p....R....L..pp....FFFFFFFFFGFFFFFFFFF.##",
    "##.....p............pp.............p..........##",
    "##.....p............pp.............p..........##",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "##..................pp........................##",
    "##..................pp..i.....................##",
    "##.FFFFFFFFFFFFF..L.pp...ggggggggggg~~ggggggg.##",
    "##.F.T.........F....pp...ggggggggggg~~gggRgRg.##",
    "##.F...........F....pp...ggggggggggg==gggRCRg.##",
    "##.FHHHHHHHH...F....pp...ggggggggggg~~gggRpRg.##",
    "##.FHHHHHHHHh..F....pp..Lggggggggggg~~ggggggg.##",
    "##.FHHHHHHHH...F....pp...ggggggggggg~~ggggggg.##",
    "##.FHHHHHHHH...Gpppppp...gg~~~~~~~ggggggggggg.##",
    "##.FHHHDHHHH...F....pp...gg~~~~~~~ggggggggggg.##",
    "##.F...........F....pp...gg~~~~~~~gLggggggggg.##",
    "##.F.oo...o....F....pp...gg~~~~~~~ggggggggggg.##",
    "##.F.........b.F....pp...gg~~~~~~~ggggggggggg.##",
    "##.F...........F....pp..LgggggggggggggggTgggg.##",
    "##.FFFFFFFFFFFFF..R.pp...gggRgggggggggggggggg.##",
    "##..................pp...ggggggggggggggggggRg.##",
    "####################pp##########################",
    "####################pp##########################"
   ],
   "exits": {
    "north": {
     "at": [
      20,
      0
     ],
     "to": "L4-11 light Sunmill Landing",
     "spawn": [
      20,
      33
     ],
     "align": "x=20-21 matches L4-11 south exit exactly"
    },
    "south": {
     "at": [
      20,
      35
     ],
     "to": "L4-13 (next light instance)",
     "spawn": [
      20,
      2
     ],
     "align": "x=20-21; L4-13 north must use x=20"
    },
    "west": {
     "at": [
      0,
      16
     ],
     "to": "L3-12",
     "spawn": [
      45,
      16
     ],
     "align": "y=16-17"
    },
    "east": {
     "at": [
      47,
      16
     ],
     "to": "L5-12",
     "spawn": [
      2,
      16
     ],
     "align": "y=16-17"
    }
   },
   "doors": [
    {
     "at": [
      7,
      7
     ],
     "to": "shepherd-hut-interior (draft, exterior+interior+door link together; interior not yet built)",
     "spawn_inside": [
      7,
      5
     ],
     "facing": "up",
     "anim": "4-frame door open fwd, reverse on exit, fade; steer to center, never clip"
    },
    {
     "at": [
      7,
      27
     ],
     "to": "shearing-barn-interior (draft, interior not yet built)",
     "spawn_inside": [
      7,
      5
     ],
     "facing": "up",
     "anim": "4-frame barn door, reverse on exit, fade; steer to center, never clip"
    }
   ],
   "npc_event": {
    "npc": "Thistlemoor Shepherd Guide (draft; Bogey outfit-b064-04 Thistlemoor Shepherd Commons Shepherd Guide, verify id) — agent-dwellable (ALL NPCs selectable)",
    "at": [
     35,
     9
    ],
    "wander_radius": 3,
    "event": "In pasture via gate (35,13) with sheepdog (37,9) that herds sheep in a slow loop; first talk offers quest, repeat sells wool/cheese/milk (draft prices TBD JaySmokey). Sheep wander inside fence only, never through gate/road."
   },
   "quest": {
    "id": "lost-lambs-of-thistlemoor-draft",
    "giver": "Thistlemoor Shepherd Guide",
    "steps": [
     "Talk in pasture (35,9) via gate (35,13)",
     "Find 3 lost lambs seed-scattered in SE thistle moor (25-44,20-33) and SW yard edge; each lamb follows hero at 1-tile lag, sheepdog helps herd on return",
     "Return lambs through pasture gate; shepherd opens barn shop + wool trade"
    ],
    "reward": "Shepherd Crook Staff (Bogey item-b064-04, verify) or Wool Cloak x1 (draft effects TBD JaySmokey)",
    "seed_randomized": "lamb patch choice + fox guard count 0-2 from seed 45014; gates/paths/bridge fixed"
   },
   "chest": {
    "at": [
     42,
     22
    ],
    "loot_table_seed_roll": [
     {
      "item": "Coins x160",
      "weight": 45
     },
     {
      "item": "Herb x3",
      "weight": 30
     },
     {
      "item": "Moorwalker Boots (Bogey item-b064-09, verify)",
      "weight": 20
     },
     {
      "item": "Seed Shard x1",
      "weight": 5
     }
    ],
    "note": "roll once per save seed 45014+chest id; rock ring leaves south approach, interact from (42,23); reachable only via bridge (36-37,22)"
   },
   "encounters": {
    "rate": "step-based seed 45014; path 3%, grass 7%, pasture/thistle tall grass 14%, pond/stream bank 9%; none on bridge/gate/door front/road crossing/yard",
    "table": [
     {
      "mon": "Thistlemoor Lamb (Bogey mon-b064-04)",
      "weight": 30,
      "lvl": "7-9"
     },
     {
      "mon": "Saffronthread Weaver Moth (Bogey mon-b064-02)",
      "weight": 25,
      "lvl": "7-9"
     },
     {
      "mon": "Moor Sheepdog (Bogey mon-b064-09, wild pack variant)",
      "weight": 20,
      "lvl": "8-10"
     },
     {
      "mon": "Moss Fox (Bogey mon-b063-08)",
      "weight": 15,
      "lvl": "8-10"
     },
     {
      "mon": "Woolly Ram Titan (Bogey mon-b064-14, rare near chest rocks/moor)",
      "weight": 10,
      "lvl": "11-13"
     }
    ],
    "battle_bg": "this instance: sheep pasture + thistle moor + lanterns"
   },
   "animated_tiles": [
    "whole tree canopies sway as one layer on global windflow, gust wave travels map",
    "every thistle + tall-grass blade bends with per-blade phase, purple wave across moor/pasture",
    "pond/stream ripples wind-synced, reeds sway, dragonflies over pond",
    "hut + barn doors 4 frames, hut chimney smoke drifts with wind, lanterns swing+flicker wind-synced glow",
    "pasture + yard gates creak 4 frames",
    "sheep graze/bob + sheepdog herding loop, wool sacks static, chest lid sparkle pulse"
   ],
   "scale_qa": {
    "hero": "32px = 2 subtiles tall, hut/barn doors 2 subtiles, hut 7x4 + barn 8x5 subtiles footprint (roof overhead Y-sort), bridge 2 wide, road 2 wide, sheep ~1 subtile",
    "camera": "12-16 subtiles wide mobile follow, never full-map tiny",
    "y_sort": "feet y; canopy/roof overhead, sheep/NPC/dog by feet"
   },
   "collision_prompt_for_buffy": "COLLISION (no noclip): pond/stream water, fences, trees, hut/barn walls/roof, rocks, troughs/veg beds, hay bales, sheep, sheepdog, wool sacks, lanterns, signpost, chest and NPC SOLID. Only wooden bridge (36-37,22) crosses stream; only gates (35,13) pasture and (15,26) yard pass fences; only doors (7,7) hut and (7,27) barn pass buildings. Feet-only box smaller than sprite, slide along collision axis-separated, tap-to-move A* around solids, Y-sort by feet. Sheep/dog/NPC wander respects same collision + fence bounds. Test left/right/diagonal at bridge ends, both gates, both doors, pond/stream banks, sheep: never clip into water/fence/wall/animal.",
   "qa_bfs_reachable": {
    "north_exit": true,
    "south_exit": true,
    "west_exit": true,
    "east_exit": true,
    "chest_front": true,
    "npc_front": true,
    "dog_front": true,
    "hut_door_front": true,
    "barn_door_front": true,
    "pasture_gate": true,
    "yard_gate": true,
    "bridge_mid": true,
    "pond_bank": true,
    "stream_bank_w": true,
    "pasture_inside": true,
    "yard_inside": true,
    "moor": true,
    "trough_front": true,
    "sheep_front": true
   },
   "bridge_cells": [
    [
     36,
     22
    ],
    [
     37,
     22
    ]
   ],
   "qa_notes": [
    "BFS from north exit reaches all 4 exits, chest approach, NPC/dog fronts, both door fronts, both gates, bridge, pond/stream banks, pasture, yard, moor, trough/sheep fronts",
    "water solid everywhere except bridge (36-37,22); fences solid except gates (35,13) and (15,26)"
   ]
  },
  "D4-12": {
   "id": "D4-12",
   "name_draft": "Gravewool Commons — Ruined Hut, Corpse Pasture, Shearing Barn & Dead Thistle Moor (draft name, placeholder)",
   "draft": true,
   "world": "dark",
   "mirror_of": "L4-12 Thistlemoor Shepherd Commons (skewed curse mirror: path x20->x18, hut/barn doors shifted west, pasture gate x35->x33, yard gate y26->y25, blood replaces water, dirt+corpses replace grass, dead/eye trees)",
   "size_subtiles": [
    48,
    36
   ],
   "subtile_px": 16,
   "seed": 45015,
   "size_note": "48x36 Buffy deployed engine size. North exit x=18-19 aligns D4-11 Bloodmill south exit x=18 exactly.",
   "art": "media-generation-transform-the-first-image-into-0-f4ba4c39-182d-4a41-8ed5-9d8dff6beada.webp",
   "art_flags": [
    "concept art only (isometric-leaning): rebuild from LOP tiles, do not ship as walkable background",
    "art matches grid closely: ruined hut NW, bone-fenced corpse pasture NE with skeletal sheep + shepherd shade + ghost dog, cracked road mid, ruined shearing barn SW in bone yard, dead thistle moor SE with blood pond/stream, bone bridge, chest among rocks, eye trees",
    "grid authoritative: road y16-17, N-S path x18-19, pasture gate (33,13), yard gate (14,25), bone bridge (37-38,22)"
   ],
   "legend": {
    ".": "dirt/corpse ground (no grass)",
    "p": "cracked dirt/cobble path",
    "=": "bone bridge (blood-stream crossing)",
    "~": "blood pond/stream SOLID",
    "#": "dead forest wall SOLID",
    "F": "bone fence SOLID",
    "G": "gate passable",
    "H": "ruined hut/barn wall/roof SOLID",
    "D": "door trigger",
    "T": "dead tree SOLID",
    "E": "eye tree SOLID (pupil follows player)",
    "R": "rock SOLID",
    "b": "blood trough/corpse bed SOLID (interact from edge)",
    "h": "ash hay bale SOLID",
    "a": "skeletal sheep SOLID (wanders inside pasture)",
    "d": "ghost sheepdog SOLID",
    "o": "ash wool sack SOLID",
    "C": "chest SOLID",
    "N": "NPC shade SOLID",
    "L": "cursed lantern SOLID",
    "i": "signpost SOLID",
    "g": "dead thistle/corpse pasture walkable, higher encounters"
   },
   "grid": [
    "##################pp############################",
    "##################pp############################",
    "##................pp..........................##",
    "##................pp..........................##",
    "##.HHHHHHH........pp....FFFFFFFFFFFFFFFFFFFFF.##",
    "##.HHHHHHH.....L..pp..E.FgggggggggggggggggggF.##",
    "##.HHHHHHH.T......pp....FgggbbbgggggggggggggF.##",
    "##.HHHDHHH........pp....FgggggggggggggggagggF.##",
    "##....p...........pp....FggagggggggggghgggggF.##",
    "##....p...........pp....FggghggggNgdggggggggF.##",
    "##....p....bb.....pp....FgggggggggggggggggagF.##",
    "##....p....bb.....pp....FgggggagggggagggggggF.##",
    "##..E.p...........pp....FgggggggggggggggggggF.##",
    "##....p.......L...pp....FFFFFFFFFGFFFFFFFFFFF.##",
    "##....p...........pp...L.........p............##",
    "##....p...........pp.............p............##",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "pppppppppppppppppppppppppppppppppppppppppppppppp",
    "##................pp..........................##",
    "##................pp.i........................##",
    "##FFFFFFFFFFFFF.L.pp...gggggggggggEgg~~gggggg.##",
    "##F...........F...pp...gggggggggggggg~~gggRRR.##",
    "##F...........F...pp...gggggggggggggg==gggRCR.##",
    "##FHHHHHHHH...F...pp...gggggggggggggg~~gggRpR.##",
    "##FHHHHHHHHh..F...pp..Lgggggggggggggg~~gggggg.##",
    "##FHHHHHHHH...Gppppp...gggggggggggggg~~gggggg.##",
    "##FHHHHHHHH...F...pp...gggg~~~~~~~ggg~~gggggg.##",
    "##FHHHDHHHH...F...pp...gggg~~~~~~~ggg~~gggggg.##",
    "##F...........F...pp...gggg~~~~~~~ggg~~gggggg.##",
    "##F.oo..o.....F...pp...gggg~~~~~~~ggg~~gggggg.##",
    "##F.........b.F...pp...gggg~~~~~~~ggg~~gggggg.##",
    "##F...........F.R.pp...gggggggggggggg~~gggggg.##",
    "##FFFFFFFFFFFFF...pp...ggEggggggggggg~~gTgggg.##",
    "##................pp...gggggggggggggg~~ggggRg.##",
    "##################pp############################",
    "##################pp############################"
   ],
   "exits": {
    "north": {
     "at": [
      18,
      0
     ],
     "to": "D4-11 dark Bloodmill Landing",
     "spawn": [
      18,
      33
     ],
     "align": "x=18-19 matches D4-11 south exit exactly"
    },
    "south": {
     "at": [
      18,
      35
     ],
     "to": "D4-13 (next dark instance)",
     "spawn": [
      18,
      2
     ],
     "align": "x=18-19; D4-13 north must use x=18"
    },
    "west": {
     "at": [
      0,
      16
     ],
     "to": "D3-12",
     "spawn": [
      45,
      16
     ],
     "align": "y=16-17"
    },
    "east": {
     "at": [
      47,
      16
     ],
     "to": "D5-12",
     "spawn": [
      2,
      16
     ],
     "align": "y=16-17"
    }
   },
   "doors": [
    {
     "at": [
      6,
      7
     ],
     "to": "ruined-shepherd-hut-interior (draft, exterior+interior+door link together; interior not yet built)",
     "spawn_inside": [
      6,
      5
     ],
     "facing": "up",
     "anim": "4-frame door open fwd, reverse on exit, fade; steer to center, never clip"
    },
    {
     "at": [
      6,
      27
     ],
     "to": "ruined-shearing-barn-interior (draft, interior not yet built)",
     "spawn_inside": [
      6,
      5
     ],
     "facing": "up",
     "anim": "4-frame barn door, reverse on exit, fade; steer to center, never clip"
    }
   ],
   "npc_event": {
    "npc": "Gravewool Shepherd Shade (draft name; Bogey outfit-b064-04 shepherd guide corrupted variant, verify id) — agent-dwellable (ALL NPCs selectable)",
    "at": [
     33,
     9
    ],
    "wander_radius": 3,
    "event": "In corpse pasture via bone gate (33,13) with ghost sheepdog (35,9) herding skeletal sheep in a slow loop; first talk offers quest, repeat trades gravewool/ash cheese (draft, TBD JaySmokey). Skeletal sheep wander inside fence only, never through gate/road."
   },
   "quest": {
    "id": "lost-skeleton-lambs-draft",
    "giver": "Gravewool Shepherd Shade",
    "steps": [
     "Talk in corpse pasture (33,9) via gate (33,13)",
     "Find 3 lost skeleton lambs seed-scattered in SE dead thistle moor (23-44,20-33) and SW yard edge; each follows hero at 1-tile lag, ghost dog helps herd on return",
     "Return lambs through pasture gate; shade opens barn gravewool trade + unsafe rest (draft)"
    ],
    "reward": "Gravewool Cloak x1 or Bone Crook Staff (draft effects TBD JaySmokey)",
    "seed_randomized": "lamb patch choice + fox-wraith guard count 0-2 from seed 45015; gates/paths/bridge fixed"
   },
   "chest": {
    "at": [
     43,
     22
    ],
    "loot_table_seed_roll": [
     {
      "item": "Coins x160",
      "weight": 45
     },
     {
      "item": "Grave Herb x3",
      "weight": 30
     },
     {
      "item": "Moorwalker Boots, cursed variant (Bogey item-b064-09, verify)",
      "weight": 20
     },
     {
      "item": "Seed Shard x1",
      "weight": 5
     }
    ],
    "note": "roll once per save seed 45015+chest id; rock ring leaves south approach, interact from (43,23); reachable only via bone bridge (37-38,22)"
   },
   "encounters": {
    "rate": "step-based seed 45015; path 4%, dirt/corpse ground 8%, corpse pasture/dead thistle 15%, blood bank 10%; none on bone bridge/gate/door front/road crossing/yard",
    "table": [
     {
      "mon": "Corpse Lamb (Bogey mon-b064-04 Thistlemoor Lamb, dark variant draft)",
      "weight": 30,
      "lvl": "8-10"
     },
     {
      "mon": "Grave Weaver Moth (Bogey mon-b064-02, dark variant draft)",
      "weight": 25,
      "lvl": "8-10"
     },
     {
      "mon": "Ghost Sheepdog Pack (Bogey mon-b064-09, dark variant draft)",
      "weight": 20,
      "lvl": "9-11"
     },
     {
      "mon": "Moss Fox Wraith (Bogey mon-b063-08, dark variant draft)",
      "weight": 15,
      "lvl": "9-11"
     },
     {
      "mon": "Skeletal Ram Titan (Bogey mon-b064-14, rare near chest rocks/moor)",
      "weight": 10,
      "lvl": "12-14"
     }
    ],
    "battle_bg": "this instance: corpse pasture + dead thistle moor + cursed lanterns"
   },
   "animated_tiles": [
    "blood pond/stream ripples wind-synced, bone bridge creaks underfoot",
    "eye trees: pupils follow player position, blink occasionally; dead canopies sway as one layer on global windflow",
    "every dead thistle stalk + corpse-pasture blade bends with per-blade phase, grey wave; ash motes drift",
    "hut/barn doors 4 frames, cursed lanterns swing+flicker wind-synced glow, hut chimney ash drifts",
    "pasture + yard bone gates creak 4 frames",
    "skeletal sheep graze/wander, ghost dog herds, shade cloak ripples upper body only",
    "chest lid sparkle pulse"
   ],
   "scale_qa": {
    "hero": "32px = 2 subtiles tall, hut/barn doors 2 subtiles, hut 7x4 / barn 8x5 subtiles footprint (roof overhead Y-sort), bone bridge 2 wide, road 2 wide",
    "camera": "12-16 subtiles wide mobile follow, never full-map tiny",
    "y_sort": "feet y; dead canopy/roof overhead"
   },
   "collision_prompt_for_buffy": "COLLISION (no noclip): blood pond/stream, bone fences, dead/eye trees, ruined hut/barn walls/roof, rocks, blood troughs/corpse beds, ash hay bales, skeletal sheep, ghost sheepdog, ash wool sacks, cursed lanterns, signpost, chest and NPC shade SOLID. Only bone bridge (37-38,22) crosses blood stream; only gates (33,13) pasture and (14,25) yard pass fences; only doors (6,7) hut and (6,27) barn pass buildings. Feet-only box smaller than sprite, slide along collision axis-separated, tap-to-move A* around solids, Y-sort by feet. Eye-tree pupils follow player. Test left/right/diagonal at bridge ends, gates, doors, blood banks: never clip into blood/fence/wall.",
   "qa_bfs_reachable": {
    "north_exit": true,
    "south_exit": true,
    "west_exit": true,
    "east_exit": true,
    "chest_front": true,
    "npc_front": true,
    "hut_door_front": true,
    "barn_door_front": true,
    "pasture_gate": true,
    "yard_gate": true,
    "bone_bridge_mid": true,
    "blood_pond_bank": true,
    "blood_stream_bank": true,
    "pasture_inside": true,
    "yard_inside": true,
    "moor": true,
    "trough_front": true
   },
   "bridge_cells": [
    [
     37,
     22
    ],
    [
     38,
     22
    ]
   ],
   "qa_notes": [
    "BFS from north exit reaches all 4 exits, chest approach, NPC front, both door fronts, both gates, bone bridge, blood banks, pasture, yard, moor, trough front",
    "blood solid everywhere except bone bridge (37-38,22); fences solid except gates (33,13) and (14,25)"
   ]
  }
 }
};
