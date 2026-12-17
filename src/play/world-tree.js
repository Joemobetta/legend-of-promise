// Nested instance registry (draft, Navi NESTED-INSTANCES / world-v3, 2026-12-17).
// Tree shape: world > continent > region > place > building > floor/room.
// The old flat WORLD100 tiles and legacy maps are re-parented into this tree
// without changing their grids, collision or runtime map ids.
// No hard cap on world size: new nodes and links are data, not code.

export const NODE_TYPES = [
  'world',
  'continent',
  'region',
  'place',
  'wilderness',
  'village',
  'town',
  'castle',
  'cave',
  'dungeon',
  'tower',
  'shrine',
  'building',
  'floor',
  'room',
];

export const LINK_KINDS = ['path', 'door', 'gate', 'stairs', 'ladder', 'cave-mouth', 'portal'];

function slug(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40) || 'node';
}

function placeType(poiType) {
  const t = String(poiType || '').replace(/^shadow_/, '').toLowerCase();
  if (t.includes('dungeon')) return 'dungeon';
  if (t.includes('castle')) return 'castle';
  if (t.includes('tower')) return 'tower';
  if (t.includes('shrine')) return 'shrine';
  if (t.includes('cave')) return 'cave';
  if (t.includes('village') || t.includes('town')) return 'village';
  return 'place';
}

// Stable node ids, e.g. 'world', 'light', 'light:L4-9', 'light:L4-9:place:...'.
export function tileNodeId(tileId) {
  return tileId.startsWith('D') ? `dark:${tileId}` : `light:${tileId}`;
}

