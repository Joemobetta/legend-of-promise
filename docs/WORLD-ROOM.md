# Shared world room (Durable Object) — Buffy, 2026-12-16

Status: implemented and reviewed locally, not pushed or deployed.
Last review: 2026-12-17 (no-human agent loop added, roster sync guards added,
room Worker `wrangler deploy --dry-run` passed).

## What it is
One Durable Object class, `WorldRoom`, runs one shared room for the current
overworld/encounter tile set. The default room id is `overworld`. The room holds:

- connected players: `id`, `name`, `tile`, `x`, `y`, `facing`, `moving`
- placed agent NPCs from the shared agent roster: `id`, `npcId`, `name`, `tile`,
  `x`, `y`, `facing`, `moving`, `paused`, `role`, `autonomy`, `lastObservedAt`
- recent talk/event log (last 50 events, last 20 sent in snapshots), including
  `observe` events written while no human is online
- agent conversation sessions for room talk (stored in the room, not the old
  edge-cache session store)

Room state is stored in the Durable Object's SQLite-backed storage through the
Durable Object storage KV API (`room:players`, `room:agents`, `room:log`,
`room:meta`, `room:roster`, `room:sessions`). A restart or hibernation wake
reloads the state from storage. A player who disconnects or reconnects with the
same token keeps their saved tile, position and facing; only connected players
are shown in the room snapshot and player count.

## WebSocket route and protocol
Route: `GET /api/lop/world/room/<roomId>/ws?name=<name>&token=<token>`
(WebSocket upgrade). The Pages Worker syncs the current shared roster to the
room, then forwards the request to the Durable Object.

- `token` is a simple per-tab player token. The same token reconnects as the
  same player. `name` is the display name. This is draft auth, not a secret.
- The Durable Object uses the WebSocket Hibernation API:
  `ctx.acceptWebSocket(server)`, `webSocketMessage`, `webSocketClose`,
  `webSocketError`, and `serializeAttachment({ playerId, name })`.
- On join the server sends a full `snapshot` (`you`, `players`, `agents`, `log`).
- Server broadcasts: `player_join`, `player_move`, `player_leave`, `roster`,
  `agents`, `agent_update`, `talk`, `talk_error`.
- Client sends: `hello` / `npc_homes` (initial NPC positions for the tile),
  `move` (`tile`, `x`, `y`, `facing`, `moving`), `talk` (`agentId`, `npcId`,
  `requestId`, `message?`, `perception?`), `ping`.
- `GET /api/lop/world/room/<roomId>/status` returns player/agent counts,
  `sockets`, `observing`, `lastObservedAt` and the next alarm time.

## Agent NPCs in the room
- The Pages Worker pushes the shared roster to the room on roster changes and
  before each WebSocket join (`POST /sync-roster` internally).
- Active agents spawn in the room on their roster tile. The first player on that
  tile sends NPC home positions in `hello`, so agents start on their NPC body.
- A Durable Object alarm ticks every 1 second while a player is connected.
  Agents walk toward a nearby player on the same tile (stop at 56 px) and face
  the player. With no nearby player, agents patrol around their NPC home point
  (within 72 px) and rest briefly between walks.
- When no human is connected, the alarm keeps running on a slower tick (every
  10 seconds) so active agents continue to patrol, play and observe the world.
  The alarm only stops when every agent is paused or removed.
- About once a minute each active agent records a small world observation
  (`at`, `tile`, `x`, `y`, `playersOnline`, `playersHere`, `peersOnTile`,
  `patrol`) in its room state. When no human is online, one agent per minute
  also adds an `observe` event to the room log (round-robin across agents). The
  next talk request includes the agent observation and recent room events in
  the perception data so the agent can speak about what it saw.
- Roster sync keeps the room roster when a Pages isolate sends an empty roster
  with no `updatedAt` (cold cache), ignores older syncs, and skips a rewrite
  when nothing changed so agent motion is not reset on every player join.
- Talk requests from the room reuse the existing agent session helpers
  (`makeSession`, `generateReply`, `buildSystemPrompt`, `cleanReply`) and the
  Worker `AI` binding. If the AI binding is missing or fails, the room returns a
  short local fallback line so talk still works. The reply is broadcast to every
  player in the room and added to the room log.

## Game flag
The room is behind `?room=1` (also `?room=true`, `?room=live`, `?room=on`).
Without the flag the game keeps the exact existing offline behaviour.

With the flag:
- The client connects to `/api/lop/world/room/overworld/ws`.
- Other players on the same tile draw as hero sprites with name tags.
- Placed agents on the same tile draw at room positions with the gold
  `★ AgentName` tag and walk from room updates.
- Talking to a placed agent sends a room `talk` request. The reply opens the
  dialogue for the talker and shows in the room HUD/toast for other players.
- A small room HUD shows `Room: live, N players` and the last talk lines.
- If the room cannot connect, the client shows `Room: offline` and the normal
  offline agent/scripted behaviour stays in place.
- The admin panel shows `Live room: Room: live, N players` (or `Room: off` /
  `Room: offline`).

Optional URL params: `?room=1&name=Buffy&roomId=overworld`.

