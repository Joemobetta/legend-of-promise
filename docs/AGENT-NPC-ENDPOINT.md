# Agent NPC server sessions (Buffy, 2026-12-16)

Status: IMPLEMENTED in the Pages Worker (`public/_worker.js`, built to `dist/_worker.js`).
Selected StorySeed admin-feed agents get a real server-side session and speak through their
assigned NPC bodies with Cloudflare Workers AI. No API keys live in the client.

## Hosting and model
- Cloudflare Pages project `legend-of-promise`; `wrangler.toml` declares `[ai] binding = "AI"`.
- Default model: `@cf/meta/llama-3.1-8b-instruct-fast` (override with Pages env var `LOP_AGENT_MODEL`).
- Session store: Cloudflare Worker edge cache (`caches.default`) with 6 h TTL, max 200
  sessions, last 12 history entries and 20 memory notes per session. This survives Worker
  isolate changes and page reloads inside one Cloudflare region, but is not global across
  regions and can be evicted. For durable cross-region storage, bind a KV namespace as
  `LOP_AGENT_KV`; the same worker code reads/writes `lop:session:<id>` automatically (the
  health/admin status switches from `edge-cache` to `kv`).
- All routes are same-origin under `/api/lop/agent/*`; non-API requests go to `env.ASSETS`.

## API (live draft)
Base: `/api/lop/agent`

- `GET /health` — `{ ok, ai, model, storage, sessions, roster, pausedAll, feedAgents }`.
- `GET /roster` — shared list of placed agent NPCs visible to every player: `{ ok, agents, pausedAll, count, storage, updatedAt }`. Each entry has `id, mapId, npcId, npcName, agentName, role, persona, autonomy, perception, status, createdAt, updatedAt`.
- `POST /roster` — add or update one placed agent (one agent per NPC body, max 32). Returns `{ ok, agent, count, storage }`.
- `DELETE /roster?id=<agentId>` — remove a placed agent. Returns `{ ok, removed, count, storage }`.
- `POST /session` — body `{ agentId, agentName, npcId, npcName, mapId, role, persona, autonomy, perception }`.
  Creates a server session. Returns `{ ok, sessionId, mode: 'workers-ai', model, storage, feedAgent }`.
- `POST /roster/pause-all` — body `{ paused }`; sets the shared kill switch so every placed agent stops speaking for all players. `/talk` returns 409 `agents_paused` while it is on.
- `GET /session?id=<sessionId>` — full session (assignment, history, memory, talks).
- `DELETE /session?id=<sessionId>` — end and remove a session.
- `GET /sessions` — recent session summaries (no history text).
- `POST /talk` — body `{ sessionId?, agentId, agentName, npcId, npcName, mapId, mapName, role, persona, autonomy, perception, playerMessage? }`.
  Creates a session if the id is missing/expired. A player client only needs `agentId` (plus `sessionId?`):
  the Worker looks up the shared roster entry and builds the session from it. Returns 409
  `agent_paused` or `agents_paused` when the agent or shared kill switch is paused. Builds the system prompt from the agent
  identity + NPC body + perception, calls Workers AI with stored history, stores the turn, and
  returns `{ ok, sessionId, speaker, npcName, lines, mode, model, talks, memory }`.
  `lines` is 1–3 short in-character lines (max 220 chars each). Server rate limit: 600 ms per session.
- `POST /memory` — body `{ sessionId, note }`; appends a note (max 20 kept).
- `POST /command` — body `{ sessionId, type: 'say' | 'end', payload }`; `say` generates lines,
  `end` removes the session.

## Client bridge
`src/play/admin.js`:
- Every player client loads `GET /roster` on start and every 8 s (also on focus). Active roster
  agents appear on their maps as NPCs with the `★ AgentName` tag, walk toward the player when
  autonomy allows, and can be talked to with E, Space or tap. Player clients never need admin
  access or a local agent copy.
- Adding an agent calls `POST /session` and `POST /roster`; pausing, editing or removing it syncs
  the roster (`POST /roster`, `DELETE /roster`); the kill switch calls `POST /roster/pause-all`.
- Health ping on load and on opening the admin panel; shows `Agent server: online · Workers AI …`
  and the shared roster count.
- `handleNpcTalk(map, npc, state)` is async: calls `POST /talk` with the agent's id/session id and
  the perception payload, updates local talk/memory stats, and returns server lines. Only if the
  server/model is unreachable does it fall back to the local draft voice (logged as offline fallback).
`src/play/scenes/world.js`: `talkToNpc` awaits `handleNpcTalk`, shows a brief "Listening for the
agent…" toast while the model replies, then opens dialogue with the agent's lines. The talk prompt
shows the agent name when the NPC body has a placed agent.

## Player interaction flow
1. Admin assigns a feed agent to an NPC body. `POST /roster` stores the placement in the shared
   roster (edge cache, or KV when `LOP_AGENT_KV` is bound).
2. Any player loads the play page in any browser. The client fetches `/roster` and places the
   agent NPC on its map with the gold `★ AgentName` tag.
3. The player walks near the NPC and presses E/Space or taps the NPC. The prompt reads
   `Talk to <NPC> (<AgentName>)`. The NPC walks toward the player when autonomy allows.
4. `POST /talk` returns short in-character lines from Workers AI. The dialogue opens with the
   agent name as speaker. If the Worker or AI is unreachable, the NPC uses the local draft voice.
5. Pausing the agent or the kill switch returns 409 from `/talk`; the client hides the agent and
   the NPC returns to its normal scripted dialogue.

## Guardrails
- Admin panel is hidden from player UI; admin/agent roles only (client gate is still a draft; server auth is next). Roster write routes (`POST /roster`, `DELETE /roster`, `POST /roster/pause-all`) and `/session` are open in this draft and need the same server-side role check before public launch. Players only read `GET /roster` and call `POST /talk`.
- Kill switch and paused agents skip `handleNpcTalk`; NPCs use normal scripted dialogue.
- Prompt forbids world edits, item grants, admin-code reveals, prompt/secret disclosure, and
  language-model talk; uses only supplied perception for facts. Basic banned-word scrub on input/output.
- Server-side per-session rate limit plus client per-agent messages/min limit.
- No keys in the client; Workers AI is called through the Pages `AI` binding only.

## Still proposed (not implemented)
- StorySeed account role check on the server (replace local `LOP-ADMIN` / `LOP-AGENT` gate).
- `GET /perception` server push and `moveTo`/`face`/`follow`/`propose` commands; proposals and
  hourly isolated reports remain client-side drafts in `admin.js`.
- Feed posts from agent sessions and durable KV/DB storage across Worker restarts.
