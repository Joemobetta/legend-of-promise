// DRAFT layouts from Navi's feed bundle 2026-12-17 08:46 UTC (nothing final).
// Tile grids: '1' = solid, '0' = walkable, '2' = door trigger (house only).

// Player house interior: 12x10 tiles of 32px.
export const HOUSE_TILE = 32;
export const HOUSE_GRID = [
  '111111111111',
  '110100000011',
  '100000000001',
  '100001010011',
  '100000000001',
  '100000001001',
  '100000000001',
  '100000000001',
  '100000000001',
  '111112211111',
];

export const HOUSE_SPAWN = { x: 5 * 32 + 16, y: 7 * 32 + 16, facing: 'up' }; // tile (5,7)
export const HOUSE_EXIT_TILES = [5, 6]; // row 9, columns 5 and 6

// Bridge town exterior: 28x21 tiles of 64px (1792x1344 image).
export const TOWN_TILE = 64;
export const TOWN_GRID = [
  '1111111111111001111111111111',
  '1111111111000000111111111111',
  '1111111111000000111111111111',
  '1111111111000000111111111111',
  '1111111111000000111111111111',
  '1111111111000000111111111111',
  '1111111111000000111111111111',
  '1000000000001111110001110001',
  '1000000000001111110000000001',
  '1000000000001111111111000001',
  '1000000000000000011111000001',
  '1000000000011110011111000001',
  '1000000000011110000000000001',
  '1000111000011110000000000001',
  '1000111000000001111111000001',
  '1000111000000001111111000001',
  '1000000000000001111111000001',
  '1000001110000001111111000001',
  '1000001110000001111111000001',
  '1000000000000000000000000001',
  '1111111111111111111111111111',
];

const tileCenter = (tx, ty, size) => ({ x: tx * size + size / 2, y: ty * size + size / 2 });

// Points from the bundle, converted to world pixels.
export const TOWN_POINTS = {
  northExit: tileCenter(13, 0, 64),
  houseDoor: tileCenter(7, 7, 64),
  // DRAFT pass 12 (Hour 4): old marketFront (14,10) and forgeFront (20,8) only had small reachable
  // strips in prompt range (a 2px flood fill: forgeFront nearest reachable point 18px away through a
  // narrow seam, marketFront 50px away). Both moved to the open ground in front of the stalls.
  marketFront: tileCenter(15, 10, 64),
  potionFront: tileCenter(19, 12, 64),
  forgeFront: tileCenter(22, 10, 64),
  wellFront: tileCenter(12, 14, 64),
  campfire: tileCenter(7, 16, 64),
  depthsGate: tileCenter(17, 19, 64),
};

// NPC sprite slots from the bundle (placeholder names, real sprites).
export const TOWN_NPC = {
  produce: { x: 14 * 64 + 32, y: 6 * 64 + 32, interact: TOWN_POINTS.marketFront, label: 'Produce Seller' },
  potion: { x: 19 * 64 + 32, y: 8 * 64 + 32, interact: TOWN_POINTS.potionFront, label: 'Potion Seller' },
  smith: { x: 22 * 64 + 32, y: 7 * 64 + 32, interact: TOWN_POINTS.forgeFront, label: 'Blacksmith' },
};

// DRAFT pass 12: one owner for the town's painted blocks, vendor draw positions and walk collision
// (shared by the game and the reach guard test). The well roof sits in open grid row 10 and the
// stall/forge roofs sit on open tiles, so they are blocked explicitly.
export const TOWN_WELL_BLOCK = { x: 704, y: 640, w: 256, h: 256 };
export const TOWN_STALL_BLOCKS = [
  { x: 864, y: 352, w: 128, h: 128 }, // produce stall roof (tile 14,6)
  { x: 1184, y: 480, w: 128, h: 128 }, // potion stall roof (tile 19,8)
  { x: 1376, y: 416, w: 128, h: 128 }, // blacksmith forge roof (tile 22,7)
];
// Vendors stand on the ground in front of the stalls, not on the painted awnings.
export const TOWN_VENDOR_POS = {
  produce: { x: 1000, y: 720 },
  potion: { x: 1260, y: 780 },
  smith: { x: 1440, y: 608 }, // DRAFT pass 12: was (1312, 560), on a blocked tile
};

// Town walk collision for the hero's 36x24 feet box (same rule home-base.js used before pass 12).
export function townSolidAt(x, y) {
  const rx = 18;
  const ry = 12;
  for (const [dx, dy] of [[-rx, -ry], [rx, -ry], [-rx, ry], [rx, ry], [0, 0], [0, -ry], [0, ry], [-rx, 0], [rx, 0]]) {
    const gx = x + dx;
    const gy = y + dy;
    const col = Math.floor(gx / TOWN_TILE);
    const row = Math.floor(gy / TOWN_TILE);
    if (row < 0 || row >= TOWN_GRID.length || col < 0 || col >= TOWN_GRID[0].length || TOWN_GRID[row][col] === '1') return true;
  }
  for (const b of [TOWN_WELL_BLOCK, ...TOWN_STALL_BLOCKS]) {
    if (x + rx > b.x && x - rx < b.x + b.w && y + ry > b.y && y - ry < b.y + b.h) return true;
  }
  return false;
}
