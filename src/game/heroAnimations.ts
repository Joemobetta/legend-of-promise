/**
 * Hero animation manifest, GBA field standard.
 *
 * Sheets are grids of square cells: 32x32 px for the field, 64x64 px for
 * battle. Feet soles end on pixel row 29 of a 32 px cell (baseline line y=30)
 * and the body centre is x=16; battle doubles both (row 59, line y=60, x=32).
 *
 * Corrected walk/idle sheets (`*-walk`): 6 columns x 6 rows of 32 px.
 * Rows: S, SE, E, NE, N, W. Idle is column 1 of each row; walk is columns
 * 0-5 at 10 fps (~100 ms/frame). SW and NW mirror SE and NE.
 *
 * The earlier 4-row sheets (`*-anim`) stay as placeholders: 6 columns x 4
 * rows, rows DOWN, UP, LEFT, RIGHT, idle = column 0, walk = columns 0-5.
 * Movement clips fall back to them while the corrected walk sheet is missing.
 *
 * `draft-*` sheets are Navi's 32 px test conversions of the pose libraries
 * and stay under "Draft test clips" for pose reference only.
 */

export type HeroHood = 'down' | 'up';
export type DrawnFacing = 'S' | 'SE' | 'E' | 'NE' | 'N';
export type Facing = DrawnFacing | 'SW' | 'W' | 'NW';
export type HeroGroup = 'Move' | 'Action' | 'Battle' | 'Draft';
export type MoveKind = 'idle' | 'walk' | 'run';

export interface HeroSheet {
  /** File inside public/assets/hero/. */
  file: string;
  hood: HeroHood;
  /** Cell size in pixels. Sheets are square cells. */
  cell: number;
  columns: number;
  rows: number;
  /** Boot-sole baseline inside a cell, in pixels from the cell top. */
  anchorY: number;
  /** Body centre line inside a cell, in pixels from the cell left. */
  anchorX: number;
  /** True for Navi's 32 px pose-test conversions, not the walk/idle sheets. */
  draft: boolean;
}

export interface HeroCell {
  row: number;
  col: number;
}

/** Where a clip reads its frames from: a sheet, a row, or explicit cells. */
export interface ClipPlacement {
  sheet: string;
  /** Row in the sheet when the clip is a single row of consecutive frames. */
  row?: number;
  /** Explicit cells, used when a clip is not a full row. */
  cells?: readonly HeroCell[];
  /** Draw the cell mirrored left-to-right. */
  flip?: boolean;
}

export interface HeroClip extends ClipPlacement {
  id: string;
  label: string;
  group: HeroGroup;
  hood: HeroHood;
  frames: number;
  fps: number;
  loop: boolean;
  /** Set for movement clips and draft clips. */
  facing?: Facing;
  /** Movement kind, so the preview can re-target a facing change. */
  moveKind?: MoveKind;
  /** Placement used while `sheet` has not arrived yet (placeholder sheet). */
  fallback?: ClipPlacement;
}

/** Pick the clip's own sheet when loaded, else its placeholder fallback. */
export function resolveClipPlacement(
  clip: HeroClip,
  hasSheet: (sheetId: string) => boolean,
): ClipPlacement {
  if (hasSheet(clip.sheet)) {
    return { sheet: clip.sheet, row: clip.row, cells: clip.cells, flip: clip.flip };
  }
  if (clip.fallback && hasSheet(clip.fallback.sheet)) {
    return clip.fallback;
  }
  return { sheet: clip.sheet, row: clip.row, cells: clip.cells, flip: clip.flip };
}

export const FACINGS: readonly Facing[] = ['S', 'SE', 'E', 'NE', 'N', 'NW', 'W', 'SW'];
export const DRAWN_FACINGS: readonly DrawnFacing[] = ['S', 'SE', 'E', 'NE', 'N'];