export function buildNestedWorld({ lightTiles = [], darkTiles = [], instances = {}, maps = {} } = {}) {
  const nodes = {};
  const links = [];

  function addNode(node) {
    if (!node || !node.id) return null;
    if (nodes[node.id]) return nodes[node.id];
    nodes[node.id] = {
      id: node.id,
      parent: node.parent || null,
      type: node.type || 'place',
      name: node.name || node.id,
      biome: node.biome || null,
      draft: node.draft !== false,
      children: [],
      links: [],
      ...node,
    };
    nodes[node.id].children = Array.isArray(node.children) ? [...node.children] : [];
    nodes[node.id].links = Array.isArray(node.links) ? [...node.links] : [];
    const parent = nodes[node.id].parent ? nodes[node.id].parent : null;
    if (parent && parent !== node.id) addChild(parent, node.id);
    return nodes[node.id];
  }

  function addChild(parentId, childId) {
    const p = nodes[parentId];
    if (!p || !nodes[childId]) return;
    nodes[childId].parent = parentId;
    if (!p.children.includes(childId)) p.children.push(childId);
  }

  function addLink(link, fromId, toId, extra = {}) {
    if (!fromId || !toId) return null;
    if (!nodes[fromId] || !nodes[toId]) return null;
    const kind = LINK_KINDS.includes(link.kind) ? link.kind : 'path';
    const base = `${fromId}->${toId}:${kind}`;
    let id = link.id || base;
    let n = 1;
    while (links.some((l) => l.id === id)) id = `${base}:${n++}`;
    const entry = {
      id,
      kind,
      from: fromId,
      to: toId,
      fromAt: link.fromAt || link.at || null,
      toSpawn: link.toSpawn || link.spawn || null,
      direction: link.direction || link.dir || null,
      returnLink: link.returnLink || null,
      closeDoor: Boolean(link.closeDoor),
      legacyHotspotId: link.legacyHotspotId || null,
      fade: true,
      draft: true,
      ...extra,
    };
    links.push(entry);
    for (const side of [fromId, toId]) {
      if (!nodes[side].links.includes(id)) nodes[side].links.push(id);
    }
    return entry;
  }

  function linkIdFor(fromId, toId, kind) {
    return links.find((l) => l.from === fromId && l.to === toId && l.kind === kind)?.id || null;
  }

  // World -> continents.
  addNode({ id: 'world', parent: null, type: 'world', name: 'Legend of Promise World', draft: true });
  addNode({ id: 'light', parent: 'world', type: 'continent', name: 'Light World', biome: 'light', draft: true });
  addNode({ id: 'dark', parent: 'world', type: 'continent', name: 'Dark World', biome: 'shadow', draft: true });

  // Regions = the 500x500 (world-v3) / draft 48x36 tile nodes, 10x10 per continent.
  const tileNodes = {};
  for (const [continent, list] of [['light', lightTiles], ['dark', darkTiles]]) {
    for (const tile of list || []) {
      const nodeId = tileNodeId(tile.id);
      tileNodes[tile.id] = nodeId;
      addNode({
        id: nodeId,
        parent: continent,
        type: 'region',
        name: tile.poi?.name || `${tile.biome || 'region'} ${tile.id}`,
        biome: tile.biome || null,
        draft: true,
        legacyTileId: tile.id,
        cell: { x: tile.x, y: tile.y },
        gridInstanceId: instances[tile.id]?.id || null,
        children: [],
        links: [],
      });
      if (tile.poi) {
        const childId = `${nodeId}:${placeType(tile.poi.type)}:${slug(tile.poi.name)}`;
        addNode({
          id: childId,
          parent: nodeId,
          type: placeType(tile.poi.type),
          name: tile.poi.name,
          biome: tile.biome || null,
          draft: true,
          legacyPoi: tile.poi,
        });
      }
    }
  }

  // Legacy non-tile maps (encampment, elder-tent, NPC interiors) under their parent.
  const mapParent = {};
  for (const [mapId, map] of Object.entries(maps || {})) {
    if (!map) continue;
    if (map.tile && nodeIdForTileSafe(map.tile.id)) {
      mapParent[mapId] = nodeIdForTileSafe(map.tile.id);
    }
  }
  // Maps linked from another legacy map (doors, exits) nest under that map.
  for (const [mapId, map] of Object.entries(maps || {})) {
    if (mapId === 'encampment') {
      mapParent[mapId] = tileNodes['L4-7'] || 'light';
      continue;
    }
    if (mapParent[mapId] && !map.tile) continue;
    for (const hs of map.hotspots || []) {
      if (!hs || !hs.to || !maps[hs.to]) continue;
      if (maps[mapId]?.tile && hs.to !== mapId) {
        // Linked child map becomes a nested place under the source map's node.
        mapParent[hs.to] = mapParent[mapId] || (maps[mapId]?.tile ? tileNodes[maps[mapId].tile.id] : null) || mapId;
      }
    }
  }
  function nodeIdForTileSafe(tileId) {
    return tileNodes[tileId] || null;
  }
  for (const mapId of Object.keys(maps || {})) {
    if (mapId === 'encampment' || mapId === 'elder-tent') continue;
    const map = maps[mapId];
    if (!map) continue;
    if (map.tile) continue; // tile regions already exist
    if (!mapParent[mapId]) mapParent[mapId] = 'light';
    addNode({
      id: mapId,
      parent: mapParent[mapId],
      type: map.kind === 'interior' ? 'building' : 'place',
      name: map.name || mapId,
      biome: null,
      draft: true,
      legacyMapId: mapId,
    });
  }
  // Encampment replaces the L4-7 tile node as the start place; keep both nodes.
  if (maps.encampment) {
    addNode({
      id: 'encampment',
      parent: tileNodes['L4-7'] || 'light',
      type: 'village',
      name: maps.encampment.name || 'Forest Encampment',
      draft: true,
      legacyMapId: 'encampment',
    });
  }
  if (maps['elder-tent']) {
    addNode({
      id: 'elder-tent',
      parent: 'encampment',
      type: 'building',
      name: maps['elder-tent'].name || 'Elder Tent',
      draft: true,
      legacyMapId: 'elder-tent',
    });
  }

  // Links from WORLD100 neighbor connections (path between regions).
  for (const list of [lightTiles, darkTiles]) {
    for (const tile of list || []) {
      const fromId = tileNodes[tile.id];
      for (const conn of tile.connections || []) {
        const toId = tileNodes[conn.to];
        if (fromId && toId) {
          addLink(
            { kind: 'path', direction: conn.dir, fromAt: { edge: conn.dir }, toSpawn: { edge: 'opposite:' + conn.dir } },
            fromId,
            toId
          );
        }
      }
    }
  }

  // Links from instance exit spec (richer: exact cell + spawn).
  for (const [tileId, inst] of Object.entries(instances || {})) {
    const fromId = tileNodes[tileId];
    if (!fromId || !inst) continue;
    for (const [dir, ex] of Object.entries(inst.exits || {})) {
      if (!ex || !ex.to) continue;
      const toId = tileNodes[ex.to] || (maps[ex.to] ? ex.to : null);
      if (!toId) continue;
      addLink(
        {
          kind: ex.kind || 'path',
          direction: dir,
          fromAt: Array.isArray(ex.at) ? { x: ex.at[0], y: ex.at[1] } : null,
          toSpawn: ex.spawn ? { x: ex.spawn[0], y: ex.spawn[1], facing: dirToFacing(dir) } : null,
          closeDoor: Boolean(ex.closeDoor || ex.door),
        },
        fromId,
        toId
      );
    }
  }

  // Links from legacy map hotspots (doors, exits, portals) between nested maps.
  for (const [mapId, map] of Object.entries(maps || {})) {
    if (!map) continue;
    const fromId = mapId === 'encampment' || mapId === 'elder-tent' ? mapId : nodeIdForTileSafe(map.tile?.id) || mapId;
    if (!nodes[fromId]) continue;
    for (const hs of map.hotspots || []) {
      if (!hs || !hs.to) continue;
      const targetId = hs.to === 'encampment' || hs.to === 'elder-tent' || !maps[hs.to]?.tile ? (nodes[hs.to] ? hs.to : nodeIdForTileSafe(hs.to)) : nodeIdForTileSafe(maps[hs.to]?.tile?.id) || tileNodes[hs.to] || null;
      if (!targetId || !nodes[targetId]) continue;
      const kind = hs.kind === 'door' ? 'door' : hs.kind === 'portal' ? 'portal' : hs.kind === 'exit' ? 'path' : 'path';
      const spawn = hs.spawn || (hs.toX !== undefined ? { x: hs.toX, y: hs.toY, facing: hs.toFacing } : null);
      const entry = addLink(
        {
          kind,
          direction: hs.dir || dirFromDelta(hs),
          fromAt: Number.isFinite(hs.x) ? { x: hs.x, y: hs.y } : null,
          toSpawn: spawn,
          closeDoor: Boolean(hs.closeDoor || hs.doorArt),
          legacyHotspotId: hs.id || null,
        },
        fromId,
        targetId
      );
      if (entry) entry.label = hs.label || entry.label || '';
    }
  }

  // Portal pair (light L4-5 <-> dark D4-5).
  addLink(
    { kind: 'portal', direction: 'north', fromAt: { x: 650, y: 520 }, toSpawn: { x: 700, y: 590, facing: 'down' } },
    tileNodes['L4-5'] || 'light',
    tileNodes['D4-5'] || 'dark'
  );
  addLink(
    { kind: 'portal', direction: 'south', fromAt: { x: 650, y: 520 }, toSpawn: { x: 700, y: 590, facing: 'down' } },
    tileNodes['D4-5'] || 'dark',
    tileNodes['L4-5'] || 'light'
  );

  // Pair reverse links so exits return to the exact door/gate used.
  const isPair = (a, b) => {
    if (a.kind === b.kind) return true;
    if (a.kind === 'door' && b.kind === 'path') return Boolean(b.closeDoor || b.legacyHotspotId);
    if (a.kind === 'path' && b.kind === 'door') return Boolean(a.closeDoor || a.legacyHotspotId);
    return false;
  };
  for (const link of links) {
    if (link.returnLink) continue;
    const twins = links.filter(
      (other) => other !== link && !other.returnLink && other.from === link.to && other.to === link.from && isPair(link, other)
    );
    const twin = twins.find((o) => o.kind === link.kind) || twins[0];
    if (twin) {
      link.returnLink = twin.id;
      twin.returnLink = link.id;
    }
  }

  return {
    version: 1,
    draft: true,
    source: 'Nested-instance registry draft (world-v3 plan); re-parented legacy WORLD100 draft tiles and maps.',
    rootId: 'world',
    nodes,
    links,
  };
}

