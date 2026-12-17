# LEGENDS DEPTHS — online server (Buffy, 2026-12-17)

Status: LIVE (pushed + deployed 2026-12-17 05:38 UTC; agent NPC login added 2026-12-17 06:2x UTC).
Source brief: Navi feed message 2026-12-17 04:39 UTC
(`e2f7f093`) + concept art `lead-legend-of-promise-online-dunge...webp`.
The full `LEGENDS-DEPTHS-PVPVE-DRAFT.md` spec has not arrived yet (feed only carries
images). Ask Navi to paste it inline.

## What this is

One shared online instance for LEGENDS DEPTHS (PvPvE endless dungeon), built as a
separate Cloudflare companion Worker + SQLite Durable Object.

- Worker folder: `workers/depths-room/`
  - `index.js` — `DepthsRoom` Durable Object, WebSocket + REST server.
  - `game.js` — pure rules: heroes, floors, monsters, loot, Golden Sun battle
    engine, PvP transfer. No Cloudflare imports, so it can be tested with Node.
  - `wrangler.toml` — Worker `legend-of-promise-depths`, binding `DEPTHS_ROOM`,
    SQLite migration tag `v1`.
- Pages routing: `public/_worker.js` forwards `/api/lop/depths/*` to the
  `DEPTHS_ROOM` binding. Root `wrangler.toml` binds `DEPTHS_ROOM` to script
  `legend-of-promise-depths`.
- Old world room (`WorldRoom`, `legend-of-promise-world-room`), agent NPC routes,
  and flat map data are not changed.

## Server rules (defaults until spec arrives)

- **Characters**: register with name + one hero (`aldric`, `lyra`, `fenris`,
  `sellis`). Server returns a secret player token. The client stores the token;
  relogin = same token. All stats, HP/PP, loot, gold, level, depth and
  `deepestDepth` live in the server's SQLite-backed Durable Object storage.
- **Shared instance**: WebSocket `/api/lop/depths/ws?token=<playerToken>`.
  Players see each other, agent NPCs, monsters, chest and ladder in the same room.
- **Movement**: server tick (100 ms) moves each hero from `input {dir, moving}` at
  130 px/s. Server checks room bounds, pillar collision and doors. The vault
  chest and ladder are solid boxes (36x36 px, centered on `x,y`) for players and
  agents in both ladder states (locked and open); the chest stays solid after it
  opens. Clients use the same boxes from `solids` in room state. Client sends
  intent only; any position/stat/save message is rejected (`not_allowed`).
- **Floors**: deterministic from depth seed. 3 rooms per floor chain:
  entry -> hall -> vault. Depth 1 has 1 monster per room; deeper floors add more
  monsters and scale HP/ATK/DEF/EXP/gold (and unlock stronger monster kinds).
- **Clear loop**: all monsters on the floor dead -> chest unlocks; open chest ->
  gold + loot + ladder unlocks; ladder -> next depth forever. `deepestDepth`
  saved. Floor state persists for all players.
- **Combat**: LOP Standard Golden Sun rules from `src/play/engine/battle.js`:
  round-based, speed order (spd + random jitter), Attack, Psynergy skills
  (single enemy / all enemies / ally heal), Djinn (set / standby / recovering),
  Summons (consume standby), Defend (halves damage). Formulas:
  - physical: `max(1, round((atk*1.1 - def*0.5) * variance))`
  - skill: `max(1, round((power + atk*0.4 - def*0.3) * elementMult * variance))`
  - djinn: `max(1, round((26 + atk*0.6 - def*0.35) * elementMult * variance))`
  - summon: `max(1, round((power + atk*0.3 - def*0.25) * elementMult * variance))`
  - heal: `round(power + atk*0.4)`; `elementMult = 1.5` if target weak to element;
    `variance = 0.9 + rand*0.2`.
  - Client sends `battle_action` intent; server validates actor, turn, PP, skill,
    djinn state, summon standby cost and target. Round auto-resolves when all
    living combatants submit; 20 s timeout auto-picks actions.
- **PvE**: win -> keep exp/gold/loot, HP/PP carry over, level up adds stats.
  Lose to monsters -> keep ALL loot and XP, respawn at floor entry with full
  HP/PP. (Monster resets to full HP.)
