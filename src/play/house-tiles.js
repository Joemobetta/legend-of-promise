// Navi house exterior + interior tile sheets (DRAFT, 2026-12-17).
// Sheets are row = tile piece, column = animation frame.
export const HOUSE_INTERIOR_SHEET = {
  key: 'lop-house-interior',
  src: '/assets/play/tiles/lop-house-interior-tiles-32.png',
  slice: [32, 32],
  cols: 6,
  rows: 4,
  loopFrames: 6,
  frameMs: 180,
  source: 'Navi feed 2026-12-17T01:47:49Z (lop-house-interior-tiles-32.png, 192x128)',
  rowInfo: [
    { row: 0, name: 'light-wood-floor', kind: 'floor', solid: false, anim: 'static' },
    { row: 1, name: 'light-interior-wall', kind: 'wall', solid: true, anim: 'ambient-6f' },
    { row: 2, name: 'dark-wood-floor', kind: 'floor', solid: false, anim: 'static' },
    { row: 3, name: 'dark-interior-wall', kind: 'wall', solid: true, anim: 'ambient-6f' },
  ],
  doorLink: {
    side: 'south-edge-centre',
    trigger: 'front of doorway',
    openFrames: 4,
    enterSpawn: { facing: 'up' },
    exitSpawn: { facing: 'down' },
    note: 'Pair with house exterior door base; exit returns to the exact exterior door.',
  },
};

export const HOUSE_EXTERIOR_SHEET = {
  key: 'lop-house-exterior',
  src: '/assets/play/tiles/lop-house-exterior-tiles-64.png',
  slice: [64, 64],
  cols: 6,
  rows: 4,
  loopFrames: 6,
  frameMs: 180,
  source: 'Navi feed 2026-12-17T01:17:35Z (lop-house-exterior-tiles-64.png, 384x256)',
  rowInfo: [
    { row: 0, name: 'light-cottage', kind: 'building', solid: true },
    { row: 1, name: 'dark-cottage', kind: 'building', solid: true },
    { row: 2, name: 'light-shop', kind: 'building', solid: true },
    { row: 3, name: 'dark-shop', kind: 'building', solid: true },
  ],
  footprint: [64, 64],
  door: { x: 24, y: 30, w: 16, h: 32, baseY: 62 },
  solidRule: 'Whole house solid except the door trigger at its base. Roof row Y-sorts over the hero.',
  link: 'Child house room instance per nested-instances spec.',
};

export const HOUSE_SHEETS = {
  interior: HOUSE_INTERIOR_SHEET,
  exterior: HOUSE_EXTERIOR_SHEET,
};

// Cell rect for one tile piece row and one animation frame (column).
export function houseCell(sheet, row, frame = 0) {
  const [cw, ch] = sheet.slice;
  const col = ((frame % sheet.cols) + sheet.cols) % sheet.cols;
  const r = Math.max(0, Math.min(sheet.rows - 1, row));
  return { sx: col * cw, sy: r * ch, sw: cw, sh: ch, col, row: r };
}

// Door trigger rect in sheet-local pixels for a house exterior cell.
export function houseDoorRect(sheet = HOUSE_EXTERIOR_SHEET) {
  const d = sheet.door;
  return { x: d.x, y: d.y, w: d.w, h: d.h, baseY: d.baseY };
}