export const FACING_MIRROR: Record<Facing, { drawn: DrawnFacing; flip: boolean }> = {
  S: { drawn: 'S', flip: false },
  SE: { drawn: 'SE', flip: false },
  E: { drawn: 'E', flip: false },
  NE: { drawn: 'NE', flip: false },
  N: { drawn: 'N', flip: false },
  SW: { drawn: 'SE', flip: true },
  W: { drawn: 'E', flip: true },
  NW: { drawn: 'NE', flip: true },
};

export const FACING_LABELS: Record<Facing, string> = {
  S: 'S · down',
  SE: 'SE (uses right row)',
  E: 'E · right',
  NE: 'NE (uses right row)',
  N: 'N · up',
  NW: 'NW (uses left row)',
  W: 'W · left',
  SW: 'SW (uses left row)',
};

/** Row inside the placeholder `*-anim` sheets (DOWN, UP, LEFT, RIGHT). */
const ANIM_ROW: Record<Facing, number> = {
  S: 0,
  N: 1,
  W: 2,
  SW: 2,
  NW: 2,
  E: 3,
  SE: 3,
  NE: 3,
};

/** Target row order for the corrected 6-row sheets: S, SE, E, NE, N, W. */
const SIX_ROW_MAP: Record<Facing, { row: number; flip: boolean }> = {
  S: { row: 0, flip: false },
  SE: { row: 1, flip: false },
  E: { row: 2, flip: false },
  NE: { row: 3, flip: false },
  N: { row: 4, flip: false },
  W: { row: 5, flip: false },
  SW: { row: 1, flip: true },
  NW: { row: 3, flip: true },
};

const FIELD_CELL = 32;
const FIELD_ANCHOR_X = 16;
const FIELD_ANCHOR_Y = 30;
const BATTLE_CELL = 64;
const BATTLE_ANCHOR_X = 32;
const BATTLE_ANCHOR_Y = 60;

export const PIXEL_SCALE = 8;

function fieldSheet(
  file: string,
  hood: HeroHood,
  columns: number,
  rows: number,
  draft = false,
): HeroSheet {
  return {
    file,
    hood,
    cell: FIELD_CELL,
    columns,
    rows,
    anchorX: FIELD_ANCHOR_X,
    anchorY: FIELD_ANCHOR_Y,
    draft,
  };
}

function battleSheet(file: string, hood: HeroHood): HeroSheet {
  return {
    file,
    hood,
    cell: BATTLE_CELL,
    columns: 6,
    rows: 2,
    anchorX: BATTLE_ANCHOR_X,
    anchorY: BATTLE_ANCHOR_Y,
    draft: false,
  };
}

export const HERO_SHEETS: Record<string, HeroSheet> = {
  'down-walk': fieldSheet('lop-hero-hood-down-walk.png', 'down', 6, 6),
  'up-walk': fieldSheet('lop-hero-hood-up-walk.png', 'up', 6, 6),
  'down-anim': fieldSheet('legend-of-promise-hero-hood-down-anim-gba32.png', 'down', 6, 4),
  'up-anim': fieldSheet('legend-of-promise-hero-hood-up-anim-gba32.png', 'up', 6, 4),
  'down-run': fieldSheet('lop-hero-hood-down-run.png', 'down', 6, 6),
  'up-run': fieldSheet('lop-hero-hood-up-run.png', 'up', 6, 6),
  'down-actions': fieldSheet('lop-hero-hood-down-actions.png', 'down', 6, 6),
  'up-actions': fieldSheet('lop-hero-hood-up-actions.png', 'up', 6, 6),
  'down-battle': battleSheet('lop-hero-hood-down-battle.png', 'down'),
  'up-battle': battleSheet('lop-hero-hood-up-battle.png', 'up'),
  'draft-down': fieldSheet('legend-of-promise-hero-hood-down-gba32.png', 'down', 4, 4, true),
  'draft-up': fieldSheet('legend-of-promise-hero-hood-up-gba32.png', 'up', 4, 3, true),
};