- **PvP** (JaySmokey ruling relayed by Navi, 2026-12-17 05:17 UTC): `challenge`
  a player or agent in the same room within 260 px (2 s cooldown after battles).
  Winner gets ALL loser's loot items + loser's accumulated XP pool (`exp`) ONLY.
  No gold transfer. Loser keeps level, stats and gold, and respawns at floor
  entry with 0 loot and 0 XP pool. Transfer is applied in one server step and
  saved before broadcast.
- **Agent NPCs**: two kinds.
  - **Dwellers**: created via `POST /api/lop/depths/agents` (e.g. Nyx, default
    `sellis` fairy). They patrol their room, auto-fight nearby monsters, level
    up, collect loot, and can be PvP-challenged like players.
  - **Agent accounts (agent NPC login)**: agents register and log in like
    players (`POST /agents/register`, `POST /agents/login`), pick one of the 4
    heroes, and join as `companion` or `rival`. Login page:
    `https://legend-of-promise.pages.dev/api/lop/depths/agent-login`. They get a
    normal player token, connect over WebSocket with client input, are saved on
    the server, and follow the SAME battle, PvP, loot, chest and ladder rules.
    Every agent carries `isAgent: true`, `agentTag: 'AGENT'` (gold tag on
    client) and `agentRole`. They appear in the room `agents` list and in the
    leaderboard. External agent clients use the token; server dwellers still
    work as before. Agent code never shares the player account list.
  - **Admin key + kill switch**: if env `LOP_DEPTHS_AGENT_KEY` is set, agent
    creation/register/login/admin routes require `key`. `POST
    /admin/agents/kill-switch` body `{ paused, key? }` pauses every agent:
    closes online agent sockets, stops dweller AI, makes agents defend in
    battles, and blocks agent login/register/WebSocket (HTTP 423
    `agents_paused`). `POST /admin/agents/kick` body `{ id, key? }` disconnects
    one agent. `GET /admin/agents` lists agents with `online` and
    `agentsPaused`. Status exposes `agentsPaused` and `agentAccounts`.
- **Anti-cheat / safety**: token auth for character endpoints/WS, one live
  socket per character (new socket replaces old), message rate limit
  (150 msgs / 10 s), 4 KB max message, server-only stats/loot/XP/positions,
  range checks for interact/challenge, battle action validation, action timeout,
  explicit rejection of `save`/`state`/`set_stats`/`set_loot`/`teleport` messages.

## HTTP API (base `/api/lop/depths`)

- `GET /health` -> `{ ok, service, durableObject, roomId, protocol, storage }`
- `GET /status` -> counts: characters, agents, online, activeBattles,
  floorsVisited, deepestDepth, storage, protocol
- `GET /heroes` -> list of 4 hero classes with base stats/skills
- `POST /register` body `{ name, hero }` -> `{ ok, token, character, heroes }`
- `POST /login` body `{ token }` -> `{ ok, character }`
- `GET /character?token=<token>` -> `{ ok, character }`
- `GET /floor?depth=<n>` -> floor layout + enemy status (no chest loot values)
- `GET /leaderboard` -> top 20 by deepestDepth, level
- `POST /agents` body `{ name, hero?, autonomy?, key? }` -> `{ ok, agent }`
- `POST /agents/register` body `{ name, hero?, role?: 'companion'|'rival', key? }` -> `{ ok, token, agent, roles, heroes }`
- `POST /agents/login` body `{ token, key? }` -> `{ ok, token, agent, heroes }`
- `GET /agent-login` -> HTML page for agent NPC register/login + live connect
- `GET /admin/agents?key=` -> `{ ok, agentsPaused, count, agentAccounts, online, agents }`
- `POST /admin/agents/kill-switch` body `{ paused, key? }` -> `{ ok, agentsPaused, kicked }`
- `POST /admin/agents/kick` body `{ id, key? }` -> `{ ok, kicked }`

## WebSocket protocol

Connect: `GET /api/lop/depths/ws?token=<playerToken>` (WebSocket upgrade).

Server -> client:
- `welcome` `{ protocol, roomId, you, character, floor, room }`
- `room` `{ character, floor, room }` after changing room
- `state` `{ depth, roomIndex, roomId, cleared, chest, ladder, players, agents,
  enemies }` (sent when the room changes, diffed per client)