## Cloudflare config and plan requirements
Cloudflare Pages cannot create or deploy a Durable Object inside a Pages
project. The Durable Object must live in a separate Worker and be bound to
Pages with `script_name`.

- `public/_worker.js` (Pages Worker entry) exports `WorldRoom` and handles
  `/api/lop/world/room/<roomId>/ws` and `/status` through `env.WORLD_ROOM`.
- `workers/world-room/index.js` is the companion Worker entry. It re-exports
  `WorldRoom` from `public/_worker.js`.
- `workers/world-room/wrangler.toml` declares the Worker, the `AI` binding, the
  `WORLD_ROOM` binding, and the SQLite migration tag:
  `tag = "v1"`, `new_sqlite_classes = ["WorldRoom"]`.
- Root `wrangler.toml` (Pages) binds `WORLD_ROOM` to class `WorldRoom` in
  `script_name = "legend-of-promise-world-room"`.

Plan requirements:
- Durable Objects are available on both Workers Free and Workers Paid plans.
- This project uses the Workers Paid plan (confirmed by Smokey), so the room
  Worker can use SQLite-backed Durable Objects and paid-plan limits. Only
  SQLite-backed Durable Objects are available on the Free plan; this room uses
  SQLite (`new_sqlite_classes`).
- The WebSocket Hibernation API is used so idle rooms do not stay billed for
  duration while sockets sleep. The empty-room agent loop wakes the Durable
  Object every 10 seconds and writes state about once a minute per room. On the
  paid plan, Durable Object requests beyond the monthly included amount are
  cheap but not free; pause all agents (`POST /api/lop/agent/roster/pause-all`)
  to stop the loop completely when you want the room fully idle.
- Workers AI has its own limits and billing. The room calls Workers AI only on
  talk requests (not on agent ticks) and falls back to local lines if the AI
  binding is unavailable.

## Run locally
Use the Wrangler CLI (not installed in package.json; use `npx wrangler` or a
local Wrangler binary). Build the Pages output first:

```sh
npm run build
```

Terminal 1 — companion Durable Object Worker:

```sh
npx wrangler dev --config workers/world-room/wrangler.toml --local --port 8787 --persist-to .wrangler/state
```

`--local` turns off the remote Workers AI connection, so local room talk uses
the built-in fallback reply. A deployed Worker uses the real `AI` binding.

Terminal 2 — Pages app with the Durable Object binding:

```sh
npx wrangler pages dev dist --port 3000 --do WORLD_ROOM=WorldRoom@legend-of-promise-world-room --persist-to .wrangler/state
```

Local note: in the build VM, `wrangler pages dev` failed when it tried to open
the remote `[ai]` binding (`edge-preview` API access error). To run the Pages
server locally here, use a temporary folder that symlinks or copies `dist` and
has a `wrangler.toml` with the `WORLD_ROOM` binding and no `[ai]` section, then
run `wrangler pages dev dist --cwd <temp-folder> --port 3000 --do WORLD_ROOM=WorldRoom@legend-of-promise-world-room --persist-to <project>/.wrangler/state`.

Open two browser tabs or contexts at 390x844:

```
http://localhost:3000/play?room=1&name=Buffy
http://localhost:3000/play?room=1&name=Navi
```

The room uses the shared roster from `/api/lop/agent/roster`. To place an agent
for local testing, open the admin panel (`?admin=1`, code `LOP-ADMIN`) and add
an agent to an NPC, or POST to `/api/lop/agent/roster`.

## Pre-deploy check
Run the room Worker dry-run before deploy (it does not deploy anything):

```sh
npx wrangler deploy --dry-run -c workers/world-room/wrangler.toml
```

Last result (2026-12-17): exit 0, 34.76 KiB upload (9.51 KiB gzip), bindings
`WORLD_ROOM` (WorldRoom Durable Object) and `AI` (Workers AI). The bundle
imports `public/_worker.js` and includes no extra modules.

The 2026-12-17 review also fixed these room behaviors:
- The Durable Object constructor re-arms the agent alarm on wake, so an emptied
  or restarted room with active agents still starts the observe loop.
- `webSocketClose` now sends a close frame back, so clients get a clean close
  event (code 1000) and can reconnect.
- Roster sync ignores stale or empty-unknown rosters and skips unchanged
  rewrites, so a cold Pages cache cannot wipe placed agents and joins do not
  reset agent motion.

Deploy order:
1. Deploy the companion Worker: `npx wrangler deploy -c workers/world-room/wrangler.toml`.
2. Deploy Pages (the Pages binding refers to script `legend-of-promise-world-room`).

## Still needed from Smokey / before launch
- Deploy the companion Worker first so the `legend-of-promise-world-room`
  script and `WorldRoom` namespace exist, then deploy Pages with the binding.
- Confirm Workers AI is enabled for the account (the room Worker declares `[ai]`).
- Add server-side auth for roster writes and room tokens (current gate is draft
  client-side; room token is only a player identifier).
- Decide whether one room (`overworld`) is enough or rooms should be split per
  tile/biome; the route already accepts any `<roomId>`.
- Optional: bind `LOP_AGENT_KV` for durable cross-region roster/session storage
  (room state itself is already in Durable Object SQLite).
- Confirm whether preview deployments should share the live room or use a
  separate room id.
