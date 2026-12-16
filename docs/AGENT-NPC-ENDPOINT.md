# Agent NPC endpoint — draft interface (Buffy, 2026-12-16)

Status: DRAFT. No live agent endpoint exists yet. The play slice uses in-engine scripted
personas and exposes the same data shapes so an external agent service can drive an NPC later.
Never put API keys or tokens in the client.

## Roles and auth (final needs StorySeed server check)
- `admin`: manage agents, kill switch, schedule, approve/reject proposals.
- `agent`: read assigned body + perception, talk, move/act within autonomy, create proposals.
- Draft client gate (`?admin=1`, local codes) is not security. Replace with a server session
  check (StorySeed account role) before real agent control ships.

## Server endpoints (proposed)
Base: `/api/lop/agent` (StorySeed server, session cookie or server-to-server token).

- `POST /session` — start agent session. Body `{ agentId, npcBody, mapId, autonomy, perception, roleToken }`.
  Returns `{ sessionId, expiresAt }`.
- `GET /perception?agentId=&sessionId=` — returns the perception payload (same shape as
  `window.lop.admin.perceive(agentId)` in `src/play/admin.js`): timestamp, perception level,
  agent, map, timeOfDay, weather; for nearby/full: player stats/pos/party, nearby NPCs/hotspots;
  for full: inventory, quest, flags, discovered tiles, viewport and recent dialogue.
- `POST /command` — commands from the agent: `{ sessionId, agentId, type: 'say' | 'moveTo' | 'face' | 'emote' | 'follow' | 'propose' | 'end', payload }`.
  The server checks autonomy: `observe` only reads, `talk` may say, `move` may moveTo/follow,
  `act` may use reactions, `develop` may also propose. Direct world edits are never accepted.
- `POST /memory` — append compact memory notes per agent/player (`{ agentId, playerId, note, tags }`).
  Server-side storage so agents persist across players; local draft keeps memory in localStorage.
- `POST /session/report` — hourly isolated run summary: bugs, balance notes, proposals, map checks.
  Goes to the admin queue, plus a short summary post to the feed.
- `POST /proposals` — create proposal `{ agentId, title, detail, context }`. Admin approves/rejects only.

## Client bridge (already available for the draft)
`window.lop.admin` in `src/play/admin.js`:
- `perceive(agentId)` → perception payload
- `handleNpcTalk(map, npc, state)` → persona lines + memory (local)
- `propose(agentId, title, detail)` / `draftProposal(agentId)`
- `runAgentSession(trigger)` → isolated read-only map checks + report
- `setKillSwitch(true|false)` → pauses/fallbacks all agents to scripted NPCs

## Guardrails
- Hidden from player UI; admin/agent roles only.
- Kill switch pauses every agent; NPC falls back to scripted lines when an agent is offline/paused.
- Rate limit per agent (default 8 messages/min), content filter, no spending/deleting.
- Hourly agent runs use an isolated save and never touch live player saves.
- No keys in client; all provider keys stay on the server.