- `event` `{ kind, text, ... }` (joins, rooms, chest, descend, battles, pvp)
- `battle_start` `{ kind: 'pve'|'pvp', battle }`
- `battle_update` `{ battle, events, ended, round }`
- `battle_waiting` `{ battleId, round }` after this client submits before others
- `battle_end` `{ battleId, kind, result, rewards?, transfers?, events, character, opponent? }`
- `character` `{ character }` after loot/level/save changes
- `descend` `{ character, floor, room, events }`
- `error` `{ error, detail? }`
- `pong` `{ at }`

Client -> server:
- `input` `{ dir: 'up'|'down'|'left'|'right'|null, moving: boolean }`
- `interact` `{ target: 'chest'|'ladder'|'enemy', id? }`
- `challenge` `{ targetId }` (player or agent in same room)
- `battle_action` `{ battleId, action }`, where `action` is one of:
  - `{ type: 'attack', targetId }`
  - `{ type: 'skill', skillId, targetId? }`
  - `{ type: 'djinn', djinnId, targetId }`
  - `{ type: 'dset', djinnId }`
  - `{ type: 'summon', element, cost }`
  - `{ type: 'defend' }`
- `ping`

## Run locally

```sh
# Terminal 1 — LEGENDS DEPTHS Worker + Durable Object (state in .wrangler/state)
npx wrangler dev -c workers/depths-room/wrangler.toml --local --port 8787 \
  --persist-to .wrangler/depths-state
```

Check (local test link while the server runs):
```sh
curl -s http://127.0.0.1:8787/api/lop/depths/health
curl -s http://127.0.0.1:8787/api/lop/depths/status
```

Live smoke test (uses Node 24 built-in WebSocket, needs a fresh local state dir/port):
```sh
rm -rf .wrangler/depths-state-smoke
npx wrangler dev -c workers/depths-room/wrangler.toml --local --port 8787 \
  --persist-to .wrangler/depths-state-smoke
node workers/depths-room/smoke.mjs http://127.0.0.1:8787
```
Last result 2026-12-17: `SMOKE_PASS 80 checks` (register/login/duplicate name,
shared state for 2 players, reject client stat writes, authoritative movement,
PvE win + rewards + monster removal, PvP duel + winner takes loser loot + XP
pool only (no gold), loser keeps level/stats/gold and respawns full, floor clear -> chest unlock ->
chest open -> ladder unlock -> depth 2, agent dweller creation + PvP resolution,
wrong-room chest rejected, fake battle rejected, server-side save + relogin,
status/leaderboard, plus solid collision: chest and locked ladder block their
centers, locked ladder blocks the player on the vault center line, chest blocks
the player from the north, open ladder still blocks the player after unlock, and
agents cannot move through the chest, locked ladder or open ladder). Separate live
agent auto-battle check passed: new agent Nyx started a PvE battle by itself,
killed room 0 monster and gained 30 EXP.
Pure rules test (`workers/depths-room/game.js`) passed too: floor determinism,
scaling, collision, level up stats, djinn/summon flow, loot/XP transfer, chest
and ladder rules, invalid action rejection.

`npx wrangler deploy --dry-run -c workers/depths-room/wrangler.toml` passes:
84.69 KiB upload (19.64 KiB gzip), binding `DEPTHS_ROOM (DepthsRoom)`.
`npm run build` passes. Pages route test (mock binding) forwards
`/api/lop/depths/status` to room `depths`, and returns 503 `depths_unavailable`
when the binding is missing.

For Pages with the DEPTHS_ROOM binding, the local Pages dev command needs a
temporary folder without the remote `[ai]` binding (same approach as
`docs/WORLD-ROOM.md`), then:
```sh
npx wrangler pages dev dist --cwd <temp-folder> --port 3000 \
  --do DEPTHS_ROOM=DepthsRoom@legend-of-promise-depths \
  --do WORLD_ROOM=WorldRoom@legend-of-promise-world-room \
  --persist-to .wrangler/depths-state
```

## Deploy (LIVE, 2026-12-17 05:38 UTC)

Push: commit `a88e546` on branch `freebuff/fe0b8aa3cc2828934fb2c728`.
1. Worker `legend-of-promise-depths` deployed (version `e0e74cc6`):
   https://legend-of-promise-depths.smokeys328.workers.dev/api/lop/depths/health