export const FINAL_SHEET_ORDER = [
  'down-walk',
  'down-run',
  'down-actions',
  'down-battle',
  'up-walk',
  'up-run',
  'up-actions',
  'up-battle',
] as const;

export const PLACEHOLDER_SHEET_ORDER = ['down-anim', 'up-anim'] as const;

export const DRAFT_SHEET_ORDER = ['draft-down', 'draft-up'] as const;

const ACTION_DEFS: ReadonlyArray<{ id: string; label: string; fps: number }> = [
  { id: 'attack', label: 'Attack', fps: 10 },
  { id: 'cast', label: 'Cast / Listen', fps: 8 },
  { id: 'interact', label: 'Interact', fps: 8 },
  { id: 'hurt', label: 'Hurt', fps: 12 },
  { id: 'victory', label: 'Victory', fps: 8 },
  { id: 'defeat', label: 'Defeat', fps: 7 },
];

const BATTLE_ROWS: ReadonlyArray<{ id: string; label: string; row: number }> = [
  { id: 'front', label: 'Battle front', row: 0 },
  { id: 'back', label: 'Battle back', row: 1 },
];

function moveClips(hood: HeroHood): HeroClip[] {
  const clips: HeroClip[] = [];
  for (const facing of FACINGS) {
    const sixRow = SIX_ROW_MAP[facing];
    const placeholderRow = ANIM_ROW[facing];

    // Idle is column 1 of the corrected 6-row walk sheet: a one-frame hold.
    // The placeholder 4-row sheet keeps its idle at column 0.
    clips.push({
      id: `${hood}-idle-${facing}`,
      label: `Idle ${FACING_LABELS[facing]}`,
      group: 'Move',
      hood,
      sheet: `${hood}-walk`,
      frames: 1,
      fps: 4,
      loop: true,
      facing,
      cells: [{ row: sixRow.row, col: 1 }],
      flip: sixRow.flip,
      fallback: {
        sheet: `${hood}-anim`,
        cells: [{ row: placeholderRow, col: 0 }],
        flip: false,
      },
      moveKind: 'idle',
    });

    // Walk is columns 0-5 of the corrected 6-row sheet at 10 fps.
    clips.push({
      id: `${hood}-walk-${facing}`,
      label: `Walk ${FACING_LABELS[facing]}`,
      group: 'Move',
      hood,
      sheet: `${hood}-walk`,
      frames: 6,
      fps: 10,
      loop: true,
      facing,
      row: sixRow.row,
      flip: sixRow.flip,
      fallback: {
        sheet: `${hood}-anim`,
        row: placeholderRow,
        flip: false,
      },
      moveKind: 'walk',
    });

    // Run uses the corrected 6-row sheet (S, SE, E, NE, N, W); SW/NW mirror.
    clips.push({
      id: `${hood}-run-${facing}`,
      label: `Run ${FACING_LABELS[facing]}`,
      group: 'Move',
      hood,
      sheet: `${hood}-run`,
      frames: 6,
      fps: 15,
      loop: true,
      facing,
      row: sixRow.row,
      flip: sixRow.flip,
      moveKind: 'run',
    });
  }
  return clips;
}

function actionClips(hood: HeroHood): HeroClip[] {
  return ACTION_DEFS.map((def, row) => ({
    id: `${hood}-${def.id}`,
    label: def.label,
    group: 'Action',
    hood,
    sheet: `${hood}-actions`,
    frames: 6,
    fps: def.fps,
    loop: false,
    facing: 'S',
    row,
  }));
}

function battleClips(hood: HeroHood): HeroClip[] {
  return BATTLE_ROWS.map((def) => ({
    id: `${hood}-battle-${def.id}`,
    label: def.label,
    group: 'Battle',
    hood,
    sheet: `${hood}-battle`,
    frames: 6,
    fps: 8,
    loop: true,
    facing: 'S',
    row: def.row,
    flip: false,
  }));
}

