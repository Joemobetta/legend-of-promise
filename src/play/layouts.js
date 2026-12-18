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
  // DRAFT pass 12 (Hour 4): marketFront (14,10) sat in a blocked tile (only a 2-cell spot in range) and
  // forgeFront (20,8) sat inside the forge roof tiles (no reachable cell within 68px at all). Both moved
  // to the walkable ground in front of the stalls.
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