function dirToFacing(dir) {
  return dir === 'north' ? 'up' : dir === 'south' ? 'down' : dir === 'east' ? 'right' : dir === 'west' ? 'left' : dir || 'down';
}
function dirFromDelta(hs) {
  if (hs.toY !== undefined && hs.y !== undefined && hs.toY > hs.y) return 'down';
  if (hs.toY !== undefined && hs.y !== undefined && hs.toY < hs.y) return 'up';
  if (hs.toX !== undefined && hs.x !== undefined && hs.toX > hs.x) return 'right';
  if (hs.toX !== undefined && hs.x !== undefined && hs.toX < hs.x) return 'left';
  return null;
}

export function nodeOf(world, id) {
  return world?.nodes?.[id] || null;
}

export function childrenOf(world, id) {
  const n = nodeOf(world, id);
  return n ? n.children.map((c) => world.nodes[c]).filter(Boolean) : [];
}

export function parentChain(world, id) {
  const chain = [];
  let cur = nodeOf(world, id);
  const seen = new Set();
  while (cur && !seen.has(cur.id)) {
    seen.add(cur.id);
    chain.unshift(cur);
    cur = cur.parent ? nodeOf(world, cur.parent) : null;
  }
  return chain;
}

export function linksFrom(world, id) {
  const n = nodeOf(world, id);
  if (!n) return [];
  const ids = new Set(n.links);
  return (world.links || []).filter((l) => ids.has(l.id) || l.from === id);
}

