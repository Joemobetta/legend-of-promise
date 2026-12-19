// Field scene: painted maps, hero + companion-scale hero sprite, NPCs, doors,
// fires, lanterns, click/tap movement, dialogue triggers and the first Husk encounter.
import {
  MAPS,
  TEXT,
  FACE_ROW,
  NPC_PLACEHOLDER_LINES,
  HOTSPOT_HINTS,
  ITEMS,
  WORLD_W,
  WORLD_H,
  addItem,
  hasItem,
  removeItem,
  promiseReady,
  tileIdForMap,
  INSTANCE_NPC_TEXT,
  CHEST_CLAIMS,
} from '../data.js';
import { images, drawCell, drawNpc, hasWalkSheet } from '../art.js';
import { sfx } from '../audio.js';
import { clamp } from '../engine/gfx.js';

const HERO_SIZE = 50;
const NPC_SIZE = 46;
const SPEED = 215;
const DOOR_FRAME_MS = 110;
const INTERACT_DIST = 86;
const NPC_SPEED = 44;
const NPC_PACE = 28;
const NPC_STRIDE = NPC_SPEED * 0.12;
const HERO_STRIDE = SPEED * 0.12;
const DOOR_ALIGN = 26;
const OPPOSITE = { up: 'down', down: 'up', left: 'right', right: 'left' };
const DIR_VEC = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const FX_SEQ = [0, 1, 2, 3, 2, 1];

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

export class WorldScene {
  constructor(game) {
    this.game = game;
    this.ui = game.ui;
    this.input = game.input;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.guard = 0;
    this.busy = false;
    this.moving = false;
    this.walkTime = 0;
    this.walkDist = 0;
    this.scriptedWalk = false;
    this.promptKey = '';
    this.npcFacing = {};
    this.npcWalk = {};
    this.path = [];
    this.doorAnim = null;
    this.bloom = null;
    this.clickMark = null;
    this.time = 0;
    this.stuck = 0;
  }

  get state() {
    return this.game.state;
  }

  get map() {
    return MAPS[this.state.map] || MAPS.encampment;
  }

  // World maps (10x10 Navi tiles) use the painted map pixels for terrain:
  // water, blood water and lava are blocked; land is walkable.
  terrainData() {
    const map = this.map;
    if (!map.imageWalk) return null;
    const tkey = map.image + '|' + (map.terrainDark ? 'd' : 'l');
    if (this._terrain && this._terrain.key === tkey) return this._terrain;
    const img = images[map.image];
    if (!img) return null;
    const N = 240;
    const c = document.createElement('canvas');
    c.width = N;
    c.height = N;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data;
    const blocked = new Uint8Array(N * N);
    for (let i = 0; i < N * N; i++) {
      const r = d[i * 4];
      const gg = d[i * 4 + 1];
      const b = d[i * 4 + 2];
      let hit = false;
      if (map.terrainDark) {
        if (r > 78 && r > gg * 1.55 && r > b * 1.55) hit = true; // blood water
        if (r > 200 && gg > 90 && gg < 185 && b < 95) hit = true; // lava
      } else {
        if (b > 105 && b > r + 22 && b > gg + 4) hit = true; // water
        if (b > 88 && b > r + 10 && b > gg + 2) hit = true; // pale water / mist edges
        if (r > 205 && gg < 145 && b < 85) hit = true; // lava
      }
      blocked[i] = hit ? 1 : 0;
    }
    // Grow water/lava by 2 cells so shorelines and foam stay solid for keyboard
    // and click movement alike (Navi playtest 08:51: keyboard walked onto pond edges).
    for (let pass = 0; pass < 3; pass += 1) {
      const src = blocked.slice();
      for (let yy = 0; yy < N; yy += 1) {
        for (let xx = 0; xx < N; xx += 1) {
          if (src[yy * N + xx]) continue;
          const up = yy > 0 && src[(yy - 1) * N + xx];
          const dn = yy < N - 1 && src[(yy + 1) * N + xx];
          const lf = xx > 0 && src[yy * N + xx - 1];
          const rt = xx < N - 1 && src[yy * N + xx + 1];
          if (up || dn || lf || rt) blocked[yy * N + xx] = 1;
        }
      }
    }
    // Water pockets that are cut off from the map edge (lily pads, islands) are
    // blocked too, so click pathing cannot stop on them (Navi report #2).
    const reach = new Uint8Array(N * N);
    const queue = [];
    const pushCell = (c) => {
      if (blocked[c] || reach[c]) return;
      reach[c] = 1;
      queue.push(c);
    };
    for (let i = 0; i < N; i += 1) {
      pushCell(i);
      pushCell((N - 1) * N + i);
      pushCell(i * N);
      pushCell(i * N + N - 1);
    }
    for (let head = 0; head < queue.length; head += 1) {
      const c = queue[head];
      const cx = c % N;
      const cy = (c - cx) / N;
      if (cx > 0) pushCell(c - 1);
      if (cx < N - 1) pushCell(c + 1);
      if (cy > 0) pushCell(c - N);
      if (cy < N - 1) pushCell(c + N);
    }
    for (let i = 0; i < N * N; i += 1) {
      if (!blocked[i] && !reach[i]) blocked[i] = 1;
    }
    this._terrain = { key: tkey, n: N, blocked };
    return this._terrain;
  }

  enter() {
    this.moveTarget = null;
    this.path = [];
    this.pendingInteract = null;
    this.busy = false;
    // Longer guard after a map change + drop stale key presses, so the E press that
    // opened a door (elder tent) cannot trigger the exit prompt on arrival.
    this.guard = 0.6;
    if (this.input && this.input.pressedSet) this.input.pressedSet.clear();
    if (this.input && this.input.down) this.input.down.delete('confirm');
    this.moving = false;
    this.walkTime = 0;
    this.walkDist = 0;
    this.scriptedWalk = false;
    this.stuck = 0;
    this.npcFacing = {};
    this.npcWalk = {};
    this.doorAnim = null;
    this.clickMark = null;
    this.setPromptCached('');
    // DRAFT Navi report #8: Tatl and Tael stay with the hero in camp and outdoor light-world maps.
    const fmap = this.map;
    if (Array.isArray(fmap.npcs) && (fmap.id === 'encampment' || (fmap.gridWalk && !fmap.regionDark))) {
      if (!fmap.npcs.some((n) => n.fairy)) {
        fmap.npcs.push(
          { id: 'tatl', name: 'Tatl', x: this.state.x + 34, y: this.state.y - 62, facing: 'down', sprite: 'tatl', fairy: true },
          { id: 'tael', name: 'Tael', x: this.state.x - 34, y: this.state.y - 62, facing: 'down', sprite: 'tael', fairy: true }
        );
      }
    }
    for (const npc of this.map.npcs) {
      if (npc.fairy) {
        const side = npc.id === 'tael' ? -1 : 1;
        npc.homeX = this.state.x + side * 34;
        npc.homeY = this.state.y - 62;
      } else if (npc.homeX == null) {
        npc.homeX = npc.x;
        npc.homeY = npc.y;
      }
      npc.x = npc.homeX;
      npc.y = npc.homeY;
    }
    if (!this.walkable(this.state.x, this.state.y)) {
      const spawn = this.map.spawn;
      this.state.x = spawn.x;
      this.state.y = spawn.y;
      this.state.facing = spawn.facing;
    }
    const tid = tileIdForMap(this.state.map);
    if (tid) {
      this.state.discovered = this.state.discovered || {};
      this.state.discovered[tid] = true;
    }
  }

  // ---------- Collision ----------

  // Feet-only box (12x8 px) against Navi instance grid cells (32px each).
  gridClear(x, y, rx = 8, ry = 5) {
    const g = this.map.gridWalk;
    if (!g) return true;
    const T = g.tile || 32;
    if (x - rx < 0 || y - ry < 0 || x + rx > g.cols * T || y + ry > g.rows * T) return false;
    for (const [px, py] of [[x - rx, y - ry], [x + rx, y - ry], [x - rx, y + ry], [x + rx, y + ry], [x, y]]) {
      const c = Math.floor(px / T);
      const r = Math.floor(py / T);
      if (c < 0 || r < 0 || c >= g.cols || r >= g.rows) return false;
      if (g.solid[r * g.cols + c]) return false;
    }
    return true;
  }

