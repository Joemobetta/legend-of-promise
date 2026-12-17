// Companion Worker for the Legend of Promise shared world room.
// Cloudflare Pages cannot create Durable Objects itself, so this small Worker
// exports the WorldRoom class (defined in public/_worker.js) and owns the
// SQLite-backed Durable Object namespace. The Pages Worker binds to it with
// script_name = "legend-of-promise-world-room".
import { WorldRoom } from '../../public/_worker.js';

export { WorldRoom };

function roomIdFromPath(pathname) {
  const m = pathname.match(/^\/api\/lop\/world\/room\/([^/]+)\/(ws|status)$/);
  if (!m) return null;
  try {
    return decodeURIComponent(m[1]).slice(0, 64) || 'overworld';
  } catch {
    return 'overworld';
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const roomId = roomIdFromPath(url.pathname);
    if (roomId) {
      const ns = env.WORLD_ROOM;
      const stub = typeof ns.getByName === 'function' ? ns.getByName(roomId) : ns.get(ns.idFromName(roomId));
      return stub.fetch(request);
    }
    if (url.pathname === '/health') {
      return Response.json({ ok: true, service: 'legend-of-promise-world-room', durableObject: 'WorldRoom' });
    }
    return new Response('Not found', { status: 404 });
  },
};