function draftClips(hood: HeroHood): HeroClip[] {
  const sheet = `draft-${hood}`;
  const make = (
    id: string,
    label: string,
    cells: readonly HeroCell[],
    fps: number,
    facing: Facing,
  ): HeroClip => ({
    id: `draft-${hood}-${id}`,
    label: `Draft · ${label}`,
    group: 'Draft',
    hood,
    sheet,
    frames: cells.length,
    fps,
    loop: true,
    facing,
    cells,
    flip: false,
  });

  if (hood === 'down') {
    return [
      make('idle-front', 'front idle (1 pose)', [{ row: 0, col: 0 }], 4, 'S'),
      make('idle-back', 'back idle (1 pose)', [{ row: 1, col: 0 }], 4, 'N'),
      make('idle-side', 'side idle (1 pose)', [{ row: 2, col: 0 }], 4, 'W'),
      make(
        'walk-side-right',
        'side walk right (6 poses)',
        [
          { row: 0, col: 2 },
          { row: 0, col: 3 },
          { row: 2, col: 2 },
          { row: 2, col: 3 },
          { row: 3, col: 1 },
          { row: 3, col: 2 },
        ],
        10,
        'E',
      ),
      make('walk-side-left', 'side walk left (1 pose)', [{ row: 2, col: 1 }], 10, 'W'),
      make(
        'walk-back',
        'back walk (4 poses)',
        [
          { row: 1, col: 0 },
          { row: 1, col: 1 },
          { row: 1, col: 2 },
          { row: 1, col: 3 },
        ],
        10,
        'N',
      ),
    ];
  }

  return [
    make(
      'idle-front',
      'front idle (4 frames)',
      [
        { row: 0, col: 0 },
        { row: 0, col: 1 },
        { row: 0, col: 2 },
        { row: 0, col: 3 },
      ],
      4,
      'S',
    ),
    make('idle-side', 'side idle (1 pose)', [{ row: 2, col: 0 }], 4, 'W'),
    make(
      'walk-back',
      'back walk (4 poses)',
      [
        { row: 1, col: 0 },
        { row: 1, col: 1 },
        { row: 1, col: 2 },
        { row: 1, col: 3 },
      ],
      10,
      'N',
    ),
    make('walk-side-left', 'side walk left (1 pose)', [{ row: 2, col: 1 }], 10, 'W'),
    make(
      'walk-side-right',
      'side walk right (2 poses)',
      [
        { row: 2, col: 2 },
        { row: 2, col: 3 },
      ],
      10,
      'E',
    ),
  ];
}

export const HERO_CLIPS: HeroClip[] = [
  ...(['down', 'up'] as const).flatMap((hood) => [
    ...moveClips(hood),
    ...actionClips(hood),
    ...battleClips(hood),
  ]),
];

export const DRAFT_CLIPS: HeroClip[] = [
  ...draftClips('down'),
  ...draftClips('up'),
];

/** Final clips for a hood. Movement clips are filtered to one facing. */
export function heroClipsFor(hood: HeroHood, facing: Facing): HeroClip[] {
  return HERO_CLIPS.filter(
    (clip) => clip.hood === hood && (clip.group !== 'Move' || clip.facing === facing),
  );
}

export function draftClipsFor(hood: HeroHood): HeroClip[] {
  return DRAFT_CLIPS.filter((clip) => clip.hood === hood);
}

export function findHeroClip(id: string): HeroClip | undefined {
  return HERO_CLIPS.find((clip) => clip.id === id) ?? DRAFT_CLIPS.find((clip) => clip.id === id);
}

export function moveClipId(hood: HeroHood, kind: MoveKind, facing: Facing): string {
  return `${hood}-${kind}-${facing}`;
}

export function firstDraftClip(hood: HeroHood): HeroClip | undefined {
  return draftClipsFor(hood)[0];
}

export function firstFinalClip(hood: HeroHood, facing: Facing): HeroClip | undefined {
  return heroClipsFor(hood, facing)[0];
}
