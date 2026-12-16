// Navi WORLD-100-LIGHT-100-DARK.json (draft, 2026-12-16).
export const WORLD100 = {
 "version": 1,
 "draft": true,
 "erase": [
  "first two village map pieces / Fallowmere town tiles"
 ],
 "starting_tile": "L4-7",
 "portal": {
  "from": "L4-5",
  "to": "D4-5",
  "trigger": "defeat mage, gem drops, mage falls, portal opens"
 },
 "light_tiles": [
  {
   "id": "L0-0",
   "x": 0,
   "y": 0,
   "biome": "snow",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 45 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "L0-1"
    },
    {
     "dir": "east",
     "to": "L1-0"
    }
   ]
  },
  {
   "id": "L1-0",
   "x": 1,
   "y": 0,
   "biome": "snow",
   "poi": null,
   "connections": [
    {
     "dir": "south",
     "to": "L1-1"
    },
    {
     "dir": "west",
     "to": "L0-0"
    },
    {
     "dir": "east",
     "to": "L2-0"
    }
   ]
  },
  {
   "id": "L2-0",
   "x": 2,
   "y": 0,
   "biome": "snow",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 27 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "L2-1"
    },
    {
     "dir": "west",
     "to": "L1-0"
    },
    {
     "dir": "east",
     "to": "L3-0"
    }
   ]
  },
  {
   "id": "L3-0",
   "x": 3,
   "y": 0,
   "biome": "snow",
   "poi": null,
   "connections": [
    {
     "dir": "south",
     "to": "L3-1"
    },
    {
     "dir": "west",
     "to": "L2-0"
    },
    {
     "dir": "east",
     "to": "L4-0"
    }
   ]
  },
  {
   "id": "L4-0",
   "x": 4,
   "y": 0,
   "biome": "snow",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 46 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "L4-1"
    },
    {
     "dir": "west",
     "to": "L3-0"
    },
    {
     "dir": "east",
     "to": "L5-0"
    }
   ]
  },
  {
   "id": "L5-0",
   "x": 5,
   "y": 0,
   "biome": "snow",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 18 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "L5-1"
    },
    {
     "dir": "west",
     "to": "L4-0"
    },
    {
     "dir": "east",
     "to": "L6-0"
    }
   ]
  },
  {
   "id": "L6-0",
   "x": 6,
   "y": 0,
   "biome": "mountain",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 07 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "L6-1"
    },
    {
     "dir": "west",
     "to": "L5-0"
    },
    {
     "dir": "east",
     "to": "L7-0"
    }
   ]
  },
  {
   "id": "L7-0",
   "x": 7,
   "y": 0,
   "biome": "mountain",
   "poi": {
    "type": "village",
    "name": "Village 13 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "L7-1"
    },
    {
     "dir": "west",
     "to": "L6-0"
    },
    {
     "dir": "east",
     "to": "L8-0"
    }
   ]
  },
  {
   "id": "L8-0",
   "x": 8,
   "y": 0,
   "biome": "mountain",
   "poi": {
    "type": "evil_boss_castle",
    "name": "Evil Boss Castle 06 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "L8-1"
    },
    {
     "dir": "west",
     "to": "L7-0"
    },
    {
     "dir": "east",
     "to": "L9-0"
    }
   ]
  },
  {
   "id": "L9-0",
   "x": 9,
   "y": 0,
   "biome": "mountain",
   "poi": {
    "type": "village",
    "name": "Village 04 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "L9-1"
    },
    {
     "dir": "west",
     "to": "L8-0"
    }
   ]
  },
  {
   "id": "L0-1",
   "x": 0,
   "y": 1,
   "biome": "snow",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 48 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L0-0"
    },
    {
     "dir": "south",
     "to": "L0-2"
    },
    {
     "dir": "east",
     "to": "L1-1"
    }
   ]
  },
  {
   "id": "L1-1",
   "x": 1,
   "y": 1,
   "biome": "snow",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 33 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L1-0"
    },
    {
     "dir": "south",
     "to": "L1-2"
    },
    {
     "dir": "west",
     "to": "L0-1"
    },
    {
     "dir": "east",
     "to": "L2-1"
    }
   ]
  },
  {
   "id": "L2-1",
   "x": 2,
   "y": 1,
   "biome": "snow",
   "poi": {
    "type": "village",
    "name": "Village 06 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L2-0"
    },
    {
     "dir": "south",
     "to": "L2-2"
    },
    {
     "dir": "west",
     "to": "L1-1"
    },
    {
     "dir": "east",
     "to": "L3-1"
    }
   ]
  },
  {
   "id": "L3-1",
   "x": 3,
   "y": 1,
   "biome": "snow",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 09 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L3-0"
    },
    {
     "dir": "south",
     "to": "L3-2"
    },
    {
     "dir": "west",
     "to": "L2-1"
    },
    {
     "dir": "east",
     "to": "L4-1"
    }
   ]
  },
  {
   "id": "L4-1",
   "x": 4,
   "y": 1,
   "biome": "snow",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 08 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L4-0"
    },
    {
     "dir": "south",
     "to": "L4-2"
    },
    {
     "dir": "west",
     "to": "L3-1"
    },
    {
     "dir": "east",
     "to": "L5-1"
    }
   ]
  },
  {
   "id": "L5-1",
   "x": 5,
   "y": 1,
   "biome": "snow",
   "poi": {
    "type": "evil_boss_castle",
    "name": "Evil Boss Castle 03 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L5-0"
    },
    {
     "dir": "south",
     "to": "L5-2"
    },
    {
     "dir": "west",
     "to": "L4-1"
    },
    {
     "dir": "east",
     "to": "L6-1"
    }
   ]
  },
  {
   "id": "L6-1",
   "x": 6,
   "y": 1,
   "biome": "mountain",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L6-0"
    },
    {
     "dir": "south",
     "to": "L6-2"
    },
    {
     "dir": "west",
     "to": "L5-1"
    },
    {
     "dir": "east",
     "to": "L7-1"
    }
   ]
  },
  {
   "id": "L7-1",
   "x": 7,
   "y": 1,
   "biome": "mountain",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 26 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L7-0"
    },
    {
     "dir": "south",
     "to": "L7-2"
    },
    {
     "dir": "west",
     "to": "L6-1"
    },
    {
     "dir": "east",
     "to": "L8-1"
    }
   ]
  },
  {
   "id": "L8-1",
   "x": 8,
   "y": 1,
   "biome": "mountain",
   "poi": {
    "type": "village",
    "name": "Village 02 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L8-0"
    },
    {
     "dir": "south",
     "to": "L8-2"
    },
    {
     "dir": "west",
     "to": "L7-1"
    },
    {
     "dir": "east",
     "to": "L9-1"
    }
   ]
  },
  {
   "id": "L9-1",
   "x": 9,
   "y": 1,
   "biome": "mountain",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 30 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L9-0"
    },
    {
     "dir": "south",
     "to": "L9-2"
    },
    {
     "dir": "west",
     "to": "L8-1"
    }
   ]
  },
  {
   "id": "L0-2",
   "x": 0,
   "y": 2,
   "biome": "forest",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 29 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L0-1"
    },
    {
     "dir": "south",
     "to": "L0-3"
    },
    {
     "dir": "east",
     "to": "L1-2"
    }
   ]
  },
  {
   "id": "L1-2",
   "x": 1,
   "y": 2,
   "biome": "forest",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 23 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L1-1"
    },
    {
     "dir": "south",
     "to": "L1-3"
    },
    {
     "dir": "west",
     "to": "L0-2"
    },
    {
     "dir": "east",
     "to": "L2-2"
    }
   ]
  },
  {
   "id": "L2-2",
   "x": 2,
   "y": 2,
   "biome": "forest",
   "poi": {
    "type": "evil_boss_castle",
    "name": "Evil Boss Castle 04 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L2-1"
    },
    {
     "dir": "south",
     "to": "L2-3"
    },
    {
     "dir": "west",
     "to": "L1-2"
    },
    {
     "dir": "east",
     "to": "L3-2"
    }
   ]
  },
  {
   "id": "L3-2",
   "x": 3,
   "y": 2,
   "biome": "plains",
   "poi": {
    "type": "village",
    "name": "Village 05 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L3-1"
    },
    {
     "dir": "south",
     "to": "L3-3"
    },
    {
     "dir": "west",
     "to": "L2-2"
    },
    {
     "dir": "east",
     "to": "L4-2"
    }
   ]
  },
  {
   "id": "L4-2",
   "x": 4,
   "y": 2,
   "biome": "plains",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 01 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L4-1"
    },
    {
     "dir": "south",
     "to": "L4-3"
    },
    {
     "dir": "west",
     "to": "L3-2"
    },
    {
     "dir": "east",
     "to": "L5-2"
    }
   ]
  },
  {
   "id": "L5-2",
   "x": 5,
   "y": 2,
   "biome": "plains",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 47 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L5-1"
    },
    {
     "dir": "south",
     "to": "L5-3"
    },
    {
     "dir": "west",
     "to": "L4-2"
    },
    {
     "dir": "east",
     "to": "L6-2"
    }
   ]
  },
  {
   "id": "L6-2",
   "x": 6,
   "y": 2,
   "biome": "crystal",
   "poi": {
    "type": "village",
    "name": "Village 16 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L6-1"
    },
    {
     "dir": "south",
     "to": "L6-3"
    },
    {
     "dir": "west",
     "to": "L5-2"
    },
    {
     "dir": "east",
     "to": "L7-2"
    }
   ]
  },
  {
   "id": "L7-2",
   "x": 7,
   "y": 2,
   "biome": "crystal",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 13 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L7-1"
    },
    {
     "dir": "south",
     "to": "L7-3"
    },
    {
     "dir": "west",
     "to": "L6-2"
    },
    {
     "dir": "east",
     "to": "L8-2"
    }
   ]
  },
  {
   "id": "L8-2",
   "x": 8,
   "y": 2,
   "biome": "volcano",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 34 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L8-1"
    },
    {
     "dir": "south",
     "to": "L8-3"
    },
    {
     "dir": "west",
     "to": "L7-2"
    },
    {
     "dir": "east",
     "to": "L9-2"
    }
   ]
  },
  {
   "id": "L9-2",
   "x": 9,
   "y": 2,
   "biome": "volcano",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 11 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L9-1"
    },
    {
     "dir": "south",
     "to": "L9-3"
    },
    {
     "dir": "west",
     "to": "L8-2"
    }
   ]
  },
  {
   "id": "L0-3",
   "x": 0,
   "y": 3,
   "biome": "forest",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 38 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L0-2"
    },
    {
     "dir": "south",
     "to": "L0-4"
    },
    {
     "dir": "east",
     "to": "L1-3"
    }
   ]
  },
  {
   "id": "L1-3",
   "x": 1,
   "y": 3,
   "biome": "forest",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L1-2"
    },
    {
     "dir": "south",
     "to": "L1-4"
    },
    {
     "dir": "west",
     "to": "L0-3"
    },
    {
     "dir": "east",
     "to": "L2-3"
    }
   ]
  },
  {
   "id": "L2-3",
   "x": 2,
   "y": 3,
   "biome": "forest",
   "poi": {
    "type": "village",
    "name": "Village 07 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L2-2"
    },
    {
     "dir": "south",
     "to": "L2-4"
    },
    {
     "dir": "west",
     "to": "L1-3"
    },
    {
     "dir": "east",
     "to": "L3-3"
    }
   ]
  },
  {
   "id": "L3-3",
   "x": 3,
   "y": 3,
   "biome": "plains",
   "poi": {
    "type": "village",
    "name": "Village 12 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L3-2"
    },
    {
     "dir": "south",
     "to": "L3-4"
    },
    {
     "dir": "west",
     "to": "L2-3"
    },
    {
     "dir": "east",
     "to": "L4-3"
    }
   ]
  },
  {
   "id": "L4-3",
   "x": 4,
   "y": 3,
   "biome": "plains",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 41 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L4-2"
    },
    {
     "dir": "south",
     "to": "L4-4"
    },
    {
     "dir": "west",
     "to": "L3-3"
    },
    {
     "dir": "east",
     "to": "L5-3"
    }
   ]
  },
  {
   "id": "L5-3",
   "x": 5,
   "y": 3,
   "biome": "plains",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L5-2"
    },
    {
     "dir": "south",
     "to": "L5-4"
    },
    {
     "dir": "west",
     "to": "L4-3"
    },
    {
     "dir": "east",
     "to": "L6-3"
    }
   ]
  },
  {
   "id": "L6-3",
   "x": 6,
   "y": 3,
   "biome": "crystal",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 44 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L6-2"
    },
    {
     "dir": "south",
     "to": "L6-4"
    },
    {
     "dir": "west",
     "to": "L5-3"
    },
    {
     "dir": "east",
     "to": "L7-3"
    }
   ]
  },
  {
   "id": "L7-3",
   "x": 7,
   "y": 3,
   "biome": "crystal",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 24 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L7-2"
    },
    {
     "dir": "south",
     "to": "L7-4"
    },
    {
     "dir": "west",
     "to": "L6-3"
    },
    {
     "dir": "east",
     "to": "L8-3"
    }
   ]
  },
  {
   "id": "L8-3",
   "x": 8,
   "y": 3,
   "biome": "volcano",
   "poi": {
    "type": "evil_boss_castle",
    "name": "Evil Boss Castle 01 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L8-2"
    },
    {
     "dir": "south",
     "to": "L8-4"
    },
    {
     "dir": "west",
     "to": "L7-3"
    },
    {
     "dir": "east",
     "to": "L9-3"
    }
   ]
  },
  {
   "id": "L9-3",
   "x": 9,
   "y": 3,
   "biome": "volcano",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L9-2"
    },
    {
     "dir": "south",
     "to": "L9-4"
    },
    {
     "dir": "west",
     "to": "L8-3"
    }
   ]
  },
  {
   "id": "L0-4",
   "x": 0,
   "y": 4,
   "biome": "forest",
   "poi": {
    "type": "village",
    "name": "Village 15 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L0-3"
    },
    {
     "dir": "south",
     "to": "L0-5"
    },
    {
     "dir": "east",
     "to": "L1-4"
    }
   ]
  },
  {
   "id": "L1-4",
   "x": 1,
   "y": 4,
   "biome": "forest",
   "poi": {
    "type": "village",
    "name": "Village 20 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L1-3"
    },
    {
     "dir": "south",
     "to": "L1-5"
    },
    {
     "dir": "west",
     "to": "L0-4"
    },
    {
     "dir": "east",
     "to": "L2-4"
    }
   ]
  },
  {
   "id": "L2-4",
   "x": 2,
   "y": 4,
   "biome": "forest",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L2-3"
    },
    {
     "dir": "south",
     "to": "L2-5"
    },
    {
     "dir": "west",
     "to": "L1-4"
    },
    {
     "dir": "east",
     "to": "L3-4"
    }
   ]
  },
  {
   "id": "L3-4",
   "x": 3,
   "y": 4,
   "biome": "plains",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 49 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L3-3"
    },
    {
     "dir": "south",
     "to": "L3-5"
    },
    {
     "dir": "west",
     "to": "L2-4"
    },
    {
     "dir": "east",
     "to": "L4-4"
    }
   ]
  },
  {
   "id": "L4-4",
   "x": 4,
   "y": 4,
   "biome": "plains",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L4-3"
    },
    {
     "dir": "south",
     "to": "L4-5"
    },
    {
     "dir": "west",
     "to": "L3-4"
    },
    {
     "dir": "east",
     "to": "L5-4"
    }
   ]
  },
  {
   "id": "L5-4",
   "x": 5,
   "y": 4,
   "biome": "plains",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 28 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L5-3"
    },
    {
     "dir": "south",
     "to": "L5-5"
    },
    {
     "dir": "west",
     "to": "L4-4"
    },
    {
     "dir": "east",
     "to": "L6-4"
    }
   ]
  },
  {
   "id": "L6-4",
   "x": 6,
   "y": 4,
   "biome": "plains",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 17 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L6-3"
    },
    {
     "dir": "south",
     "to": "L6-5"
    },
    {
     "dir": "west",
     "to": "L5-4"
    },
    {
     "dir": "east",
     "to": "L7-4"
    }
   ]
  },
  {
   "id": "L7-4",
   "x": 7,
   "y": 4,
   "biome": "desert",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 25 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L7-3"
    },
    {
     "dir": "south",
     "to": "L7-5"
    },
    {
     "dir": "west",
     "to": "L6-4"
    },
    {
     "dir": "east",
     "to": "L8-4"
    }
   ]
  },
  {
   "id": "L8-4",
   "x": 8,
   "y": 4,
   "biome": "desert",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 37 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L8-3"
    },
    {
     "dir": "south",
     "to": "L8-5"
    },
    {
     "dir": "west",
     "to": "L7-4"
    },
    {
     "dir": "east",
     "to": "L9-4"
    }
   ]
  },
  {
   "id": "L9-4",
   "x": 9,
   "y": 4,
   "biome": "desert",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 15 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L9-3"
    },
    {
     "dir": "south",
     "to": "L9-5"
    },
    {
     "dir": "west",
     "to": "L8-4"
    }
   ]
  },
  {
   "id": "L0-5",
   "x": 0,
   "y": 5,
   "biome": "forest",
   "poi": {
    "type": "village",
    "name": "Village 11 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L0-4"
    },
    {
     "dir": "south",
     "to": "L0-6"
    },
    {
     "dir": "east",
     "to": "L1-5"
    }
   ]
  },
  {
   "id": "L1-5",
   "x": 1,
   "y": 5,
   "biome": "forest",
   "poi": {
    "type": "village",
    "name": "Village 19 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L1-4"
    },
    {
     "dir": "south",
     "to": "L1-6"
    },
    {
     "dir": "west",
     "to": "L0-5"
    },
    {
     "dir": "east",
     "to": "L2-5"
    }
   ]
  },
  {
   "id": "L2-5",
   "x": 2,
   "y": 5,
   "biome": "forest",
   "poi": {
    "type": "village",
    "name": "Village 18 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L2-4"
    },
    {
     "dir": "south",
     "to": "L2-6"
    },
    {
     "dir": "west",
     "to": "L1-5"
    },
    {
     "dir": "east",
     "to": "L3-5"
    }
   ]
  },
  {
   "id": "L3-5",
   "x": 3,
   "y": 5,
   "biome": "forest",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 06 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L3-4"
    },
    {
     "dir": "south",
     "to": "L3-6"
    },
    {
     "dir": "west",
     "to": "L2-5"
    },
    {
     "dir": "east",
     "to": "L4-5"
    }
   ]
  },
  {
   "id": "L4-5",
   "x": 4,
   "y": 5,
   "biome": "forest_clearing",
   "poi": {
    "type": "boss_mage_portal",
    "name": "Mage Ambush Clearing"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L4-4"
    },
    {
     "dir": "south",
     "to": "L4-6"
    },
    {
     "dir": "west",
     "to": "L3-5"
    },
    {
     "dir": "east",
     "to": "L5-5"
    }
   ]
  },
  {
   "id": "L5-5",
   "x": 5,
   "y": 5,
   "biome": "forest",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 31 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L5-4"
    },
    {
     "dir": "south",
     "to": "L5-6"
    },
    {
     "dir": "west",
     "to": "L4-5"
    },
    {
     "dir": "east",
     "to": "L6-5"
    }
   ]
  },
  {
   "id": "L6-5",
   "x": 6,
   "y": 5,
   "biome": "plains",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L6-4"
    },
    {
     "dir": "south",
     "to": "L6-6"
    },
    {
     "dir": "west",
     "to": "L5-5"
    },
    {
     "dir": "east",
     "to": "L7-5"
    }
   ]
  },
  {
   "id": "L7-5",
   "x": 7,
   "y": 5,
   "biome": "desert",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 22 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L7-4"
    },
    {
     "dir": "south",
     "to": "L7-6"
    },
    {
     "dir": "west",
     "to": "L6-5"
    },
    {
     "dir": "east",
     "to": "L8-5"
    }
   ]
  },
  {
   "id": "L8-5",
   "x": 8,
   "y": 5,
   "biome": "desert",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L8-4"
    },
    {
     "dir": "south",
     "to": "L8-6"
    },
    {
     "dir": "west",
     "to": "L7-5"
    },
    {
     "dir": "east",
     "to": "L9-5"
    }
   ]
  },
  {
   "id": "L9-5",
   "x": 9,
   "y": 5,
   "biome": "desert",
   "poi": {
    "type": "village",
    "name": "Village 09 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L9-4"
    },
    {
     "dir": "south",
     "to": "L9-6"
    },
    {
     "dir": "west",
     "to": "L8-5"
    }
   ]
  },
  {
   "id": "L0-6",
   "x": 0,
   "y": 6,
   "biome": "swamp",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 10 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L0-5"
    },
    {
     "dir": "south",
     "to": "L0-7"
    },
    {
     "dir": "east",
     "to": "L1-6"
    }
   ]
  },
  {
   "id": "L1-6",
   "x": 1,
   "y": 6,
   "biome": "swamp",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 43 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L1-5"
    },
    {
     "dir": "south",
     "to": "L1-7"
    },
    {
     "dir": "west",
     "to": "L0-6"
    },
    {
     "dir": "east",
     "to": "L2-6"
    }
   ]
  },
  {
   "id": "L2-6",
   "x": 2,
   "y": 6,
   "biome": "forest",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 39 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L2-5"
    },
    {
     "dir": "south",
     "to": "L2-7"
    },
    {
     "dir": "west",
     "to": "L1-6"
    },
    {
     "dir": "east",
     "to": "L3-6"
    }
   ]
  },
  {
   "id": "L3-6",
   "x": 3,
   "y": 6,
   "biome": "deep_forest",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 50 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L3-5"
    },
    {
     "dir": "south",
     "to": "L3-7"
    },
    {
     "dir": "west",
     "to": "L2-6"
    },
    {
     "dir": "east",
     "to": "L4-6"
    }
   ]
  },
  {
   "id": "L4-6",
   "x": 4,
   "y": 6,
   "biome": "path",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L4-5"
    },
    {
     "dir": "south",
     "to": "L4-7"
    },
    {
     "dir": "west",
     "to": "L3-6"
    },
    {
     "dir": "east",
     "to": "L5-6"
    }
   ]
  },
  {
   "id": "L5-6",
   "x": 5,
   "y": 6,
   "biome": "deep_forest",
   "poi": {
    "type": "village",
    "name": "Village 03 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L5-5"
    },
    {
     "dir": "south",
     "to": "L5-7"
    },
    {
     "dir": "west",
     "to": "L4-6"
    },
    {
     "dir": "east",
     "to": "L6-6"
    }
   ]
  },
  {
   "id": "L6-6",
   "x": 6,
   "y": 6,
   "biome": "plains",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 35 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L6-5"
    },
    {
     "dir": "south",
     "to": "L6-7"
    },
    {
     "dir": "west",
     "to": "L5-6"
    },
    {
     "dir": "east",
     "to": "L7-6"
    }
   ]
  },
  {
   "id": "L7-6",
   "x": 7,
   "y": 6,
   "biome": "desert",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L7-5"
    },
    {
     "dir": "south",
     "to": "L7-7"
    },
    {
     "dir": "west",
     "to": "L6-6"
    },
    {
     "dir": "east",
     "to": "L8-6"
    }
   ]
  },
  {
   "id": "L8-6",
   "x": 8,
   "y": 6,
   "biome": "desert",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 14 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L8-5"
    },
    {
     "dir": "south",
     "to": "L8-7"
    },
    {
     "dir": "west",
     "to": "L7-6"
    },
    {
     "dir": "east",
     "to": "L9-6"
    }
   ]
  },
  {
   "id": "L9-6",
   "x": 9,
   "y": 6,
   "biome": "desert",
   "poi": {
    "type": "village",
    "name": "Village 14 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L9-5"
    },
    {
     "dir": "south",
     "to": "L9-7"
    },
    {
     "dir": "west",
     "to": "L8-6"
    }
   ]
  },
  {
   "id": "L0-7",
   "x": 0,
   "y": 7,
   "biome": "swamp",
   "poi": {
    "type": "evil_boss_castle",
    "name": "Evil Boss Castle 05 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L0-6"
    },
    {
     "dir": "south",
     "to": "L0-8"
    },
    {
     "dir": "east",
     "to": "L1-7"
    }
   ]
  },
  {
   "id": "L1-7",
   "x": 1,
   "y": 7,
   "biome": "swamp",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 02 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L1-6"
    },
    {
     "dir": "south",
     "to": "L1-8"
    },
    {
     "dir": "west",
     "to": "L0-7"
    },
    {
     "dir": "east",
     "to": "L2-7"
    }
   ]
  },
  {
   "id": "L2-7",
   "x": 2,
   "y": 7,
   "biome": "forest",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L2-6"
    },
    {
     "dir": "south",
     "to": "L2-8"
    },
    {
     "dir": "west",
     "to": "L1-7"
    },
    {
     "dir": "east",
     "to": "L3-7"
    }
   ]
  },
  {
   "id": "L3-7",
   "x": 3,
   "y": 7,
   "biome": "deep_forest",
   "poi": {
    "type": "village",
    "name": "Village 08 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L3-6"
    },
    {
     "dir": "south",
     "to": "L3-8"
    },
    {
     "dir": "west",
     "to": "L2-7"
    },
    {
     "dir": "east",
     "to": "L4-7"
    }
   ]
  },
  {
   "id": "L4-7",
   "x": 4,
   "y": 7,
   "biome": "forest_encampment",
   "poi": {
    "type": "starting_village",
    "name": "Forest Encampment"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L4-6"
    },
    {
     "dir": "south",
     "to": "L4-8"
    },
    {
     "dir": "west",
     "to": "L3-7"
    },
    {
     "dir": "east",
     "to": "L5-7"
    }
   ]
  },
  {
   "id": "L5-7",
   "x": 5,
   "y": 7,
   "biome": "path",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L5-6"
    },
    {
     "dir": "south",
     "to": "L5-8"
    },
    {
     "dir": "west",
     "to": "L4-7"
    },
    {
     "dir": "east",
     "to": "L6-7"
    }
   ]
  },
  {
   "id": "L6-7",
   "x": 6,
   "y": 7,
   "biome": "path",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L6-6"
    },
    {
     "dir": "south",
     "to": "L6-8"
    },
    {
     "dir": "west",
     "to": "L5-7"
    },
    {
     "dir": "east",
     "to": "L7-7"
    }
   ]
  },
  {
   "id": "L7-7",
   "x": 7,
   "y": 7,
   "biome": "swamp",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 05 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L7-6"
    },
    {
     "dir": "south",
     "to": "L7-8"
    },
    {
     "dir": "west",
     "to": "L6-7"
    },
    {
     "dir": "east",
     "to": "L8-7"
    }
   ]
  },
  {
   "id": "L8-7",
   "x": 8,
   "y": 7,
   "biome": "swamp",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 32 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L8-6"
    },
    {
     "dir": "south",
     "to": "L8-8"
    },
    {
     "dir": "west",
     "to": "L7-7"
    },
    {
     "dir": "east",
     "to": "L9-7"
    }
   ]
  },
  {
   "id": "L9-7",
   "x": 9,
   "y": 7,
   "biome": "swamp",
   "poi": {
    "type": "evil_boss_castle",
    "name": "Evil Boss Castle 08 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L9-6"
    },
    {
     "dir": "south",
     "to": "L9-8"
    },
    {
     "dir": "west",
     "to": "L8-7"
    }
   ]
  },
  {
   "id": "L0-8",
   "x": 0,
   "y": 8,
   "biome": "swamp",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L0-7"
    },
    {
     "dir": "south",
     "to": "L0-9"
    },
    {
     "dir": "east",
     "to": "L1-8"
    }
   ]
  },
  {
   "id": "L1-8",
   "x": 1,
   "y": 8,
   "biome": "swamp",
   "poi": {
    "type": "village",
    "name": "Village 17 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L1-7"
    },
    {
     "dir": "south",
     "to": "L1-9"
    },
    {
     "dir": "west",
     "to": "L0-8"
    },
    {
     "dir": "east",
     "to": "L2-8"
    }
   ]
  },
  {
   "id": "L2-8",
   "x": 2,
   "y": 8,
   "biome": "forest",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 12 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L2-7"
    },
    {
     "dir": "south",
     "to": "L2-9"
    },
    {
     "dir": "west",
     "to": "L1-8"
    },
    {
     "dir": "east",
     "to": "L3-8"
    }
   ]
  },
  {
   "id": "L3-8",
   "x": 3,
   "y": 8,
   "biome": "deep_forest",
   "poi": {
    "type": "evil_boss_castle",
    "name": "Evil Boss Castle 02 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L3-7"
    },
    {
     "dir": "south",
     "to": "L3-9"
    },
    {
     "dir": "west",
     "to": "L2-8"
    },
    {
     "dir": "east",
     "to": "L4-8"
    }
   ]
  },
  {
   "id": "L4-8",
   "x": 4,
   "y": 8,
   "biome": "deep_forest",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 42 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L4-7"
    },
    {
     "dir": "south",
     "to": "L4-9"
    },
    {
     "dir": "west",
     "to": "L3-8"
    },
    {
     "dir": "east",
     "to": "L5-8"
    }
   ]
  },
  {
   "id": "L5-8",
   "x": 5,
   "y": 8,
   "biome": "deep_forest",
   "poi": {
    "type": "evil_boss_castle",
    "name": "Evil Boss Castle 07 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L5-7"
    },
    {
     "dir": "south",
     "to": "L5-9"
    },
    {
     "dir": "west",
     "to": "L4-8"
    },
    {
     "dir": "east",
     "to": "L6-8"
    }
   ]
  },
  {
   "id": "L6-8",
   "x": 6,
   "y": 8,
   "biome": "plains",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L6-7"
    },
    {
     "dir": "south",
     "to": "L6-9"
    },
    {
     "dir": "west",
     "to": "L5-8"
    },
    {
     "dir": "east",
     "to": "L7-8"
    }
   ]
  },
  {
   "id": "L7-8",
   "x": 7,
   "y": 8,
   "biome": "swamp",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L7-7"
    },
    {
     "dir": "south",
     "to": "L7-9"
    },
    {
     "dir": "west",
     "to": "L6-8"
    },
    {
     "dir": "east",
     "to": "L8-8"
    }
   ]
  },
  {
   "id": "L8-8",
   "x": 8,
   "y": 8,
   "biome": "swamp",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 19 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L8-7"
    },
    {
     "dir": "south",
     "to": "L8-9"
    },
    {
     "dir": "west",
     "to": "L7-8"
    },
    {
     "dir": "east",
     "to": "L9-8"
    }
   ]
  },
  {
   "id": "L9-8",
   "x": 9,
   "y": 8,
   "biome": "swamp",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L9-7"
    },
    {
     "dir": "south",
     "to": "L9-9"
    },
    {
     "dir": "west",
     "to": "L8-8"
    }
   ]
  },
  {
   "id": "L0-9",
   "x": 0,
   "y": 9,
   "biome": "swamp",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "L0-8"
    },
    {
     "dir": "east",
     "to": "L1-9"
    }
   ]
  },
  {
   "id": "L1-9",
   "x": 1,
   "y": 9,
   "biome": "swamp",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 16 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L1-8"
    },
    {
     "dir": "west",
     "to": "L0-9"
    },
    {
     "dir": "east",
     "to": "L2-9"
    }
   ]
  },
  {
   "id": "L2-9",
   "x": 2,
   "y": 9,
   "biome": "forest",
   "poi": {
    "type": "village",
    "name": "Village 01 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L2-8"
    },
    {
     "dir": "west",
     "to": "L1-9"
    },
    {
     "dir": "east",
     "to": "L3-9"
    }
   ]
  },
  {
   "id": "L3-9",
   "x": 3,
   "y": 9,
   "biome": "plains",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 03 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L3-8"
    },
    {
     "dir": "west",
     "to": "L2-9"
    },
    {
     "dir": "east",
     "to": "L4-9"
    }
   ]
  },
  {
   "id": "L4-9",
   "x": 4,
   "y": 9,
   "biome": "plains",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 36 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L4-8"
    },
    {
     "dir": "west",
     "to": "L3-9"
    },
    {
     "dir": "east",
     "to": "L5-9"
    }
   ]
  },
  {
   "id": "L5-9",
   "x": 5,
   "y": 9,
   "biome": "plains",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 20 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L5-8"
    },
    {
     "dir": "west",
     "to": "L4-9"
    },
    {
     "dir": "east",
     "to": "L6-9"
    }
   ]
  },
  {
   "id": "L6-9",
   "x": 6,
   "y": 9,
   "biome": "plains",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 04 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L6-8"
    },
    {
     "dir": "west",
     "to": "L5-9"
    },
    {
     "dir": "east",
     "to": "L7-9"
    }
   ]
  },
  {
   "id": "L7-9",
   "x": 7,
   "y": 9,
   "biome": "swamp",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 21 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L7-8"
    },
    {
     "dir": "west",
     "to": "L6-9"
    },
    {
     "dir": "east",
     "to": "L8-9"
    }
   ]
  },
  {
   "id": "L8-9",
   "x": 8,
   "y": 9,
   "biome": "swamp",
   "poi": {
    "type": "village",
    "name": "Village 10 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L8-8"
    },
    {
     "dir": "west",
     "to": "L7-9"
    },
    {
     "dir": "east",
     "to": "L9-9"
    }
   ]
  },
  {
   "id": "L9-9",
   "x": 9,
   "y": 9,
   "biome": "swamp",
   "poi": {
    "type": "dungeon",
    "name": "Dungeon 40 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "L9-8"
    },
    {
     "dir": "west",
     "to": "L8-9"
    }
   ]
  }
 ],
 "dark_tiles": [
  {
   "id": "D0-0",
   "x": 0,
   "y": 0,
   "biome": "shadow_snow",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 45 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "D0-1"
    },
    {
     "dir": "east",
     "to": "D1-0"
    }
   ]
  },
  {
   "id": "D1-0",
   "x": 1,
   "y": 0,
   "biome": "shadow_snow",
   "poi": null,
   "connections": [
    {
     "dir": "south",
     "to": "D1-1"
    },
    {
     "dir": "west",
     "to": "D0-0"
    },
    {
     "dir": "east",
     "to": "D2-0"
    }
   ]
  },
  {
   "id": "D2-0",
   "x": 2,
   "y": 0,
   "biome": "shadow_snow",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 27 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "D2-1"
    },
    {
     "dir": "west",
     "to": "D1-0"
    },
    {
     "dir": "east",
     "to": "D3-0"
    }
   ]
  },
  {
   "id": "D3-0",
   "x": 3,
   "y": 0,
   "biome": "shadow_snow",
   "poi": null,
   "connections": [
    {
     "dir": "south",
     "to": "D3-1"
    },
    {
     "dir": "west",
     "to": "D2-0"
    },
    {
     "dir": "east",
     "to": "D4-0"
    }
   ]
  },
  {
   "id": "D4-0",
   "x": 4,
   "y": 0,
   "biome": "shadow_snow",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 46 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "D4-1"
    },
    {
     "dir": "west",
     "to": "D3-0"
    },
    {
     "dir": "east",
     "to": "D5-0"
    }
   ]
  },
  {
   "id": "D5-0",
   "x": 5,
   "y": 0,
   "biome": "shadow_snow",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 18 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "D5-1"
    },
    {
     "dir": "west",
     "to": "D4-0"
    },
    {
     "dir": "east",
     "to": "D6-0"
    }
   ]
  },
  {
   "id": "D6-0",
   "x": 6,
   "y": 0,
   "biome": "shadow_mountain",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 07 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "D6-1"
    },
    {
     "dir": "west",
     "to": "D5-0"
    },
    {
     "dir": "east",
     "to": "D7-0"
    }
   ]
  },
  {
   "id": "D7-0",
   "x": 7,
   "y": 0,
   "biome": "shadow_mountain",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 13 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "D7-1"
    },
    {
     "dir": "west",
     "to": "D6-0"
    },
    {
     "dir": "east",
     "to": "D8-0"
    }
   ]
  },
  {
   "id": "D8-0",
   "x": 8,
   "y": 0,
   "biome": "shadow_mountain",
   "poi": {
    "type": "shadow_evil_boss_castle",
    "name": "Shadow Evil Boss Castle 06 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "D8-1"
    },
    {
     "dir": "west",
     "to": "D7-0"
    },
    {
     "dir": "east",
     "to": "D9-0"
    }
   ]
  },
  {
   "id": "D9-0",
   "x": 9,
   "y": 0,
   "biome": "shadow_mountain",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 04 (draft name)"
   },
   "connections": [
    {
     "dir": "south",
     "to": "D9-1"
    },
    {
     "dir": "west",
     "to": "D8-0"
    }
   ]
  },
  {
   "id": "D0-1",
   "x": 0,
   "y": 1,
   "biome": "shadow_snow",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 48 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D0-0"
    },
    {
     "dir": "south",
     "to": "D0-2"
    },
    {
     "dir": "east",
     "to": "D1-1"
    }
   ]
  },
  {
   "id": "D1-1",
   "x": 1,
   "y": 1,
   "biome": "shadow_snow",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 33 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D1-0"
    },
    {
     "dir": "south",
     "to": "D1-2"
    },
    {
     "dir": "west",
     "to": "D0-1"
    },
    {
     "dir": "east",
     "to": "D2-1"
    }
   ]
  },
  {
   "id": "D2-1",
   "x": 2,
   "y": 1,
   "biome": "shadow_snow",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 06 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D2-0"
    },
    {
     "dir": "south",
     "to": "D2-2"
    },
    {
     "dir": "west",
     "to": "D1-1"
    },
    {
     "dir": "east",
     "to": "D3-1"
    }
   ]
  },
  {
   "id": "D3-1",
   "x": 3,
   "y": 1,
   "biome": "shadow_snow",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 09 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D3-0"
    },
    {
     "dir": "south",
     "to": "D3-2"
    },
    {
     "dir": "west",
     "to": "D2-1"
    },
    {
     "dir": "east",
     "to": "D4-1"
    }
   ]
  },
  {
   "id": "D4-1",
   "x": 4,
   "y": 1,
   "biome": "shadow_snow",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 08 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D4-0"
    },
    {
     "dir": "south",
     "to": "D4-2"
    },
    {
     "dir": "west",
     "to": "D3-1"
    },
    {
     "dir": "east",
     "to": "D5-1"
    }
   ]
  },
  {
   "id": "D5-1",
   "x": 5,
   "y": 1,
   "biome": "shadow_snow",
   "poi": {
    "type": "shadow_evil_boss_castle",
    "name": "Shadow Evil Boss Castle 03 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D5-0"
    },
    {
     "dir": "south",
     "to": "D5-2"
    },
    {
     "dir": "west",
     "to": "D4-1"
    },
    {
     "dir": "east",
     "to": "D6-1"
    }
   ]
  },
  {
   "id": "D6-1",
   "x": 6,
   "y": 1,
   "biome": "shadow_mountain",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D6-0"
    },
    {
     "dir": "south",
     "to": "D6-2"
    },
    {
     "dir": "west",
     "to": "D5-1"
    },
    {
     "dir": "east",
     "to": "D7-1"
    }
   ]
  },
  {
   "id": "D7-1",
   "x": 7,
   "y": 1,
   "biome": "shadow_mountain",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 26 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D7-0"
    },
    {
     "dir": "south",
     "to": "D7-2"
    },
    {
     "dir": "west",
     "to": "D6-1"
    },
    {
     "dir": "east",
     "to": "D8-1"
    }
   ]
  },
  {
   "id": "D8-1",
   "x": 8,
   "y": 1,
   "biome": "shadow_mountain",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 02 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D8-0"
    },
    {
     "dir": "south",
     "to": "D8-2"
    },
    {
     "dir": "west",
     "to": "D7-1"
    },
    {
     "dir": "east",
     "to": "D9-1"
    }
   ]
  },
  {
   "id": "D9-1",
   "x": 9,
   "y": 1,
   "biome": "shadow_mountain",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 30 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D9-0"
    },
    {
     "dir": "south",
     "to": "D9-2"
    },
    {
     "dir": "west",
     "to": "D8-1"
    }
   ]
  },
  {
   "id": "D0-2",
   "x": 0,
   "y": 2,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 29 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D0-1"
    },
    {
     "dir": "south",
     "to": "D0-3"
    },
    {
     "dir": "east",
     "to": "D1-2"
    }
   ]
  },
  {
   "id": "D1-2",
   "x": 1,
   "y": 2,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 23 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D1-1"
    },
    {
     "dir": "south",
     "to": "D1-3"
    },
    {
     "dir": "west",
     "to": "D0-2"
    },
    {
     "dir": "east",
     "to": "D2-2"
    }
   ]
  },
  {
   "id": "D2-2",
   "x": 2,
   "y": 2,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_evil_boss_castle",
    "name": "Shadow Evil Boss Castle 04 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D2-1"
    },
    {
     "dir": "south",
     "to": "D2-3"
    },
    {
     "dir": "west",
     "to": "D1-2"
    },
    {
     "dir": "east",
     "to": "D3-2"
    }
   ]
  },
  {
   "id": "D3-2",
   "x": 3,
   "y": 2,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 05 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D3-1"
    },
    {
     "dir": "south",
     "to": "D3-3"
    },
    {
     "dir": "west",
     "to": "D2-2"
    },
    {
     "dir": "east",
     "to": "D4-2"
    }
   ]
  },
  {
   "id": "D4-2",
   "x": 4,
   "y": 2,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 01 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D4-1"
    },
    {
     "dir": "south",
     "to": "D4-3"
    },
    {
     "dir": "west",
     "to": "D3-2"
    },
    {
     "dir": "east",
     "to": "D5-2"
    }
   ]
  },
  {
   "id": "D5-2",
   "x": 5,
   "y": 2,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 47 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D5-1"
    },
    {
     "dir": "south",
     "to": "D5-3"
    },
    {
     "dir": "west",
     "to": "D4-2"
    },
    {
     "dir": "east",
     "to": "D6-2"
    }
   ]
  },
  {
   "id": "D6-2",
   "x": 6,
   "y": 2,
   "biome": "shadow_crystal",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 16 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D6-1"
    },
    {
     "dir": "south",
     "to": "D6-3"
    },
    {
     "dir": "west",
     "to": "D5-2"
    },
    {
     "dir": "east",
     "to": "D7-2"
    }
   ]
  },
  {
   "id": "D7-2",
   "x": 7,
   "y": 2,
   "biome": "shadow_crystal",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 13 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D7-1"
    },
    {
     "dir": "south",
     "to": "D7-3"
    },
    {
     "dir": "west",
     "to": "D6-2"
    },
    {
     "dir": "east",
     "to": "D8-2"
    }
   ]
  },
  {
   "id": "D8-2",
   "x": 8,
   "y": 2,
   "biome": "shadow_volcano",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 34 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D8-1"
    },
    {
     "dir": "south",
     "to": "D8-3"
    },
    {
     "dir": "west",
     "to": "D7-2"
    },
    {
     "dir": "east",
     "to": "D9-2"
    }
   ]
  },
  {
   "id": "D9-2",
   "x": 9,
   "y": 2,
   "biome": "shadow_volcano",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 11 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D9-1"
    },
    {
     "dir": "south",
     "to": "D9-3"
    },
    {
     "dir": "west",
     "to": "D8-2"
    }
   ]
  },
  {
   "id": "D0-3",
   "x": 0,
   "y": 3,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 38 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D0-2"
    },
    {
     "dir": "south",
     "to": "D0-4"
    },
    {
     "dir": "east",
     "to": "D1-3"
    }
   ]
  },
  {
   "id": "D1-3",
   "x": 1,
   "y": 3,
   "biome": "shadow_forest",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D1-2"
    },
    {
     "dir": "south",
     "to": "D1-4"
    },
    {
     "dir": "west",
     "to": "D0-3"
    },
    {
     "dir": "east",
     "to": "D2-3"
    }
   ]
  },
  {
   "id": "D2-3",
   "x": 2,
   "y": 3,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 07 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D2-2"
    },
    {
     "dir": "south",
     "to": "D2-4"
    },
    {
     "dir": "west",
     "to": "D1-3"
    },
    {
     "dir": "east",
     "to": "D3-3"
    }
   ]
  },
  {
   "id": "D3-3",
   "x": 3,
   "y": 3,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 12 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D3-2"
    },
    {
     "dir": "south",
     "to": "D3-4"
    },
    {
     "dir": "west",
     "to": "D2-3"
    },
    {
     "dir": "east",
     "to": "D4-3"
    }
   ]
  },
  {
   "id": "D4-3",
   "x": 4,
   "y": 3,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 41 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D4-2"
    },
    {
     "dir": "south",
     "to": "D4-4"
    },
    {
     "dir": "west",
     "to": "D3-3"
    },
    {
     "dir": "east",
     "to": "D5-3"
    }
   ]
  },
  {
   "id": "D5-3",
   "x": 5,
   "y": 3,
   "biome": "shadow_plains",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D5-2"
    },
    {
     "dir": "south",
     "to": "D5-4"
    },
    {
     "dir": "west",
     "to": "D4-3"
    },
    {
     "dir": "east",
     "to": "D6-3"
    }
   ]
  },
  {
   "id": "D6-3",
   "x": 6,
   "y": 3,
   "biome": "shadow_crystal",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 44 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D6-2"
    },
    {
     "dir": "south",
     "to": "D6-4"
    },
    {
     "dir": "west",
     "to": "D5-3"
    },
    {
     "dir": "east",
     "to": "D7-3"
    }
   ]
  },
  {
   "id": "D7-3",
   "x": 7,
   "y": 3,
   "biome": "shadow_crystal",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 24 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D7-2"
    },
    {
     "dir": "south",
     "to": "D7-4"
    },
    {
     "dir": "west",
     "to": "D6-3"
    },
    {
     "dir": "east",
     "to": "D8-3"
    }
   ]
  },
  {
   "id": "D8-3",
   "x": 8,
   "y": 3,
   "biome": "shadow_volcano",
   "poi": {
    "type": "shadow_evil_boss_castle",
    "name": "Shadow Evil Boss Castle 01 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D8-2"
    },
    {
     "dir": "south",
     "to": "D8-4"
    },
    {
     "dir": "west",
     "to": "D7-3"
    },
    {
     "dir": "east",
     "to": "D9-3"
    }
   ]
  },
  {
   "id": "D9-3",
   "x": 9,
   "y": 3,
   "biome": "shadow_volcano",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D9-2"
    },
    {
     "dir": "south",
     "to": "D9-4"
    },
    {
     "dir": "west",
     "to": "D8-3"
    }
   ]
  },
  {
   "id": "D0-4",
   "x": 0,
   "y": 4,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 15 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D0-3"
    },
    {
     "dir": "south",
     "to": "D0-5"
    },
    {
     "dir": "east",
     "to": "D1-4"
    }
   ]
  },
  {
   "id": "D1-4",
   "x": 1,
   "y": 4,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 20 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D1-3"
    },
    {
     "dir": "south",
     "to": "D1-5"
    },
    {
     "dir": "west",
     "to": "D0-4"
    },
    {
     "dir": "east",
     "to": "D2-4"
    }
   ]
  },
  {
   "id": "D2-4",
   "x": 2,
   "y": 4,
   "biome": "shadow_forest",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D2-3"
    },
    {
     "dir": "south",
     "to": "D2-5"
    },
    {
     "dir": "west",
     "to": "D1-4"
    },
    {
     "dir": "east",
     "to": "D3-4"
    }
   ]
  },
  {
   "id": "D3-4",
   "x": 3,
   "y": 4,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 49 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D3-3"
    },
    {
     "dir": "south",
     "to": "D3-5"
    },
    {
     "dir": "west",
     "to": "D2-4"
    },
    {
     "dir": "east",
     "to": "D4-4"
    }
   ]
  },
  {
   "id": "D4-4",
   "x": 4,
   "y": 4,
   "biome": "shadow_plains",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D4-3"
    },
    {
     "dir": "south",
     "to": "D4-5"
    },
    {
     "dir": "west",
     "to": "D3-4"
    },
    {
     "dir": "east",
     "to": "D5-4"
    }
   ]
  },
  {
   "id": "D5-4",
   "x": 5,
   "y": 4,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 28 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D5-3"
    },
    {
     "dir": "south",
     "to": "D5-5"
    },
    {
     "dir": "west",
     "to": "D4-4"
    },
    {
     "dir": "east",
     "to": "D6-4"
    }
   ]
  },
  {
   "id": "D6-4",
   "x": 6,
   "y": 4,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 17 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D6-3"
    },
    {
     "dir": "south",
     "to": "D6-5"
    },
    {
     "dir": "west",
     "to": "D5-4"
    },
    {
     "dir": "east",
     "to": "D7-4"
    }
   ]
  },
  {
   "id": "D7-4",
   "x": 7,
   "y": 4,
   "biome": "shadow_desert",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 25 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D7-3"
    },
    {
     "dir": "south",
     "to": "D7-5"
    },
    {
     "dir": "west",
     "to": "D6-4"
    },
    {
     "dir": "east",
     "to": "D8-4"
    }
   ]
  },
  {
   "id": "D8-4",
   "x": 8,
   "y": 4,
   "biome": "shadow_desert",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 37 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D8-3"
    },
    {
     "dir": "south",
     "to": "D8-5"
    },
    {
     "dir": "west",
     "to": "D7-4"
    },
    {
     "dir": "east",
     "to": "D9-4"
    }
   ]
  },
  {
   "id": "D9-4",
   "x": 9,
   "y": 4,
   "biome": "shadow_desert",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 15 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D9-3"
    },
    {
     "dir": "south",
     "to": "D9-5"
    },
    {
     "dir": "west",
     "to": "D8-4"
    }
   ]
  },
  {
   "id": "D0-5",
   "x": 0,
   "y": 5,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 11 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D0-4"
    },
    {
     "dir": "south",
     "to": "D0-6"
    },
    {
     "dir": "east",
     "to": "D1-5"
    }
   ]
  },
  {
   "id": "D1-5",
   "x": 1,
   "y": 5,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 19 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D1-4"
    },
    {
     "dir": "south",
     "to": "D1-6"
    },
    {
     "dir": "west",
     "to": "D0-5"
    },
    {
     "dir": "east",
     "to": "D2-5"
    }
   ]
  },
  {
   "id": "D2-5",
   "x": 2,
   "y": 5,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 18 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D2-4"
    },
    {
     "dir": "south",
     "to": "D2-6"
    },
    {
     "dir": "west",
     "to": "D1-5"
    },
    {
     "dir": "east",
     "to": "D3-5"
    }
   ]
  },
  {
   "id": "D3-5",
   "x": 3,
   "y": 5,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 06 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D3-4"
    },
    {
     "dir": "south",
     "to": "D3-6"
    },
    {
     "dir": "west",
     "to": "D2-5"
    },
    {
     "dir": "east",
     "to": "D4-5"
    }
   ]
  },
  {
   "id": "D4-5",
   "x": 4,
   "y": 5,
   "biome": "shadow_forest_clearing",
   "poi": {
    "type": "shadow_boss_mage_portal",
    "name": "Shadow Mage Ambush Clearing"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D4-4"
    },
    {
     "dir": "south",
     "to": "D4-6"
    },
    {
     "dir": "west",
     "to": "D3-5"
    },
    {
     "dir": "east",
     "to": "D5-5"
    }
   ]
  },
  {
   "id": "D5-5",
   "x": 5,
   "y": 5,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 31 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D5-4"
    },
    {
     "dir": "south",
     "to": "D5-6"
    },
    {
     "dir": "west",
     "to": "D4-5"
    },
    {
     "dir": "east",
     "to": "D6-5"
    }
   ]
  },
  {
   "id": "D6-5",
   "x": 6,
   "y": 5,
   "biome": "shadow_plains",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D6-4"
    },
    {
     "dir": "south",
     "to": "D6-6"
    },
    {
     "dir": "west",
     "to": "D5-5"
    },
    {
     "dir": "east",
     "to": "D7-5"
    }
   ]
  },
  {
   "id": "D7-5",
   "x": 7,
   "y": 5,
   "biome": "shadow_desert",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 22 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D7-4"
    },
    {
     "dir": "south",
     "to": "D7-6"
    },
    {
     "dir": "west",
     "to": "D6-5"
    },
    {
     "dir": "east",
     "to": "D8-5"
    }
   ]
  },
  {
   "id": "D8-5",
   "x": 8,
   "y": 5,
   "biome": "shadow_desert",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D8-4"
    },
    {
     "dir": "south",
     "to": "D8-6"
    },
    {
     "dir": "west",
     "to": "D7-5"
    },
    {
     "dir": "east",
     "to": "D9-5"
    }
   ]
  },
  {
   "id": "D9-5",
   "x": 9,
   "y": 5,
   "biome": "shadow_desert",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 09 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D9-4"
    },
    {
     "dir": "south",
     "to": "D9-6"
    },
    {
     "dir": "west",
     "to": "D8-5"
    }
   ]
  },
  {
   "id": "D0-6",
   "x": 0,
   "y": 6,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 10 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D0-5"
    },
    {
     "dir": "south",
     "to": "D0-7"
    },
    {
     "dir": "east",
     "to": "D1-6"
    }
   ]
  },
  {
   "id": "D1-6",
   "x": 1,
   "y": 6,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 43 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D1-5"
    },
    {
     "dir": "south",
     "to": "D1-7"
    },
    {
     "dir": "west",
     "to": "D0-6"
    },
    {
     "dir": "east",
     "to": "D2-6"
    }
   ]
  },
  {
   "id": "D2-6",
   "x": 2,
   "y": 6,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 39 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D2-5"
    },
    {
     "dir": "south",
     "to": "D2-7"
    },
    {
     "dir": "west",
     "to": "D1-6"
    },
    {
     "dir": "east",
     "to": "D3-6"
    }
   ]
  },
  {
   "id": "D3-6",
   "x": 3,
   "y": 6,
   "biome": "shadow_deep_forest",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 50 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D3-5"
    },
    {
     "dir": "south",
     "to": "D3-7"
    },
    {
     "dir": "west",
     "to": "D2-6"
    },
    {
     "dir": "east",
     "to": "D4-6"
    }
   ]
  },
  {
   "id": "D4-6",
   "x": 4,
   "y": 6,
   "biome": "shadow_path",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D4-5"
    },
    {
     "dir": "south",
     "to": "D4-7"
    },
    {
     "dir": "west",
     "to": "D3-6"
    },
    {
     "dir": "east",
     "to": "D5-6"
    }
   ]
  },
  {
   "id": "D5-6",
   "x": 5,
   "y": 6,
   "biome": "shadow_deep_forest",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 03 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D5-5"
    },
    {
     "dir": "south",
     "to": "D5-7"
    },
    {
     "dir": "west",
     "to": "D4-6"
    },
    {
     "dir": "east",
     "to": "D6-6"
    }
   ]
  },
  {
   "id": "D6-6",
   "x": 6,
   "y": 6,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 35 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D6-5"
    },
    {
     "dir": "south",
     "to": "D6-7"
    },
    {
     "dir": "west",
     "to": "D5-6"
    },
    {
     "dir": "east",
     "to": "D7-6"
    }
   ]
  },
  {
   "id": "D7-6",
   "x": 7,
   "y": 6,
   "biome": "shadow_desert",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D7-5"
    },
    {
     "dir": "south",
     "to": "D7-7"
    },
    {
     "dir": "west",
     "to": "D6-6"
    },
    {
     "dir": "east",
     "to": "D8-6"
    }
   ]
  },
  {
   "id": "D8-6",
   "x": 8,
   "y": 6,
   "biome": "shadow_desert",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 14 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D8-5"
    },
    {
     "dir": "south",
     "to": "D8-7"
    },
    {
     "dir": "west",
     "to": "D7-6"
    },
    {
     "dir": "east",
     "to": "D9-6"
    }
   ]
  },
  {
   "id": "D9-6",
   "x": 9,
   "y": 6,
   "biome": "shadow_desert",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 14 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D9-5"
    },
    {
     "dir": "south",
     "to": "D9-7"
    },
    {
     "dir": "west",
     "to": "D8-6"
    }
   ]
  },
  {
   "id": "D0-7",
   "x": 0,
   "y": 7,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_evil_boss_castle",
    "name": "Shadow Evil Boss Castle 05 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D0-6"
    },
    {
     "dir": "south",
     "to": "D0-8"
    },
    {
     "dir": "east",
     "to": "D1-7"
    }
   ]
  },
  {
   "id": "D1-7",
   "x": 1,
   "y": 7,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 02 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D1-6"
    },
    {
     "dir": "south",
     "to": "D1-8"
    },
    {
     "dir": "west",
     "to": "D0-7"
    },
    {
     "dir": "east",
     "to": "D2-7"
    }
   ]
  },
  {
   "id": "D2-7",
   "x": 2,
   "y": 7,
   "biome": "shadow_forest",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D2-6"
    },
    {
     "dir": "south",
     "to": "D2-8"
    },
    {
     "dir": "west",
     "to": "D1-7"
    },
    {
     "dir": "east",
     "to": "D3-7"
    }
   ]
  },
  {
   "id": "D3-7",
   "x": 3,
   "y": 7,
   "biome": "shadow_deep_forest",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 08 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D3-6"
    },
    {
     "dir": "south",
     "to": "D3-8"
    },
    {
     "dir": "west",
     "to": "D2-7"
    },
    {
     "dir": "east",
     "to": "D4-7"
    }
   ]
  },
  {
   "id": "D4-7",
   "x": 4,
   "y": 7,
   "biome": "shadow_forest_encampment",
   "poi": {
    "type": "shadow_starting_village",
    "name": "Shadow Forest Encampment"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D4-6"
    },
    {
     "dir": "south",
     "to": "D4-8"
    },
    {
     "dir": "west",
     "to": "D3-7"
    },
    {
     "dir": "east",
     "to": "D5-7"
    }
   ]
  },
  {
   "id": "D5-7",
   "x": 5,
   "y": 7,
   "biome": "shadow_path",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D5-6"
    },
    {
     "dir": "south",
     "to": "D5-8"
    },
    {
     "dir": "west",
     "to": "D4-7"
    },
    {
     "dir": "east",
     "to": "D6-7"
    }
   ]
  },
  {
   "id": "D6-7",
   "x": 6,
   "y": 7,
   "biome": "shadow_path",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D6-6"
    },
    {
     "dir": "south",
     "to": "D6-8"
    },
    {
     "dir": "west",
     "to": "D5-7"
    },
    {
     "dir": "east",
     "to": "D7-7"
    }
   ]
  },
  {
   "id": "D7-7",
   "x": 7,
   "y": 7,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 05 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D7-6"
    },
    {
     "dir": "south",
     "to": "D7-8"
    },
    {
     "dir": "west",
     "to": "D6-7"
    },
    {
     "dir": "east",
     "to": "D8-7"
    }
   ]
  },
  {
   "id": "D8-7",
   "x": 8,
   "y": 7,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 32 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D8-6"
    },
    {
     "dir": "south",
     "to": "D8-8"
    },
    {
     "dir": "west",
     "to": "D7-7"
    },
    {
     "dir": "east",
     "to": "D9-7"
    }
   ]
  },
  {
   "id": "D9-7",
   "x": 9,
   "y": 7,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_evil_boss_castle",
    "name": "Shadow Evil Boss Castle 08 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D9-6"
    },
    {
     "dir": "south",
     "to": "D9-8"
    },
    {
     "dir": "west",
     "to": "D8-7"
    }
   ]
  },
  {
   "id": "D0-8",
   "x": 0,
   "y": 8,
   "biome": "shadow_swamp",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D0-7"
    },
    {
     "dir": "south",
     "to": "D0-9"
    },
    {
     "dir": "east",
     "to": "D1-8"
    }
   ]
  },
  {
   "id": "D1-8",
   "x": 1,
   "y": 8,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 17 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D1-7"
    },
    {
     "dir": "south",
     "to": "D1-9"
    },
    {
     "dir": "west",
     "to": "D0-8"
    },
    {
     "dir": "east",
     "to": "D2-8"
    }
   ]
  },
  {
   "id": "D2-8",
   "x": 2,
   "y": 8,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 12 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D2-7"
    },
    {
     "dir": "south",
     "to": "D2-9"
    },
    {
     "dir": "west",
     "to": "D1-8"
    },
    {
     "dir": "east",
     "to": "D3-8"
    }
   ]
  },
  {
   "id": "D3-8",
   "x": 3,
   "y": 8,
   "biome": "shadow_deep_forest",
   "poi": {
    "type": "shadow_evil_boss_castle",
    "name": "Shadow Evil Boss Castle 02 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D3-7"
    },
    {
     "dir": "south",
     "to": "D3-9"
    },
    {
     "dir": "west",
     "to": "D2-8"
    },
    {
     "dir": "east",
     "to": "D4-8"
    }
   ]
  },
  {
   "id": "D4-8",
   "x": 4,
   "y": 8,
   "biome": "shadow_deep_forest",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 42 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D4-7"
    },
    {
     "dir": "south",
     "to": "D4-9"
    },
    {
     "dir": "west",
     "to": "D3-8"
    },
    {
     "dir": "east",
     "to": "D5-8"
    }
   ]
  },
  {
   "id": "D5-8",
   "x": 5,
   "y": 8,
   "biome": "shadow_deep_forest",
   "poi": {
    "type": "shadow_evil_boss_castle",
    "name": "Shadow Evil Boss Castle 07 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D5-7"
    },
    {
     "dir": "south",
     "to": "D5-9"
    },
    {
     "dir": "west",
     "to": "D4-8"
    },
    {
     "dir": "east",
     "to": "D6-8"
    }
   ]
  },
  {
   "id": "D6-8",
   "x": 6,
   "y": 8,
   "biome": "shadow_plains",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D6-7"
    },
    {
     "dir": "south",
     "to": "D6-9"
    },
    {
     "dir": "west",
     "to": "D5-8"
    },
    {
     "dir": "east",
     "to": "D7-8"
    }
   ]
  },
  {
   "id": "D7-8",
   "x": 7,
   "y": 8,
   "biome": "shadow_swamp",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D7-7"
    },
    {
     "dir": "south",
     "to": "D7-9"
    },
    {
     "dir": "west",
     "to": "D6-8"
    },
    {
     "dir": "east",
     "to": "D8-8"
    }
   ]
  },
  {
   "id": "D8-8",
   "x": 8,
   "y": 8,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 19 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D8-7"
    },
    {
     "dir": "south",
     "to": "D8-9"
    },
    {
     "dir": "west",
     "to": "D7-8"
    },
    {
     "dir": "east",
     "to": "D9-8"
    }
   ]
  },
  {
   "id": "D9-8",
   "x": 9,
   "y": 8,
   "biome": "shadow_swamp",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D9-7"
    },
    {
     "dir": "south",
     "to": "D9-9"
    },
    {
     "dir": "west",
     "to": "D8-8"
    }
   ]
  },
  {
   "id": "D0-9",
   "x": 0,
   "y": 9,
   "biome": "shadow_swamp",
   "poi": null,
   "connections": [
    {
     "dir": "north",
     "to": "D0-8"
    },
    {
     "dir": "east",
     "to": "D1-9"
    }
   ]
  },
  {
   "id": "D1-9",
   "x": 1,
   "y": 9,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 16 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D1-8"
    },
    {
     "dir": "west",
     "to": "D0-9"
    },
    {
     "dir": "east",
     "to": "D2-9"
    }
   ]
  },
  {
   "id": "D2-9",
   "x": 2,
   "y": 9,
   "biome": "shadow_forest",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 01 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D2-8"
    },
    {
     "dir": "west",
     "to": "D1-9"
    },
    {
     "dir": "east",
     "to": "D3-9"
    }
   ]
  },
  {
   "id": "D3-9",
   "x": 3,
   "y": 9,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 03 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D3-8"
    },
    {
     "dir": "west",
     "to": "D2-9"
    },
    {
     "dir": "east",
     "to": "D4-9"
    }
   ]
  },
  {
   "id": "D4-9",
   "x": 4,
   "y": 9,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 36 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D4-8"
    },
    {
     "dir": "west",
     "to": "D3-9"
    },
    {
     "dir": "east",
     "to": "D5-9"
    }
   ]
  },
  {
   "id": "D5-9",
   "x": 5,
   "y": 9,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 20 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D5-8"
    },
    {
     "dir": "west",
     "to": "D4-9"
    },
    {
     "dir": "east",
     "to": "D6-9"
    }
   ]
  },
  {
   "id": "D6-9",
   "x": 6,
   "y": 9,
   "biome": "shadow_plains",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 04 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D6-8"
    },
    {
     "dir": "west",
     "to": "D5-9"
    },
    {
     "dir": "east",
     "to": "D7-9"
    }
   ]
  },
  {
   "id": "D7-9",
   "x": 7,
   "y": 9,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 21 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D7-8"
    },
    {
     "dir": "west",
     "to": "D6-9"
    },
    {
     "dir": "east",
     "to": "D8-9"
    }
   ]
  },
  {
   "id": "D8-9",
   "x": 8,
   "y": 9,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_village",
    "name": "Shadow Village 10 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D8-8"
    },
    {
     "dir": "west",
     "to": "D7-9"
    },
    {
     "dir": "east",
     "to": "D9-9"
    }
   ]
  },
  {
   "id": "D9-9",
   "x": 9,
   "y": 9,
   "biome": "shadow_swamp",
   "poi": {
    "type": "shadow_dungeon",
    "name": "Shadow Dungeon 40 (draft name)"
   },
   "connections": [
    {
     "dir": "north",
     "to": "D9-8"
    },
    {
     "dir": "west",
     "to": "D8-9"
    }
   ]
  }
 ],
 "counts": {
  "light": 100,
  "dark": 100,
  "dungeons": 50,
  "villages": 20,
  "evil_boss_castles": 8
 }
};