  walkable(x, y) {
    const map = this.map;
    if (map.gridWalk) {
      if (!this.gridClear(x, y, 6, 4)) return false;
      for (const npc of map.npcs) {
        if (npc.fairy) continue;
        if (Math.hypot(x - npc.x, y - (npc.y + 2)) < 30) return false;
      }
      return true;
    }
    const b = map.bounds;
    // DRAFT Navi report #9/#10: feet box (centre + 4 corners) so keyboard movement cannot clip
    // water edges, tent canvas, campfire or prop art the way a single centre point allowed.
    const feet = [[0, 0], [-8, -4], [8, -4], [-8, 4], [8, 4]];
    for (const [fx, fy] of feet) {
      const px = x + fx;
      const py = y + fy;
      const inBounds = px >= b.x1 + 10 && px <= b.x2 - 10 && py >= b.y1 + 10 && py <= b.y2 - 10;
      const inExtra = (map.extraWalk || []).some(
        (r) => px >= r.x1 + 5 && px <= r.x2 - 5 && py >= r.y1 + 5 && py <= r.y2 - 5
      );
      if (!inBounds && !inExtra) return false;
      for (const r of map.blocked) {
        if (px > r.x - 14 && px < r.x + r.w + 14 && py > r.y - 14 && py < r.y + r.h + 14) return false;
      }
      for (const c of map.blockedCircles || []) {
        if (Math.hypot(px - c.x, py - c.y) < c.r + 12) return false;
      }
    }
    for (const npc of map.npcs) {
      if (npc.fairy) continue;
      if (Math.hypot(x - npc.x, y - (npc.y + 2)) < 34) return false;
    }
    // Door fronts are trigger zones, not floor. Stop the feet at the threshold
    // so the hero never walks over the door art or wall.
    for (const hs of map.hotspots) {
      if (hs.kind === 'door' && hs.doorArt) {
        if (x > hs.x - 12 && x < hs.x + 12 && y > hs.y - 92 && y < hs.y + 4) return false;
      } else if (hs.kind === 'exit' && hs.closeDoor) {
        if (x > hs.x - 160 && x < hs.x + 160 && y > hs.y - 4) return false;
      }
    }
    if (map.imageWalk) {
      const mw = map.worldW || WORLD_W;
      const mh = map.worldH || WORLD_H;
      if (x < 14 || y < 14 || x > mw - 14 || y > mh - 14) return false;
      const t = this.terrainData();
      if (t) {
        // Feet box (centre + 4 corners) so keyboard movement cannot stand on water edges.
        for (const [px, py] of [[x, y], [x - 9, y - 5], [x + 9, y - 5], [x - 9, y + 5], [x + 9, y + 5], [x - 9, y], [x + 9, y], [x, y - 5], [x, y + 6]]) {
          const tx = Math.min(t.n - 1, Math.max(0, Math.floor((px / mw) * t.n)));
          const ty = Math.min(t.n - 1, Math.max(0, Math.floor((py / mh) * t.n)));
          if (t.blocked[ty * t.n + tx]) return false;
        }
      }
    }
    return true;
  }

  movePlayer(dx, dy) {
    if (dx) {
      const nx = this.state.x + dx;
      if (this.walkable(nx, this.state.y)) this.state.x = nx;
    }
    if (dy) {
      const ny = this.state.y + dy;
      if (this.walkable(this.state.x, ny)) this.state.y = ny;
    }
  }

  // NPCs with 6x4 walk sheets pace a short way around their home spot.
  // NPCs without a walk sheet (Sella, Hettie, Corin, Pip, Tobin, Fern) stay put; Gran uses the elder sheet.
  npcWalkable(x, y, npc) {
    const map = this.map;
    if (map.gridWalk) {
      if (!this.gridClear(x, y, 6, 4)) return false;
      for (const other of map.npcs) {
        if (other !== npc && Math.hypot(x - other.x, y - (other.y + 2)) < 30) return false;
      }
      if (Math.hypot(x - this.state.x, y - (this.state.y + 2)) < 34) return false;
      return true;
    }
    const b = map.bounds;
    const inBounds = x >= b.x1 + 10 && x <= b.x2 - 10 && y >= b.y1 + 10 && y <= b.y2 - 10;
    const inExtra = (map.extraWalk || []).some(
      (r) => x >= r.x1 + 5 && x <= r.x2 - 5 && y >= r.y1 + 5 && y <= r.y2 - 5
    );
    if (!inBounds && !inExtra) return false;
    for (const r of map.blocked) {
      if (x > r.x - 6 && x < r.x + r.w + 6 && y > r.y - 6 && y < r.y + r.h + 6) return false;
    }
    for (const c of map.blockedCircles || []) {
      if (Math.hypot(x - c.x, y - c.y) < c.r + 4) return false;
    }
    for (const other of map.npcs) {
      if (other !== npc && Math.hypot(x - other.x, y - (other.y + 2)) < 30) return false;
    }
    if (Math.hypot(x - this.state.x, y - (this.state.y + 2)) < 34) return false;
    for (const h of map.hotspots) {
      if (h.kind === 'exit' && Math.hypot(x - h.x, y - h.y) < h.radius + 10) return false;
    }
    return true;
  }

  roomAgentAny(npc) {
    const room = this.game.room;
    if (!room || !room.isLive?.()) return null;
    return room.agentAnyFor?.(this.state.map, npc.id) || null;
  }

  roomAgentFor(npc) {
    const a = this.roomAgentAny(npc);
    return a && !a.paused ? a : null;
  }

  agentForNpc(npc) {
    const roomAny = this.roomAgentAny(npc);
    if (roomAny) return roomAny.paused ? null : roomAny;
    return this.game.admin?.activeAgentFor?.(this.map.id, npc.id) || null;
  }

  agentLabel(agent) {
    return agent?.agentName || agent?.name || 'Agent';
  }

