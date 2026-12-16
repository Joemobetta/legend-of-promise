// Tile map with collision, animated tiles, NPC lookup and trigger lookup.
export class TileMap {
  constructor({ name = '', width, height, ground, tileset, tileSize = 32, npcs = [], triggers = [] }) {
    this.name = name;
    this.width = width;
    this.height = height;
    this.ground = ground;
    this.tileset = tileset;
    this.tileSize = tileSize;
    this.npcs = npcs;
    this.triggers = triggers;
  }

  get pixelWidth() {
    return this.width * this.tileSize;
  }

  get pixelHeight() {
    return this.height * this.tileSize;
  }

  isInside(tx, ty) {
    return tx >= 0 && ty >= 0 && tx < this.width && ty < this.height;
  }

  tileId(tx, ty) {
    if (!this.isInside(tx, ty)) return -1;
    return this.ground[ty * this.width + tx];
  }

  tileDef(tx, ty) {
    const id = this.tileId(tx, ty);
    return id >= 0 ? this.tileset[id] : null;
  }

  isSolid(tx, ty) {
    if (!this.isInside(tx, ty)) return true;
    const def = this.tileset[this.tileId(tx, ty)];
    return !!(def && def.solid);
  }

  entityAt(tx, ty) {
    return this.npcs.find((npc) => npc.x === tx && npc.y === ty) || null;
  }

  blocked(tx, ty) {
    return this.isSolid(tx, ty) || !!this.entityAt(tx, ty);
  }

  draw(ctx, camera, time, viewW = 480, viewH = 320) {
    const ts = this.tileSize;
    const startX = Math.max(0, Math.floor(camera.x / ts));
    const startY = Math.max(0, Math.floor(camera.y / ts));
    const endX = Math.min(this.width - 1, Math.floor((camera.x + viewW) / ts));
    const endY = Math.min(this.height - 1, Math.floor((camera.y + viewH) / ts));
    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        const def = this.tileset[this.tileId(tx, ty)];
        if (!def) continue;
        let image = def.canvas;
        if (def.frames && def.frames.length) {
          const frameTime = def.frameTime || 0.5;
          image = def.frames[Math.floor(time / frameTime) % def.frames.length];
        }
        if (!image) continue;
        ctx.drawImage(image, Math.round(tx * ts - camera.x), Math.round(ty * ts - camera.y), ts, ts);
      }
    }
  }
}