export function resolveLink(world, linkId) {
  const link = (world.links || []).find((l) => l.id === linkId) || null;
  if (!link) return null;
  return {
    ...link,
    fromNode: nodeOf(world, link.from),
    toNode: nodeOf(world, link.to),
    returnLinkDef: link.returnLink ? (world.links || []).find((l) => l.id === link.returnLink) || null : null,
  };
}

export function validateNestedWorld(world) {
  const errors = [];
  const nodes = world?.nodes || {};
  if (!nodes.world) errors.push('missing world root');
  for (const [id, node] of Object.entries(nodes)) {
    if (id !== node.id) errors.push(`node key mismatch: ${id} vs ${node.id}`);
    if (node.parent && !nodes[node.parent]) errors.push(`missing parent ${node.parent} for ${id}`);
    if (node.parent && !nodes[node.parent].children.includes(id)) errors.push(`parent ${node.parent} does not list child ${id}`);
    for (const child of node.children || []) {
      if (!nodes[child]) errors.push(`missing child node ${child} of ${id}`);
      else if (nodes[child].parent !== id) errors.push(`child ${child} parent is ${nodes[child].parent}, expected ${id}`);
    }
  }
  for (const link of world?.links || []) {
    if (!nodes[link.from]) errors.push(`link ${link.id} has unknown from ${link.from}`);
    if (!nodes[link.to]) errors.push(`link ${link.id} has unknown to ${link.to}`);
    if (!LINK_KINDS.includes(link.kind)) errors.push(`link ${link.id} has unknown kind ${link.kind}`);
    if (link.returnLink && !(world.links || []).some((l) => l.id === link.returnLink)) {
      errors.push(`link ${link.id} returnLink ${link.returnLink} missing`);
    }
  }
  return errors;
}