  updateNpcs(dt) {
    const agents = this.game.admin?.activeAgentsOnMap(this.state.map) || {};
    for (const npc of this.map.npcs) {
      const roomAny = this.roomAgentAny(npc);
      if (roomAny) {
        if (roomAny.x != null && roomAny.y != null) {
          const prevX = npc.x;
          const prevY = npc.y;
          npc.x = roomAny.x;
          npc.y = roomAny.y;
          const st = this.npcWalk[npc.id] || (this.npcWalk[npc.id] = {
            home: { x: npc.homeX ?? npc.x, y: npc.homeY ?? npc.y },
            dir: roomAny.facing || 'down',
            pause: 0,
            moving: false,
            dist: 0,
          });
          st.dir = roomAny.facing || st.dir;
          st.moving = !roomAny.paused && !!roomAny.moving;
          if (st.moving) st.dist += Math.hypot(npc.x - prevX, npc.y - prevY);
          this.npcFacing[npc.id] = st.dir;
        }
        continue;
      }
      const agent = agents[npc.id];
      if (agent) {
        this.updateAgentNpc(npc, agent, dt);
        continue;
      }
      if (npc.fairy) {
        // DRAFT: fairies hover at the hero's shoulder (Navi report #7/#8).
        const side = npc.id === 'tael' ? -1 : 1;
        const tx = this.state.x + side * 34;
        const ty = this.state.y - 62;
        const dx = tx - npc.x;
        const dy = ty - npc.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 18) {
          const sp = Math.min(320 * dt, dist - 8);
          npc.x += (dx / dist) * sp;
          npc.y += (dy / dist) * sp;
        }
        this.npcFacing[npc.id] = 'down';
        continue;
      }
      if (!hasWalkSheet(npc.sprite)) continue;
      let st = this.npcWalk[npc.id];
      if (!st) {
        const dir = npc.facing || 'down';
        st = this.npcWalk[npc.id] = {
          home: { x: npc.homeX ?? npc.x, y: npc.homeY ?? npc.y },
          dir,
          pause: 0.3 + Object.keys(this.npcWalk).length * 0.45,
          moving: false,
          dist: 0,
        };
      }
      if (st.pause > 0) {
        st.pause = Math.max(0, st.pause - dt);
        st.moving = false;
        continue;
      }
      const v = DIR_VEC[st.dir];
      const step = NPC_SPEED * dt;
      const nx = npc.x + v.x * step;
      const ny = npc.y + v.y * step;
      const fromHome = Math.hypot(nx - st.home.x, ny - st.home.y);
      if (fromHome > NPC_PACE || !this.npcWalkable(nx, ny, npc)) {
        st.dir = OPPOSITE[st.dir];
        st.pause = 0.9 + Math.random() * 1.2;
        st.moving = false;
        st.dist = 0;
        this.npcFacing[npc.id] = st.dir;
        continue;
      }
      npc.x = nx;
      npc.y = ny;
      st.moving = true;
      st.dist += step;
      this.npcFacing[npc.id] = st.dir;
    }
  }

  // Agent NPC embodiment: the dwelt NPC faces the player and, when its autonomy
  // allows movement, walks up to the player with collision and walk animation.
  updateAgentNpc(npc, agent, dt) {
    const dx = this.state.x - npc.x;
    const dy = this.state.y - npc.y;
    const dist = Math.hypot(dx, dy);
    let st = this.npcWalk[npc.id];
    if (!st) {
      st = this.npcWalk[npc.id] = {
        home: { x: npc.homeX ?? npc.x, y: npc.homeY ?? npc.y },
        dir: npc.facing || 'down',
        pause: 0,
        moving: false,
        dist: 0,
      };
    }
    st.moving = false;
    const face = () => {
      if (Math.abs(dx) > Math.abs(dy)) st.dir = dx < 0 ? 'left' : 'right';
      else st.dir = dy < 0 ? 'up' : 'down';
      this.npcFacing[npc.id] = st.dir;
    };
    face();
    const wantsMove = agent.autonomy === 'move' || agent.autonomy === 'act' || agent.autonomy === 'develop';
    if (npc.fairy || !wantsMove || dist > 280 || dist <= 62) return;
    const stop = 56;
    const tx = this.state.x - (dx / dist) * stop;
    const ty = this.state.y - (dy / dist) * stop;
    const mx = tx - npc.x;
    const my = ty - npc.y;
    const md = Math.hypot(mx, my) || 1;
    const step = Math.min(68 * dt, md);
    const nx = npc.x + (mx / md) * step;
    const ny = npc.y + (my / md) * step;
    if (step > 0.15 && this.npcWalkable(nx, ny, npc)) {
      npc.x = nx;
      npc.y = ny;
      st.moving = true;
      st.dist += step;
      this.npcFacing[npc.id] = st.dir;
    }
  }

  drawAgentTag(ctx, x, y, label, s) {
    this.drawNameTag(ctx, x, y, '\u2605 ' + String(label || 'Agent').slice(0, 18), s, '#F5D27A', 'rgba(245, 210, 122, 0.8)');
  }

  drawPlayerTag(ctx, x, y, label, s) {
    this.drawNameTag(ctx, x, y, String(label || 'Player').slice(0, 18), s, '#F6ECD8', 'rgba(246, 236, 216, 0.65)');
  }

  drawNameTag(ctx, x, y, text, s, color, border) {
    ctx.save();
    const fs = Math.max(10, Math.round(10 * Math.min(1.4, Math.max(0.8, s))));
    ctx.font = `600 ${fs}px "Source Sans 3", system-ui, sans-serif`;
    const w = ctx.measureText(text).width + 12;
    const h = fs + 8;
    const bx = Math.round(x - w / 2);
    const by = Math.round(y - h - 4);
    ctx.fillStyle = 'rgba(18, 14, 10, 0.8)';
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(bx, by, w, h, 6);
      ctx.fill();
      ctx.strokeStyle = border;
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      ctx.fillRect(bx, by, w, h);
    }
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, by + h / 2 + 0.5);
    ctx.restore();
  }

  drawRemotePlayer(ctx, view, now, p) {
    const s = view.scale;
    const x = view.ox + p.x * s;
    const y = view.oy + p.y * s;
    const scaleUp = this.map.kind === 'interior' ? 1.25 : this.map.id === 'encampment' ? 1.2 : this.map.id.startsWith('world-') ? 1.15 : 1;
    const size = HERO_SIZE * scaleUp * s;
    ctx.fillStyle = 'rgba(10, 10, 16, 0.3)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1 * s, 16 * s * scaleUp, 5.5 * s * scaleUp, 0, 0, Math.PI * 2);
    ctx.fill();
    const sheet = images.heroDown;
    const row = FACE_ROW[p.facing] ?? 0;
    const col = p.moving ? Math.floor(now / 110) % 6 : 0;
    ctx.imageSmoothingEnabled = false;
    drawCell(ctx, sheet, col, row, 32, 32, x - size / 2, y - size * 0.94, size, size);
    this.drawPlayerTag(ctx, x, y - size * 0.98, p.name || 'Player', s);
  }

  nearestWalkable(x, y) {
    if (this.walkable(x, y)) return { x, y };
    for (const r of [22, 44, 66, 90, 120]) {
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        const nx = x + Math.cos(a) * r;
        const ny = y + Math.sin(a) * r;
        if (this.walkable(nx, ny)) return { x: nx, y: ny };
      }
    }
    return null;
  }

  // A* over a 24px grid of walkable ground, so tap-to-move walks around walls.
  findPath(sx, sy, tx, ty) {
    const CELL = 24;
    const cols = Math.ceil((this.map.worldW || WORLD_W) / CELL);
    const rows = Math.ceil((this.map.worldH || WORLD_H) / CELL);
    const center = (c) => c * CELL + CELL / 2;
    const cellOk = (cx, cy) => {
      const x = center(cx);
      const y = center(cy);
      return this.walkable(x, y) && this.walkable(x - 2, y) && this.walkable(x + 2, y) && this.walkable(x, y - 2) && this.walkable(x, y + 2);
    };
    const nearestCell = (px, py, maxR) => {
      const gx = Math.max(0, Math.min(cols - 1, Math.floor(px / CELL)));
      const gy = Math.max(0, Math.min(rows - 1, Math.floor(py / CELL)));
      let best = null;
      for (let r = 0; r <= maxR; r++) {
        for (let dy = -r; dy <= r; dy++) {
          for (let dx = -r; dx <= r; dx++) {
            if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
            const cx = gx + dx;
            const cy = gy + dy;
            if (cx < 0 || cy < 0 || cx >= cols || cy >= rows) continue;
            if (!cellOk(cx, cy)) continue;
            const d = Math.hypot(center(cx) - px, center(cy) - py);
            if (!best || d < best.d) best = { cx, cy, d };
          }
        }
        if (best) break;
      }
      return best;
    };
    const start = nearestCell(sx, sy, 3);
    const goal = nearestCell(tx, ty, 8);
    if (!start || !goal) return [];
    const key = (cx, cy) => cy * cols + cx;
    const startI = key(start.cx, start.cy);
    const goalI = key(goal.cx, goal.cy);
    if (startI === goalI) return this.walkable(tx, ty) ? [{ x: tx, y: ty }] : [];
    const size = cols * rows;
    const g = new Float32Array(size).fill(Infinity);
    const f = new Float32Array(size).fill(Infinity);
    const came = new Int32Array(size).fill(-1);
    const closed = new Uint8Array(size);
    const open = [startI];
    g[startI] = 0;
    const hFn = (i) => {
      const cx = i % cols;
      const cy = (i / cols) | 0;
      const dx = Math.abs(cx - goal.cx);
      const dy = Math.abs(cy - goal.cy);
      return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
    };
    f[startI] = hFn(startI);
    const DIRS8 = [
      [1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
      [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2],
    ];
    let found = false;
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (cur === goalI) {
        found = true;
        break;
      }
      if (closed[cur]) continue;
      closed[cur] = 1;
      const cx = cur % cols;
      const cy = (cur / cols) | 0;
      for (const [dx, dy, cost] of DIRS8) {
        const nx = cx + dx;
        const ny = cy + dy;
        if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
        const ni = key(nx, ny);
        if (closed[ni]) continue;
        if (!cellOk(nx, ny)) continue;
        if (dx && dy) {
          if (!cellOk(cx + dx, cy) || !cellOk(cx, cy + dy)) continue;
        }
        const tentative = g[cur] + cost;
        if (tentative < g[ni]) {
          came[ni] = cur;
          g[ni] = tentative;
          f[ni] = tentative + hFn(ni);
          if (!open.includes(ni)) open.push(ni);
        }
      }
    }
    if (!found) return [];
    const cells = [];
    for (let c = goalI; c !== -1 && c !== startI; c = came[c]) cells.push(c);
    cells.reverse();
    const pts = cells.map((c) => ({ x: center(c % cols), y: center((c / cols) | 0) }));
    if (this.walkable(tx, ty) && pts.length) pts[pts.length - 1] = { x: tx, y: ty };
    return pts;
  }

  setPathTo(dest, pending = null) {
    this.pendingInteract = pending;
    this.stuck = 0;
    const pts = this.findPath(this.state.x, this.state.y, dest.x, dest.y);
    if (!pts.length) {
      this.path = [];
      this.moveTarget = dest;
      return;
    }
    this.moveTarget = pts[0];
    this.path = pts.slice(1);
  }

  // ---------- Interactables ----------

  interactables() {
    const map = this.map;
    const px = this.state.x;
    const py = this.state.y;
    const list = [];
    for (const npc of map.npcs) {
      const x = npc.x;
      const y = npc.y + 4;
      const agent = this.agentForNpc(npc);
      // DRAFT Navi report #9/#10: fairies hover at the hero's shoulder and used to steal the talk
      // prompt from real NPCs. They keep a small reach and low priority; nearestInRange() only
      // falls back to a fairy when no real NPC or hotspot is in reach.
      list.push({
        kind: 'npc',
        id: npc.id,
        label: HOTSPOT_HINTS[npc.id] || (agent ? `Talk to ${npc.name} (${this.agentLabel(agent)})` : `Talk to ${npc.name}`),
        x,
        y,
        dist: Math.hypot(px - x, py - y),
        threshold: npc.fairy ? 46 : INTERACT_DIST + 12,
        bias: npc.fairy ? -30 : 14,
        npc,
      });
    }
    for (const hs of map.hotspots) {
      if (hs.requiresFlag && !this.state.flags[hs.requiresFlag]) continue;
      if (hs.doneFlag && this.state.flags[hs.doneFlag]) continue;
      const label = hs.kind === 'spring' ? 'Draw spring water' : HOTSPOT_HINTS[hs.id] || hs.label;
      list.push({
        kind: hs.kind,
        id: hs.id,
        label,
        x: hs.x,
        y: hs.y,
        dist: Math.hypot(px - hs.x, py - hs.y),
        threshold: (hs.radius || 44) + 22,
        bias: 0,
        hs,
      });
    }
    return list;
  }

  targetDist(t) {
    return Math.hypot(this.state.x - t.x, this.state.y - t.y);
  }

  nearestInRange(extra = 0) {
    let best = null;
    let fairy = null;
    for (const t of this.interactables()) {
      if (t.dist > t.threshold + extra) continue;
      if (t.kind === 'npc' && t.npc && t.npc.fairy) {
        if (!fairy || t.dist < fairy.dist) fairy = t;
        continue;
      }
      if (!best || t.dist - (t.bias || 0) < best.dist - (best.bias || 0)) best = t;
    }
    return best || fairy;
  }

  setPromptCached(label, handler = null) {
    if (!label) {
      if (this.promptKey) {
        this.promptKey = '';
        this.ui.setPrompt(null);
      }
      return;
    }
    if (label === this.promptKey) {
      this.ui.promptHandler = handler;
      return;
    }
    this.promptKey = label;
    this.ui.setPrompt(label, handler);
  }

  // ---------- Input entry points ----------

  onPointer(clientX, clientY) {
    if (this.busy || this.guard > 0 || this.ui.isDialogueActive() || this.ui.isPanelOpen()) return;
    if (this.game.transitioning || this.game.mode !== 'field') return;
    const view = this.game.fieldView;
    if (!view) return;
    const wx = (clientX - view.ox) / view.scale;
    const wy = (clientY - view.oy) / view.scale;

    // 1. Did the player click a person or hotspot?
    let hit = null;
    let fairyHit = null;
    for (const npc of this.map.npcs) {
      if (Math.abs(wx - npc.x) <= 36 && wy >= npc.y - 64 && wy <= npc.y + 20) {
        if (npc.fairy) { if (!fairyHit) fairyHit = { kind: 'npc', id: npc.id }; continue; }
        hit = { kind: 'npc', id: npc.id };
        break;
      }
    }
    if (!hit) {
      for (const hs of this.map.hotspots) {
        if (hs.requiresFlag && !this.state.flags[hs.requiresFlag]) continue;
        if (Math.hypot(wx - hs.x, wy - hs.y) <= (hs.radius || 44) + 10) {
          hit = { kind: hs.kind, id: hs.id };
          break;
        }
      }
    }
    if (!hit && fairyHit) hit = fairyHit;
    if (hit) {
      const target = this.interactables().find((t) => t.kind === hit.kind && t.id === hit.id);
      if (target) {
        if (target.dist <= target.threshold) {
          this.interactWith(target);
        } else {
          // Walk to a point just inside talk range, then interact.
          const d = Math.max(1, target.dist);
          const stopAt = Math.max(30, target.threshold - 22);
          const ux = (this.state.x - target.x) / d;
          const uy = (this.state.y - target.y) / d;
          const goal = this.nearestWalkable(target.x + ux * stopAt, target.y + uy * stopAt);
          if (goal) {
            this.setPathTo(goal, target);
          }
        }
        return;
      }
    }

    // 2. Otherwise walk toward the clicked ground point along a path.
    const dest = this.nearestWalkable(wx, wy);
    if (dest) {
      this.setPathTo(dest, null);
      this.clickMark = { x: dest.x, y: dest.y, t0: performance.now() };
    }
  }

  talk() {
    if (this.busy || this.guard > 0 || this.ui.isDialogueActive() || this.ui.isPanelOpen()) return;
    if (this.game.transitioning || this.game.mode !== 'field') return;
    const target = this.nearestInRange(20);
    if (target) {
      this.interactWith(target);
    } else {
      this.ui.toast('Walk closer to talk.');
    }
  }

  facingToNpc(npc) {
    const dx = npc.x - this.state.x;
    const dy = npc.y - this.state.y;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  }

  async interactWith(target) {
    if (this.busy || this.guard > 0 || this.ui.isDialogueActive() || this.ui.isPanelOpen()) return;
    if (target.kind === 'npc') {
      this.state.facing = this.facingToNpc(target.npc);
      this.npcFacing[target.npc.id] = this.facingFromNpc(target.npc);
      await this.talkToNpc(target.npc);
    } else if (target.kind === 'spring') {
      this.state.facing = 'up';
      await this.useSpring();
    } else if (target.kind === 'door') {
      await this.enterDoor(target.hs);
    } else if (target.kind === 'exit') {
      await this.goExit(target.hs);
    } else if (target.kind === 'portal') {
      await this.usePortal(target.hs);
    } else if (target.kind === 'chest') {
      await this.useChest();
    } else if (target.kind === 'poi') {
      sfx('talk');
      await this.say('', [target.hs.label + ' — the way in is closed for now.']);
    }
    this.ui.updateHud(this.state);
  }

  // DRAFT pass 15 (Hour 7): a chest listed in CHEST_CLAIMS opens once; every other chest stays
  // sealed until its reward is approved. The table in data.js owns the flag, item, lines and toast.
  async useChest() {
    const f = this.state.flags;
    const claim = CHEST_CLAIMS[this.state.map];
    if (claim && !f[claim.flag]) {
      sfx('item');
      await this.say('', claim.lines);
      f[claim.flag] = true;
      // DRAFT pass 19: a claim can give one item (old shape), loot stacks and gold.
      if (claim.item) addItem(this.state, claim.item, claim.qty || 1);
      for (const l of claim.loot || []) addItem(this.state, l.id, l.qty || 1);
      if (claim.gold) this.state.gold = (this.state.gold || 0) + claim.gold;
      sfx('item');
      this.ui.updateHud(this.state);
      this.ui.toast(claim.toast);
      this.game.saveNow?.();
      return;
    }
    if (claim && f[claim.flag]) {
      sfx('talk');
      await this.say('', [claim.empty]);
      return;
    }
    sfx('item');
    await this.say('', [TEXT.chestLocked]);
  }

  facingFromNpc(npc) {
    const dx = this.state.x - npc.x;
    const dy = this.state.y - npc.y;
    if (Math.abs(dx) > Math.abs(dy)) return dx < 0 ? 'left' : 'right';
    return dy < 0 ? 'up' : 'down';
  }

  say(speaker, lines, choices = null) {
    return this.ui.openDialogue({ speaker, lines, choices });
  }

  async talkToNpc(npc) {
    const f = this.state.flags;
    sfx('talk');
    this.moveTarget = null;
    this.setPromptCached('');

    // Live shared room: placed agents answer talk requests from the room and broadcast the reply.
    const roomAgent = this.roomAgentFor(npc);
    if (roomAgent && this.game.room?.isLive?.()) {
      this.busy = true;
      this.ui.toast?.('Listening for the agent…');
      let roomReply = null;
      try {
        const perception = this.game.admin?.buildPerception?.(roomAgent.id) || {
          perception: 'nearby',
          map: { id: this.map.id, name: this.map.name },
          player: { name: this.game.room.name, x: Math.round(this.state.x), y: Math.round(this.state.y), facing: this.state.facing },
        };
        roomReply = await this.game.room.talk({ agentId: roomAgent.id, npcId: npc.id, message: null, perception });
      } finally {
        this.busy = false;
      }
      if (roomReply && Array.isArray(roomReply.lines) && roomReply.lines.length) {
        await this.say(roomReply.speaker || this.agentLabel(roomAgent) || npc.name, roomReply.lines);
        return;
      }
    }

    // Admin-assigned agent NPC: real server-side agent session speaks through this body; draft fallback only if offline.
    const liveAgent = this.game.admin?.activeAgentFor?.(this.map.id, npc.id);
    let agentReply = null;
    if (liveAgent) {
      this.busy = true;
      this.ui.toast?.('Listening for the agent…');
    }
    try {
      agentReply = await this.game.admin?.handleNpcTalk(this.map, npc, this.state);
    } finally {
      if (liveAgent) this.busy = false;
    }
    if (agentReply && agentReply.lines) {
      await this.say(agentReply.speaker, agentReply.lines);
      return;
    }

    if (npc.id === 'gran') {
      if (!f.opening_done) {
        await this.say('Gran', TEXT.granOpening);
      } else if (!f.promise_001_started) {
        await this.say('Gran', TEXT.granOpening);
        if (!this.state.items.some((i) => i.id === 'warm-seed-loaf')) {
          addItem(this.state, 'warm-seed-loaf', 1);
          sfx('item');
          this.ui.updateHud(this.state);
          this.ui.toast('Warm Seed-loaf added to Items.');
        }
      } else {
        await this.say('Gran', TEXT.granIdle);
      }
      return;
    }

    if (npc.id === 'wren') {
      if (!f.promise_001_started) {
        if (!hasItem(this.state, 'warm-seed-loaf')) {
          await this.say('Wren', TEXT.wrenNoLoaf);
          return;
        }
        const pick = await this.say('Wren', TEXT.wrenOpening, TEXT.wrenChoices);
        if (pick === null) return;
        await this.say('Wren', TEXT.wrenAfterChoice);
        f.promise_001_started = true;
        removeItem(this.state, 'warm-seed-loaf', 1);
        sfx('confirm');
        this.ui.updateHud(this.state);
        this.ui.toast('Promise #001 added to Journal.');
        this.game.saveNow?.();
      } else if (!f.promise_001_done && promiseReady(this.state)) {
        await this.say('', TEXT.promiseKept);
        f.promise_001_done = true;
        sfx('levelup');
        this.ui.updateHud(this.state);
        this.ui.toast('Promise #001 kept.');
        this.playBloom();
        this.game.saveNow();
      } else if (!f.promise_001_done) {
        await this.say('Wren', TEXT.wrenWaiting);
      } else {
        await this.say('Wren', TEXT.wrenIdle);
      }
      return;
    }

    if (npc.id === 'maud') {
      if (f.promise_001_started && !f.asked_maud) {
        await this.say('Elder Maud', TEXT.maudOpening);
        f.asked_maud = true;
        sfx('confirm');
        this.ui.updateHud(this.state);
        this.ui.toast('Journal updated.');
        this.game.saveNow?.();
      } else {
        await this.say('Elder Maud', TEXT.maudIdle);
      }
      return;
    }

    if (npc.id === 'tobin') {
      if (f.promise_001_started && !f.got_oven_ash) {
        await this.say('Tobin', TEXT.tobinOpening);
        f.got_oven_ash = true;
        addItem(this.state, 'oven-ash', 1);
        sfx('item');
        this.ui.updateHud(this.state);
        this.ui.toast('Oven Ash added to Items.');
        this.game.saveNow?.();
      } else {
        await this.say('Tobin', TEXT.tobinIdle);
      }
      return;
    }

    if (npc.id === 'pip') {
      await this.say('Pip', [TEXT.pip]);
      return;
    }

    if (npc.id === 'sella') {
      await this.say('Sella', [TEXT.sella]);
      return;
    }

    const inst = this.map.instance;
    if (inst && (this.map.npcs || []).includes(npc)) {
      const curated = INSTANCE_NPC_TEXT[inst.id];
      if (curated) {
        await this.say(npc.name, curated);
        return;
      }
      const ev = inst.npcEvent && inst.npcEvent.event ? String(inst.npcEvent.event) : '';
      const cleanEv = ev && !/\(draft|placeholder|bogey|tbd|pending|seed\s*roll/i.test(ev) ? ev : '';
      const line = cleanEv
        ? (cleanEv.length > 170 ? cleanEv.slice(0, 167).trimEnd() + '...' : cleanEv)
        : 'They have nothing to say just now.';
      await this.say(npc.name, [line]);
      return;
    }

    await this.say(npc.name, [NPC_PLACEHOLDER_LINES[npc.id] || NPC_PLACEHOLDER_LINES.default]);
  }

  async useSpring() {
    const f = this.state.flags;
    if (!f.promise_001_started) {
      this.ui.toast('Not needed yet.');
      return;
    }
    if (f.got_spring_water) {
      this.ui.toast('Spring Water is already in your pack.');
      return;
    }
    sfx('talk');
    await this.say('', TEXT.spring);
    f.got_spring_water = true;
    addItem(this.state, 'spring-water', 1);
    sfx('item');
    this.ui.updateHud(this.state);
    this.ui.toast('Spring Water added to Items.');
    this.game.saveNow?.();
  }

  // ---------- Transitions ----------

  // Scripted straight walk for door entry and exit. Keeps the walk frame
  // advancing (scriptedWalk) while player input is locked.
  async walkThrough(fromY, toY, facing, duration = 240) {
    this.state.facing = facing;
    this.scriptedWalk = true;
    this.moving = true;
    const t0 = performance.now();
    let lastY = this.state.y;
    while (performance.now() - t0 < duration) {
      const p = clamp((performance.now() - t0) / duration, 0, 1);
      this.state.y = fromY + (toY - fromY) * p;
      this.walkDist += Math.abs(this.state.y - lastY);
      lastY = this.state.y;
      await wait(16);
    }
    this.state.y = toY;
    this.scriptedWalk = false;
    this.moving = false;
    this.walkDist = 0;
  }

  async enterDoor(hs) {
    if (this.busy) return;
    this.busy = true;
    this.guard = 1.2;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.setPromptCached('');
    // Snap to the doorway center, face up. Painted doors without a separate sprite
    // skip the open anim and the walk-through (Navi report #2: detached door sprite).
    this.state.x = hs.x;
    this.state.facing = 'up';
    sfx('door');
    if (hs.doorArt) {
      this.doorAnim = { ...hs.doorArt, t0: performance.now(), mode: 'open', duration: DOOR_FRAME_MS * 4 };
      await wait(DOOR_FRAME_MS * 4);
      await this.walkThrough(this.state.y, hs.doorArt.y - 8, 'up', 240);
      this.doorAnim = null;
    }
    await this.game.changeMap(hs.to, hs.spawn.x, hs.spawn.y, hs.spawn.facing || 'up', { fast: true });
    this.guard = 0.6;
  }

  async goExit(hs) {
    if (this.busy) return;
    this.busy = true;
    this.guard = 1.2;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.setPromptCached('');
    // Painted exits without a door sprite fade out without the walk-through.
    this.state.x = hs.x;
    sfx('door');
    if (hs.closeDoor) await this.walkThrough(this.state.y, hs.y + 46, 'down', 240);
    await this.game.changeMap(hs.to, hs.toX, hs.toY, hs.toFacing, {
      fast: true,
      doorClose: hs.closeDoor || null,
    });
    this.guard = 0.6;
  }

  async usePortal(hs) {
    if (this.busy) return;
    this.busy = true;
    this.guard = 1.2;
    this.moveTarget = null;
    this.pendingInteract = null;
    this.setPromptCached('');
    sfx('confirm');
    await this.game.changeMap(hs.to, hs.toX, hs.toY, hs.toFacing, { fast: true });
    this.guard = 0.7;
    this.ui.toast(hs.to.startsWith('D') ? 'You step into the dark world.' : 'You return to the light world.');
  }

  // Tile instance edge travel: walk into an edge path band and load the connected
  // tile instance, entering from its opposite edge.
  tileEntry(toId, dir, exitDef = null) {
    if (toId === 'L4-7') {
      if (dir === 'north') return { map: 'encampment', x: 950, y: 1180, facing: 'up' };
      if (dir === 'south') return { map: 'encampment', x: 975, y: 400, facing: 'down' };
      if (dir === 'east') return { map: 'encampment', x: 330, y: 640, facing: 'right' };
      if (dir === 'west') return { map: 'encampment', x: 1820, y: 800, facing: 'left' };
    }
    const target = MAPS[toId];
    if (!target) return null;
    const facing = dir === 'north' ? 'up' : dir === 'south' ? 'down' : dir === 'east' ? 'right' : 'left';
    const g = target.gridWalk;
    if (g) {
      let cell = null;
      // Navi exit.spawn is in the destination instance native grid coords.
      if (exitDef && Array.isArray(exitDef.spawn)) {
        const sc = exitDef.spawn[0] + g.padX;
        const sr = exitDef.spawn[1] + g.padY;
        if (sc >= 0 && sr >= 0 && sc < g.cols && sr < g.rows && !g.solid[sr * g.cols + sc]) cell = { c: sc, r: sr };
      }
      if (!cell) {
        // Fallback: enter from the target's exit on the opposite edge, 2 cells inward.
        const opp = dir === 'north' ? 'south' : dir === 'south' ? 'north' : dir === 'east' ? 'west' : 'east';
        const ex = target.exitDefs?.[opp];
        if (ex) {
          let c = ex.at[0];
          let r = ex.at[1];
          if (opp === 'south') r -= 2;
          else if (opp === 'north') r += 2;
          else if (opp === 'west') c += 2;
          else c -= 2;
          if (c >= 0 && r >= 0 && c < g.cols && r < g.rows && !g.solid[r * g.cols + c]) cell = { c, r };
        }
      }
      if (!cell) {
        const sp = target.spawn || { x: 64, y: 64 };
        return { map: toId, x: sp.x, y: sp.y, facing };
      }
      return { map: toId, x: (cell.c + 0.5) * g.tile, y: (cell.r + 0.5) * g.tile, facing };
    }
    const W = target.worldW || WORLD_W;
    const H = target.worldH || WORLD_H;
    if (dir === 'north') return { map: toId, x: 828, y: Math.round(H - 64), facing: 'up' };
    if (dir === 'south') return { map: toId, x: 765, y: 64, facing: 'down' };
    if (dir === 'east') return { map: toId, x: 64, y: Math.round(H * 0.473), facing: 'right' };
    if (dir === 'west') return { map: toId, x: Math.round(W - 64), y: Math.round(H * 0.473), facing: 'left' };
    return null;
  }

  async travelTile(dir, toId, exitDef = null) {
    if (this.busy || this.game.transitioning) return;
    const dest = this.tileEntry(toId, dir, exitDef);
    if (!dest) return;
    this.busy = true;
    this.guard = 1.2;
    this.moveTarget = null;
    this.path = [];
    this.pendingInteract = null;
    this.setPromptCached('');
    await this.game.changeMap(dest.map, dest.x, dest.y, dest.facing, { fast: true });
    this.guard = 0.7;
    this.busy = false;
    const name = dest.map === 'encampment' ? 'Forest Encampment' : MAPS[dest.map]?.name || dest.map;
    this.ui.toast(name);
  }

  async startMageEvent() {
    if (this.busy || this.state.flags.mage_defeated) return;
    this.busy = true;
    this.guard = 2.5;
    this.moveTarget = null;
    this.path = [];
    this.pendingInteract = null;
    this.setPromptCached('');
    this.state.facing = 'up';
    sfx('hit');
    await this.say('Mage', [
      'You are not supposed to be here.',
      'This forest was never yours to protect.',
    ]);
    await this.say('', [
      'The mage raises a hand. Light gathers, breaks, and the mage falls.',
      'A glowing gem slips from their hand and cracks the ground.',
      'Dark light tears open. A portal stands where the mage fell.',
    ]);
    this.state.flags.mage_defeated = true;
    this.state.flags.portal_open = true;
    this.mageFlash = performance.now();
    sfx('confirm');
    this.ui.updateHud(this.state);
    this.ui.toast('The dark portal is open.');
    this.game.saveNow();
    this.busy = false;
    this.guard = 0.8;
  }

  playDoorClose(pos) {
    if (!pos) return;
    this.doorAnim = { ...pos, t0: performance.now(), mode: 'close', duration: DOOR_FRAME_MS * 4 };
    sfx('door');
  }

  async startOpening() {
    if (this.state.flags.opening_done) return;
    this.busy = true;
    this.guard = 1;
    await wait(120);
    this.setPromptCached('');
    await this.say('', TEXT.opening);
    this.state.flags.opening_done = true;
    if (!this.state.items.some((i) => i.id === 'warm-seed-loaf')) {
      addItem(this.state, 'warm-seed-loaf', 1);
    }
    this.ui.updateHud(this.state);
    this.busy = false;
    this.guard = 0.4;
    sfx('item');
    this.ui.toast('Warm Seed-loaf added to Items.');
    // DRAFT pass 15 (Hour 7): a new journey is saved as soon as the opening ends.
    this.game.saveNow?.();
  }

  playBloom() {
    const petals = [];
    const colors = ['#f4a7c3', '#f7d27a', '#9fe0a0', '#fff3d6'];
    for (let i = 0; i < 46; i++) {
      petals.push({
        x: 1020 + (Math.random() - 0.5) * 220,
        y: 360 + (Math.random() - 0.5) * 110,
        vx: (Math.random() - 0.5) * 80,
        vy: -30 - Math.random() * 85,
        age: 0,
        life: 1.5 + Math.random() * 1.4,
        size: 4 + Math.random() * 6,
        color: colors[i % colors.length],
        rot: Math.random() * Math.PI,
      });
    }
    this.bloom = { petals, age: 0, life: 2.8 };
  }

  // ---------- Update ----------

  update(dt) {
    this.time += dt;
    const now = performance.now();
    const input = this.input;

    if (this.guard > 0) this.guard = Math.max(0, this.guard - dt);

    if (this.doorAnim && this.doorAnim.mode === 'close' && now - this.doorAnim.t0 >= this.doorAnim.duration) {
      this.doorAnim = null;
    }
    if (this.bloom) {
      this.bloom.age += dt;
      for (const p of this.bloom.petals) {
        p.age += dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += 22 * dt;
        p.vx *= 0.995;
      }
      this.bloom.petals = this.bloom.petals.filter((p) => p.age < p.life);
      if (this.bloom.age > this.bloom.life && !this.bloom.petals.length) this.bloom = null;
    }
    if (this.clickMark && now - this.clickMark.t0 > 480) this.clickMark = null;

    // Opening sequence / dialogue: the box owns input.
    if (this.ui.isDialogueActive()) {
      this.moving = false;
      this.moveTarget = null;
      this.pendingInteract = null;
      this.setPromptCached('');
      this.ui.dialogueInput(input);
      return;
    }
    if (this.ui.isPanelOpen()) {
      this.moving = false;
      this.setPromptCached('');
      return;
    }
    if (this.busy || this.game.transitioning) {
      if (!this.scriptedWalk) this.moving = false;
      this.setPromptCached('');
      return;
    }

    const near = this.nearestInRange();
    if (input.pressed('confirm') && near && this.guard <= 0) {
      this.interactWith(near);
      return;
    }

    const dirs = this.guard > 0 ? [] : input.heldDirections();
    const prevX = this.state.x;
    const prevY = this.state.y;
    this.moving = false;
    if (dirs.length) {
      this.moveTarget = null;
      this.path = [];
      this.pendingInteract = null;
      this.clickMark = null;
      this.state.facing = dirs[dirs.length - 1];
      let dx = 0;
      let dy = 0;
      for (const dir of dirs) {
        dx += DIR_VEC[dir].x;
        dy += DIR_VEC[dir].y;
      }
      const len = Math.hypot(dx, dy);
      const bx = this.state.x;
      const by = this.state.y;
      if (len > 0) this.movePlayer((dx / len) * SPEED * dt, (dy / len) * SPEED * dt);
      this.moving = this.state.x !== bx || this.state.y !== by;
    } else if (this.moveTarget && this.guard <= 0) {
      const dx = this.moveTarget.x - this.state.x;
      const dy = this.moveTarget.y - this.state.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 7) {
        this.moveTarget = this.path.length ? this.path.shift() : null;
        this.stuck = 0;
      } else {
        const step = Math.min(dist, SPEED * dt);
        const ux = dx / dist;
        const uy = dy / dist;
        if (Math.abs(dx) > Math.abs(dy)) this.state.facing = dx < 0 ? 'left' : 'right';
        else this.state.facing = dy < 0 ? 'up' : 'down';
        const bx = this.state.x;
        const by = this.state.y;
        this.movePlayer(ux * step, uy * step);
        const moved = Math.hypot(this.state.x - bx, this.state.y - by);
        this.moving = moved > 0.05;
        if (this.moving) this.stuck = 0;
        else {
          this.stuck += dt;
          if (this.stuck > 0.14) {
            if (this.path.length) {
              this.moveTarget = this.path.shift();
            } else {
              this.moveTarget = null;
              this.pendingInteract = null;
            }
            this.stuck = 0;
          }
        }
      }
    } else {
      this.moveTarget = null;
    }

    const movedX = this.state.x - prevX;
    const movedY = this.state.y - prevY;
    if (this.moving) {
      this.walkTime += dt;
      this.walkDist += Math.hypot(movedX, movedY);
    } else {
      this.walkTime = 0;
      this.walkDist = 0;
    }

    this.updateNpcs(dt);

    // Walk-in door triggers: aligned feet reach the threshold, moving into it.
    if (!this.busy && this.guard <= 0) {
      for (const hs of this.map.hotspots) {
        if (Math.abs(this.state.x - hs.x) > DOOR_ALIGN) continue;
        if (hs.kind === 'door' && this.state.y <= hs.y + 8 && (movedY < 0 || this.input.held('up'))) {
          this.enterDoor(hs);
          return;
        }
        if (hs.kind === 'exit' && hs.closeDoor && this.state.y >= hs.y - 12 && (movedY > 0 || this.input.held('down'))) {
          this.goExit(hs);
          return;
        }
      }
    }

    // Clicked a person/hotspot from far away: finish the walk and talk.
    if (this.pendingInteract && !this.busy && this.guard <= 0) {
      const t = this.refreshTarget(this.pendingInteract);
      if (!t) {
        this.pendingInteract = null;
        this.moveTarget = null;
      } else if (t.dist <= t.threshold - 4) {
        this.pendingInteract = null;
        this.moveTarget = null;
        this.interactWith(t);
        return;
      } else if (!this.moveTarget) {
        // keep walking toward the target if the first goal was blocked
        const d = Math.max(1, t.dist);
        const stopAt = Math.max(30, t.threshold - 22);
        const goal = this.nearestWalkable(t.x + ((this.state.x - t.x) / d) * stopAt, t.y + ((this.state.y - t.y) / d) * stopAt);
        if (goal && Math.hypot(goal.x - this.state.x, goal.y - this.state.y) > 8) {
          this.moveTarget = goal;
          this.stuck = 0;
        } else {
          this.pendingInteract = null;
        }
      }
    }

    // Automatic gate and path exits.
    if (!this.busy && this.guard <= 0) {
      for (const hs of this.map.hotspots) {
        const r = hs.autoExit;
        if (!r) continue;
        if (this.state.x >= r.x1 && this.state.x <= r.x2 && this.state.y >= r.y1 && this.state.y <= r.y2) {
          this.goExit(hs);
          return;
        }
      }
    }

    // Map encounter trigger: the first Hollow Husk on the light world path, and the dark-world
    // encounters on D4-6..D4-12 (DRAFT pass 19, F4/F14/F37). Each spot has its own one-time flag.
    const enc = this.map.encounter;
    const encFlag = enc ? enc.flag || 'husk_first_battle_done' : null;
    if (enc && !this.state.flags[encFlag] && !this.busy && this.guard <= 0) {
      if (Math.hypot(this.state.x - enc.x, this.state.y - enc.y) <= enc.radius) {
        this.moveTarget = null;
        this.pendingInteract = null;
        this.setPromptCached('');
        sfx('hit');
        this.game.startBattle({
          enemyId: enc.enemy || 'hollow-husk',
          flag: encFlag,
          winFlag: enc.winFlag || null,
          stay: !!enc.stay,
        });
        return;
      }
    }

    // First approach to the mage clearing opens the portal (draft cutscene).
    const ms = this.map.mageSpot;
    if (ms && !this.state.flags.mage_defeated && !this.busy && this.guard <= 0) {
      if (Math.hypot(this.state.x - ms.x, this.state.y - ms.y) <= ms.radius) {
        this.startMageEvent();
        return;
      }
    }

    // Tile instance edges: walk onto a Navi grid exit cell (or template edge band)
    // and load the connected tile.
    const tileMap = this.map;
    if (tileMap.tile && !this.busy && this.guard <= 0 && !this.ui.isDialogueActive()) {
      if (tileMap.gridWalk) {
        const g = tileMap.gridWalk;
        const c = Math.floor(this.state.x / g.tile);
        const r = Math.floor(this.state.y / g.tile);
        const exDir = tileMap.exitCells?.[c + ',' + r];
        if (exDir) {
          const conn = (tileMap.tile.connections || []).find((x) => x.dir === exDir);
          if (conn && MAPS[conn.to]) {
            this.travelTile(exDir, conn.to, tileMap.exitDefs?.[exDir] || null);
            return;
          }
        }
      } else {
        const W = tileMap.worldW;
        const H = tileMap.worldH;
        const sx = this.state.x;
        const sy = this.state.y;
        let dir = null;
        if (sy <= 28 && sx >= 690 && sx <= 845) dir = 'north';
        else if (sy >= H - 28 && sx >= 760 && sx <= 925) dir = 'south';
        else if (sx <= 28 && sy >= 468 && sy <= 632) dir = 'west';
        else if (sx >= W - 28 && sy >= 490 && sy <= 630) dir = 'east';
        if (dir) {
          const conn = (tileMap.tile.connections || []).find((c) => c.dir === dir);
          if (conn) {
            this.travelTile(dir, conn.to);
            return;
          }
        }
      }
    }

    // Prompt for the nearest thing in reach.
    const t = this.nearestInRange();
    if (t && !this.pendingInteract) {
      this.setPromptCached(t.label, () => this.interactWith(t));
    } else {
      this.setPromptCached('');
    }
  }

  refreshTarget(old) {
    return this.interactables().find((t) => t.kind === old.kind && t.id === old.id) || null;
  }

  // ---------- Render ----------

  render(ctx, view) {
    const map = this.map;
    const s = view.scale;
    const now = performance.now();
    const W = view.w;
    const H = view.h;

    ctx.fillStyle = '#10141a';
    ctx.fillRect(0, 0, W, H);

    // Painted map, drawn in "cover" mode with camera offset.
    const bg = images[map.image];
    const mw = map.worldW || WORLD_W;
    const mh = map.worldH || WORLD_H;
    if (bg) {
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(bg, view.ox, view.oy, mw * s, mh * s);
    }

    // Soft screen-space shade so DOM HUD stays readable on bright corners.
    ctx.imageSmoothingEnabled = false;

    // Biome colour grade (temporary per-biome variant of the forest instance until
    // Navi sends each biome's own tile-instance art).
    if (map.tint) {
      for (const part of map.tint.split('|')) {
        ctx.fillStyle = part;
        ctx.fillRect(0, 0, W, H);
      }
    }

    // World map grid (10x10 tiles).
    if (map.grid) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 10; i++) {
        const gx = Math.round(view.ox + (mw / 10) * i * s) + 0.5;
        ctx.beginPath();
        ctx.moveTo(gx, view.oy);
        ctx.lineTo(gx, view.oy + mh * s);
        ctx.stroke();
        const gy = Math.round(view.oy + (mh / 10) * i * s) + 0.5;
        ctx.beginPath();
        ctx.moveTo(view.ox, gy);
        ctx.lineTo(view.ox + mw * s, gy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Dark portal (after the mage event in the light world; always on in the dark world).
    if (map.portal && (map.regionDark || this.state.flags.portal_open)) {
      this.drawPortal(ctx, view, now, map.portal);
    }

    // Moving glints on the encampment stream.
    if (map.streamGlints) {
      for (const g of map.streamGlints) {
        const t = (now / 1100 + g.o) % 1;
        const a = Math.sin(t * Math.PI);
        const gx = view.ox + (g.x + Math.sin(t * Math.PI * 2) * 12) * s;
        const gy = view.oy + (g.y + Math.cos(t * Math.PI * 2) * 4) * s;
        ctx.fillStyle = `rgba(225, 248, 255, ${0.45 * a})`;
        ctx.fillRect(Math.round(gx), Math.round(gy), Math.max(2, Math.round(14 * s)), Math.max(1, Math.round(2 * s)));
      }
    }

    // Spring pool: small bright pool by the east bridge so the spring hotspot is easy to spot.
    for (const hs of map.hotspots) {
      if (hs.kind !== 'spring') continue;
      const sx = view.ox + hs.x * s;
      const sy = view.oy + hs.y * s;
      const pr = (hs.radius || 44) * s * 0.62;
      const pulse = 0.5 + 0.5 * Math.sin(now / 520);
      ctx.save();
      const pool = ctx.createRadialGradient(sx - pr * 0.25, sy - pr * 0.2, pr * 0.1, sx, sy, pr);
      pool.addColorStop(0, 'rgba(214, 247, 255, 0.95)');
      pool.addColorStop(0.55, 'rgba(98, 178, 214, 0.9)');
      pool.addColorStop(1, 'rgba(34, 92, 128, 0.85)');
      ctx.fillStyle = pool;
      ctx.beginPath();
      ctx.ellipse(sx, sy, pr, pr * 0.52, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, 2.4 * s);
      ctx.strokeStyle = 'rgba(40, 62, 52, 0.75)';
      ctx.stroke();
      const rp = 0.3 + 0.35 * pulse;
      ctx.strokeStyle = 'rgba(250, 253, 255, ' + (0.35 + 0.4 * (1 - pulse)).toFixed(2) + ')';
      ctx.beginPath();
      ctx.ellipse(sx, sy, pr * rp, pr * 0.52 * rp, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Animated fires and lanterns from Navi's fx sheet.
    const fx = images.fx;
    if (fx) {
      for (const f of map.fires) {
        const frame = FX_SEQ[Math.floor((now / f.period + (f.offset || 0)) % FX_SEQ.length)];
        const size = f.size * s;
        drawCell(ctx, fx, frame, 1, 32, 32, view.ox + f.x * s - size / 2, view.oy + f.y * s - size / 2, size, size);
      }
      for (const l of map.lanterns) {
        const frame = FX_SEQ[Math.floor(((now + l.offset) / 160) % FX_SEQ.length)];
        const size = l.size * s;
        drawCell(ctx, fx, frame, 2, 32, 32, view.ox + l.x * s - size / 2, view.oy + l.y * s - size / 2, size, size);
      }
    }

    // Interiors are painted at a larger scale, so characters stand bigger there.
    const interior = map.kind === 'interior';
    const npcSize = interior ? 56 : map.id === 'encampment' ? 54 : NPC_SIZE;
    const npcShadow = npcSize / NPC_SIZE;

    // Y-sorted characters.
    const things = [];
    const agentMap = this.game.admin?.activeAgentsOnMap(this.state.map) || {};
    for (const npc of map.npcs) {
      const roomAny = this.roomAgentAny(npc);
      const agent = roomAny ? (roomAny.paused ? null : roomAny) : agentMap[npc.id];
      if (npc.fairy) {
        things.push({
          y: npc.y,
          draw: () => {
            this.drawFairy(ctx, view, now, npc);
            if (agent) this.drawAgentTag(ctx, view.ox + npc.x * s, view.oy + npc.y * s - 46 * s * npcShadow, this.agentLabel(agent), s);
          },
        });
        continue;
      }
      things.push({
        y: npc.y,
        draw: () => {
          const x = view.ox + npc.x * s;
          const y = view.oy + npc.y * s;
          ctx.fillStyle = 'rgba(10, 10, 16, 0.28)';
          ctx.beginPath();
          ctx.ellipse(x, y + 1 * s, 15 * s * npcShadow, 5 * s * npcShadow, 0, 0, Math.PI * 2);
          ctx.fill();
          const facing = this.npcFacing[npc.id] || npc.facing || 'down';
          const walk = this.npcWalk[npc.id];
          const frame = walk && walk.moving ? Math.floor(walk.dist / NPC_STRIDE) % 6 : 0;
          drawNpc(ctx, npc.sprite, facing, x, y, npcSize * s, frame);
          // DRAFT Navi report #9/#10: every main-world NPC has a name plate.
          this.drawNameTag(ctx, x, y - npcSize * s * 0.98, npc.name || npc.id, s, '#F6ECD8', 'rgba(246, 236, 216, 0.7)');
          if (agent) this.drawAgentTag(ctx, x, y - npcSize * s * 0.98 - 16 * s, this.agentLabel(agent), s);
        },
      });
    }
    const room = this.game.room;
    if (room && room.isLive?.()) {
      for (const p of room.playersOnTile(this.state.map)) {
        things.push({
          y: p.y,
          draw: () => this.drawRemotePlayer(ctx, view, now, p),
        });
      }
    }
    things.push({
      y: this.state.y,
      draw: () => this.drawHero(ctx, view, now),
    });
    things.sort((a, b) => a.y - b.y);
    for (const thing of things) thing.draw();

    // Door open/close animation overlay.
    if (this.doorAnim && fx) {
      const prog = clamp((now - this.doorAnim.t0) / this.doorAnim.duration, 0, 1);
      const step = Math.min(3, Math.floor(prog * 4));
      const col = this.doorAnim.mode === 'close' ? 3 - step : step;
      const size = 62 * s;
      drawCell(ctx, fx, col, 0, 32, 32, view.ox + this.doorAnim.x * s - size / 2, view.oy + this.doorAnim.y * s - size / 2, size, size);
    }

    // Promise-kept bloom over Wren's garden and the promise-tree.
    if (this.bloom) this.drawBloom(ctx, view);

    // Tap-to-move ring.
    if (this.clickMark) {
      const age = (now - this.clickMark.t0) / 480;
      const r = (8 + age * 20) * s;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - age);
      ctx.strokeStyle = '#F5D27A';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(view.ox + this.clickMark.x * s, view.oy + this.clickMark.y * s, r, r * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawHero(ctx, view, now) {
    const s = view.scale;
    const state = this.state;
    const x = view.ox + state.x * s;
    const y = view.oy + state.y * s;
    const sheet = state.hood === 'up' ? images.heroUp : images.heroDown;
    const row = FACE_ROW[state.facing] ?? 0;
    const col = this.moving ? Math.floor(this.walkDist / HERO_STRIDE) % 6 : 0;
    const scaleUp = this.map.kind === 'interior' ? 1.25 : this.map.id === 'encampment' ? 1.2 : this.map.id.startsWith('world-') ? 1.15 : 1;
    const size = HERO_SIZE * scaleUp * s;
    // DRAFT FIX GATE (player hovering): no idle vertical bob. Feet stay planted on the
    // floor baseline, the dark contact shadow sits directly under the feet, and the walk
    // cycle advances by distance so the legs alternate clearly with every step.
    const strideCol = this.moving ? Math.floor((this.walkDist / HERO_STRIDE) % 6) : 0;
    const drawCol = this.moving ? strideCol : 0;

    // contact shadow directly under the feet
    ctx.fillStyle = 'rgba(8, 7, 12, 0.48)';
    ctx.beginPath();
    ctx.ellipse(x, y + 2 * s, 15 * s * scaleUp, 5 * s * scaleUp, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.imageSmoothingEnabled = false;
    drawCell(ctx, sheet, drawCol, row, 32, 32, x - size / 2, y - size * 0.92, size, size);
  }

  drawPortal(ctx, view, now, p) {
    const s = view.scale;
    const x = view.ox + p.x * s;
    const y = view.oy + p.y * s;
    const t = now / 1000;
    const pulse = 1 + Math.sin(t * 3) * 0.06;
    const R = 46 * s * pulse;
    ctx.save();
    const glow = ctx.createRadialGradient(x, y, 2, x, y, R * 2.1);
    if (p.dark) {
      glow.addColorStop(0, 'rgba(255, 120, 110, 0.85)');
      glow.addColorStop(0.45, 'rgba(150, 30, 60, 0.55)');
      glow.addColorStop(1, 'rgba(40, 0, 20, 0)');
    } else {
      glow.addColorStop(0, 'rgba(230, 200, 255, 0.9)');
      glow.addColorStop(0.4, 'rgba(120, 70, 220, 0.6)');
      glow.addColorStop(1, 'rgba(20, 0, 50, 0)');
    }
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(x, y, R * 2.1, R * 1.8, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = t * (p.dark ? -1.6 : 1.4) + (i * Math.PI) / 2;
      ctx.strokeStyle = p.dark ? `rgba(255, 150, 130, ${0.55 - i * 0.08})` : `rgba(210, 170, 255, ${0.65 - i * 0.08})`;
      ctx.lineWidth = Math.max(1.5, 3 * s);
      ctx.beginPath();
      ctx.ellipse(x + Math.cos(a) * R * 0.35, y + Math.sin(a) * R * 0.25, R * (0.9 + i * 0.16), R * (0.55 + i * 0.1), a * 0.6, 0, Math.PI * 1.5);
      ctx.stroke();
    }
    ctx.fillStyle = p.dark ? 'rgba(20, 0, 8, 0.85)' : 'rgba(18, 4, 38, 0.85)';
    ctx.beginPath();
    ctx.ellipse(x, y, R * 0.62, R * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();
    for (let i = 0; i < 8; i++) {
      const a = t * (p.dark ? 2.2 : 1.9) + i * 0.8;
      const rr = R * (0.35 + ((i * 0.37 + t * 0.4) % 1) * 0.85);
      ctx.fillStyle = p.dark ? 'rgba(255, 190, 160, 0.9)' : 'rgba(235, 210, 255, 0.95)';
      ctx.fillRect(x + Math.cos(a) * rr - 1.5 * s, y + Math.sin(a) * rr * 0.7 - 1.5 * s, 3 * s, 3 * s);
    }
    ctx.restore();
  }

  drawFairy(ctx, view, now, npc) {
    const s = view.scale;
    const x = view.ox + npc.x * s;
    const y = view.oy + npc.y * s;
    const t = now / 1000;
    const bob = Math.sin(t * 2.6 + (npc.id === 'tatl' ? 0 : 1.4)) * 5 - 34;
    const size = 30 * s;
    const col = npc.id === 'tael' ? '190, 130, 255' : '255, 228, 120'; // JaySmokey: Tatl gold, Tael purple (Navi report #7)
    ctx.save();
    const glow = ctx.createRadialGradient(x, y + bob * s, 1, x, y + bob * s, 34 * s);
    glow.addColorStop(0, `rgba(${col}, 0.55)`);
    glow.addColorStop(1, `rgba(${col}, 0)`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, y + bob * s, 34 * s, 0, Math.PI * 2);
    ctx.fill();
    const facing = this.npcFacing[npc.id] || npc.facing || 'down';
    drawNpc(ctx, npc.sprite, facing, x, y + bob * s, size, 0);
    this.drawNameTag(ctx, x, y + bob * s - 34 * s, npc.name || npc.id, s, npc.id === 'tael' ? '#D9B8FF' : '#F5D27A', npc.id === 'tael' ? 'rgba(217, 184, 255, 0.8)' : 'rgba(245, 210, 122, 0.8)');
    for (let i = 0; i < 5; i++) {
      const a = t * 1.7 + i * 1.25;
      const rr = (10 + ((t * 14 + i * 9) % 22)) * s;
      ctx.fillStyle = `rgba(${col}, ${0.25 + 0.35 * ((i + 1) / 5)})`;
      ctx.fillRect(x + Math.cos(a) * rr, y + bob * s + Math.sin(a) * rr * 0.7, 2.2 * s, 2.2 * s);
    }
    ctx.restore();
  }

  drawBloom(ctx, view) {
    const s = view.scale;
    const gx = view.ox + 1020 * s;
    const gy = view.oy + 358 * s;
    const fade = clamp(1 - this.bloom.age / this.bloom.life, 0, 1);
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, 230 * s);
    grad.addColorStop(0, `rgba(255, 236, 170, ${0.5 * fade})`);
    grad.addColorStop(0.55, `rgba(244, 167, 195, ${0.22 * fade})`);
    grad.addColorStop(1, 'rgba(244, 167, 195, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(gx - 240 * s, gy - 240 * s, 480 * s, 480 * s);
    for (const p of this.bloom.petals) {
      const a = clamp(1 - p.age / p.life, 0, 1);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.translate(view.ox + p.x * s, view.oy + p.y * s);
      ctx.rotate(p.rot + p.age * 2);
      ctx.fillStyle = p.color;
      const sz = p.size * s;
      ctx.beginPath();
      ctx.ellipse(0, 0, sz, sz * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}

export { HERO_SIZE, NPC_SIZE };