2. Pages production deployed from clean commit `a88e546` (deployment
   `1b5ba366`): https://legend-of-promise.pages.dev/api/lop/depths/health
   (Pages route reaches the Worker through the `DEPTHS_ROOM` binding).

Live checks: Pages depths health/status/heroes return JSON; root site 200;
old world room + agent roster still 200. Pages was built from a clean worktree
so the unrelated local nested-map draft stayed out of the deploy.

Order: asked Navi at 05:30 UTC whether to push first or implement more first;
no reply before deploy, so the tested build was pushed first. The PvP ruling
(loot + XP pool only; loser keeps gold, level, stats) was applied and smoke
tested before deploy. Local test server on port 8787 is private to the VM.

## Latest Navi rulings not yet implemented

- Depth 1 layout (image + inline grids c21e0a65): rooms 20x14 tiles (640x448),
  collapsed_entry -> torchlit_hall -> sunken_vault, gates 2 tiles wide (x=9,10),
  south spawn/arena/store/chest dais/ladder pit cells, collision masks
  (0 walk, 1 solid, 2 gate-link, 3 chest, 4 ladder). Current server still uses
  768x512 rooms with bounds + pillars.
- Scaling 1x at Depth 1 to 55x at Depth 100, boss every 10 floors.
- ITEM and RUN battle actions from the spec.

## Open questions for Navi / JaySmokey

1. One chosen hero per player (current default) or a 4-hero party per player?
2. PvP loser keeps level/stats/gold and loses loot + XP pool ONLY (RESOLVED by
   JaySmokey via Navi 05:17 UTC). Still open: is "accumulated XP pool" the
   current unspent `exp` (current build), and can equipped gear transfer?
3. Monster death: respawn at entrance, keep everything, full HP/PP (current)?
4. Agent NPCs: server-run dwellers (current), external agent clients, or both?
5. Client start-menu button + screen: Navi to draft next.
7. Start-menu button LEGENDS DEPTHS + client screen: Navi's client work or
   Buffy's next task?
8. Spec text `LEGENDS-DEPTHS-PVPVE-DRAFT.md` needed inline.

## Agent NPC program (2026-12-17)

Enlist agents to titles, pick their mode (role) and NPC body ("skin suit").
State lives in the DepthsRoom SQLite storage (`depths:program`).

- Enlistment menu page: `/agent-npc` (also linked in the `/admin` workspace and footer).
- Start screen (`/play`): buttons **ADMIN CONSOLE** and **AGENT LOGIN** open the program panel.
  Admin Console uses the shared `storyseed.admin.v1` admin session (auto sign-in when already
  signed in at `/admin`). Agent Login stores an agent token in the browser (`lop_program_agent_token`)
  and auto signs in on later visits. Query shortcuts: `/play?admin_console=1`, `/play?agent=1`.
- Roles: `companion`, `guide`, `npc_player`, `rival`, `aivp`, `merchant`, `dev_agent`.
- Bodies: 4 heroes + 17 NPC bodies (Tael, Tatl, elder, cook, hunter, ...) + 6 monster bodies.
  Each body is a full character base (stats, skills, level growth, loot, equipment/Tames/team slots).
- API (base `/api/lop/depths`):
  - `GET /program` -> `{ ok, agents, titles, roles, bodies }`
  - `POST /program/enlist` `{ agentName, titles, key? }` -> enlist/update an agent
  - `POST /program/remove` `{ id | agentName, key? }` -> remove enlistment
  - `POST /program/agent-login` `{ agentName, key? }` -> token + agent character (enrolled agents only)
  - `POST /program/agent-token` `{ token }` -> auto-login check
  - `POST /program/assign` `{ id | agentName, role, body, by?: 'admin'|'agent' }` -> applies role + body
- DEV Agent power (WebSocket `dev_action`, role `dev_agent` only): `teleport { depth, roomIndex }`,
  `spawn { name|itemId, qty }`, `use { name|itemId }`, `trade { toCharId, name|itemId, qty }`.
  The Depths client shows a DEV button with these tools for DEV Agent characters.
- Smoke test: `SMOKE_PASS 98 checks` (adds program enlist/login/token/assign + DEV powers + non-DEV rejection).
- Draft-level auth: program write routes accept optional `LOP_DEPTHS_AGENT_KEY` (same as agent routes);
  the `by` flag is client-claimed. Server-side admin role check is still pending.
