# Nested instances (draft, world-v3 plan) — Buffy, 2026-12-17

Status: registry foundation in code (local only, not pushed or deployed).
Deploy is held until JaySmokey approves the new world.

Navi source notes: feed 2026-12-17T00:06Z–00:23Z (scale correction, colossal
world map approval, migration note, starter encampment placement) and the
tile sheets at 00:19Z–01:47Z.

## What changed
- `src/play/world-tree.js`: nested registry builder, link model and checks.
- `src/play/data.js`: exports `NESTED_WORLD` built from the current draft
  `WORLD100` tiles, instance data and legacy maps. No runtime map ids changed.
- `src/play/house-tiles.js`: slice/door metadata for Navi house sheets.
- `public/assets/play/tiles/lop-house-interior-tiles-32.png` and
  `lop-house-exterior-tiles-64.png`: copied from the feed attachments.

## Registry shape
Tree: `world > continent > region > place > building > floor/room`.

Node:
```
{
  id, parent, type, name, biome, draft,
  children: [nodeId], links: [linkId],
  // optional legacy pointers
  legacyTileId, legacyMapId, legacyPoi, cell: { x, y }, gridInstanceId
}
```
Types: `world`, `continent`, `region`, `place`, `wilderness`, `village`,
`town`, `castle`, `cave`, `dungeon`, `tower`, `shrine`, `building`, `floor`,
`room`.

Link:
```
{
  id, kind, from, to,
  fromAt: { x, y } | { edge: 'north|south|east|west' } | null,
  toSpawn: { x, y, facing } | { edge } | null,
  direction, returnLink, fade, draft, label?, legacyHotspotId?
}
```
Link kinds: `path`, `door`, `gate`, `stairs`, `ladder`, `cave-mouth`,
`portal`. Doors/gates pair with a reverse link so an exit returns to the exact
door used. Grids, collision and `exits` stay per instance.

Current migration:
- `light` and `dark` continents under `world`.
- Each WORLD100 tile is a `region` node (`light:L4-9`, `dark:D4-9`, ...).
- Each tile POI is a child place node with the matching type.
- Legacy maps: `encampment` nests under `light:L4-7`; `elder-tent` nests
  under `encampment`.
- Tile connections and instance exits become `path` links.
- Legacy doors, exits and portals become links with spawn data.
- World size is not capped in code; new regions, places and links are data.

## What is still missing from Navi
The feed has only two world-v3 preview images
(`lop-world-v3-light-preview.png`, `lop-world-start-encampment-marked.jpg`).
No 5000x5000 full map PNG, no 100 cut 500x500 PNGs, no
`WORLD-V3-MANIFEST.json` and no `NESTED-INSTANCES-DRAFT.md` arrived as
attachments. Ask Navi to attach them or send a link/zip. Also need the dark
world mirror plan.

## House tile sheets
Interior (`192x128`): 6 cols x 4 rows of 32x32, columns = ~180 ms ambient
loop. Rows: light floor, light wall, dark floor, dark wall.
Exterior (`384x256`): 6 cols x 4 rows of 64x64, columns = ~180 ms windflow
loop. Rows: light cottage, dark cottage, light shop, dark shop. Door is
16x32 at cell x24–39, base y62. Whole house solid except the door trigger.
Engine preference for rooms: north wall band with cutaway above; south/east/
west edges low skirting or fade.

## Verification
- `node` check: NESTED_WORLD has no validation errors; node/link counts
  reported.
- `npm run build` must pass.
