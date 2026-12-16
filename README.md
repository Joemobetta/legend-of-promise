# Legend of Promise

The web shell for **Legend of Promise**, a StorySeed title. This turn builds only the shell and sign-ins. It includes no story prose and no artwork.

## Run locally

Use Node.js 22 or newer.

```bash
npm install
npm run dev       # local dev server
npm run typecheck # TypeScript check
npm run build     # type check + static build in dist/
npm run preview   # serve dist/ locally
```

Routes:

| Path | Screen |
| --- | --- |
| `/` | Home with the title and **Play** |
| `/read` | Reader. Shows **No chapters yet** while `saga.json` has no chapters. |
| `/account` | Player sign up, sign in, and sign out |
| `/hero` | Hero animator preview: every clip, hood down/up, 8-way facing |
| `/admin` | Admin sign in, Studio, and agent console |

## Deploy to Cloudflare Pages

1. Connect the GitHub repo `Joemobetta/legend-of-promise` in Cloudflare Pages.
2. Use these build settings:
   - Framework preset: **Vite**
   - Build command: `npm run build`
   - Output directory: `dist`
   - Node version: **22** or newer
3. No environment variables are needed for the shell. Optional: set `VITE_ADMIN_PASSCODE` to replace the local preview admin passkey at build time.
4. Deploy.

`public/_redirects` adds a single-page fallback so `/read`, `/account`, and `/admin` also work on a page reload. The build is static and needs no server or backend to run.

## Story data

`src/story/saga.json` holds the empty shape only:

```json
{
  "title": "Legend of Promise",
  "chapters": []
}
```

The reader and Studio read this file. No sample or placeholder story text is committed. Field notes also live in `src/story/types.ts`.

| Record | Fields |
| --- | --- |
| Root | `title`, `chapters` |
| Chapter | `id`, `number`, `title`, `startScene`, `scenes` |
| Scene | `id`, optional `title`, `text`, `choices` |
| Choice | `label`, `next` |

Notes for whoever adds the story:

- `chapter.id` is unique. `chapter.startScene` is the id of the scene where the chapter opens. If it is missing or does not match, the reader starts at the chapter's first scene.
- `scene.id` is unique across the whole saga. `choice.next` is the id of the scene a choice opens. It can point to a scene in the same chapter or in a later chapter.
- A scene with an empty `choices` list shows an end-of-scene state with **Start over** and **Back to home**.
- A choice whose `next` id is not in the file shows as disabled with **Not connected yet**.
- Scene text is escaped before display. Blank lines split the text into paragraphs.
- When `chapters` is empty, the reader shows the title and **No chapters yet**.

The chapter/scene shape is in `src/story/types.ts`. The loading helpers are in `src/story/index.ts`.

## Admin and accounts: local stand-ins

The private source repo `Joemobetta/storyseed-app` returned 404 from this environment, and no Supabase URL, anon key, or StorySeed admin code was available. This version therefore uses the closest local match. None of the local stores sync between devices or provide server-side security.

### Admin

- Sign in at `/admin` with the admin passkey. With no `VITE_ADMIN_PASSCODE` set, the local preview passkey is `promisekeeper`, and the sign-in card displays it.
- The admin session and the agent list share the browser storage key `storyseed.admin.v1`, through `src/platform/admin.ts` and `src/platform/agentConsole.ts`.
- The stored record has `version`, `session`, and `agents`. Signing out clears `session` and keeps `agents`.
- Admin sign-in stays after a reload. **Sign out** returns to the sign-in card.
- This is a browser-side gate only. The passkey is in the client bundle, so it is not real admin security. Connect the StorySeed admin and Supabase Auth before treating it as protected.

Assumptions made because the private admin source was not readable:

- **Admin login fields:** one **Admin passkey** field. No email field.
- **Agent settings:** `Preset` (`quick`, `balanced`, `deep`), `Creativity` (0–100), `Reply length` (`short`, `medium`, `long`), and `Story memory` (on/off). Each agent also has a `name`, `brief`, `createdAt`, and `updatedAt`.
- **Agent actions:** create, list, open details, remove with a confirm step. Agents survive a reload. Data is saved in the same `storyseed.admin.v1` browser record.
- **Studio (`src/platform/contentForm.ts`):** read-only. Shows story title, chapter and scene counts, the current `saga.json`, and field notes. It does not write to `saga.json`.
- **Image preview (`src/platform/imageUpload.ts`):** choose a local image up to 3 MB and preview it. No upload happens and no image is saved or bundled.
- **Admin shell (`src/platform/adminScreen.ts`):** signed-in workspace with **Studio** and **Agents** tabs.

### Players

- Sign up at `/account` with a name or email and a password of at least 8 characters. The player is signed in after sign up.
- Sign in and sign out from `/account`. The top bar shows the player name or email and links to the account screen.
- Accounts are saved in `legend-of-promise.players.v1`. The session is saved in `legend-of-promise.player.session.v1`. A reload keeps the player signed in.
- Passwords are stored only as salted PBKDF2-SHA-256 hashes in the browser. They are never stored in plain text.
- This is a local stand-in for Supabase accounts. It is honest about what it is in the UI: **Preview accounts are saved in this browser only.**

### Replacing the stand-ins with Supabase

When the owner provides the StorySeed Supabase project URL, anon key, and the relevant Golden Clouds auth code:

1. Put `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Cloudflare Pages environment variables (and a local `.env`, which is ignored by git).
2. Replace the storage calls in `src/platform/playerAccounts.ts` with Supabase Auth calls.
3. Replace the admin passkey gate in `src/platform/admin.ts` with the StorySeed admin auth.
4. Move agents from the local `storyseed.admin.v1` store to the StorySeed backend table or API.

## Project map

```text
index.html
public/_redirects                 SPA fallback for Cloudflare Pages
src/main.ts                       Router and global link handling
src/styles.css                    Parchment and antique brass theme, 360 px layout
src/story/
  saga.json                       Empty story data: title + chapters
  types.ts                        Documented chapter, scene, and choice fields
  index.ts                        Story loading and scene lookup helpers
src/screens/
  home.ts                         Title screen with Play
  reader.ts                       Reader and empty state
  account.ts                      Player sign up, sign in, sign out
src/game/
  heroAnimations.ts               GBA hero sheet grid, 8-way mirror, clip manifest
  heroAnimator.ts                 Nearest-neighbor canvas player (32 px field, 64 px battle)
src/platform/
  admin.ts                        Admin key, shared store, session, sign-in screen
  adminScreen.ts                  Signed-in admin shell with Studio/Agents tabs
  agentConsole.ts                 Agent create/list/open/remove and agent settings
  contentForm.ts                  Studio story status and field notes
  imageUpload.ts                  Local image preview
  playerAccounts.ts               Local player accounts with hashed passwords
src/ui/
  chrome.ts                       Shared top bar, footer, HTML escaping
  context.ts                      Screen context type
public/assets/hero/               Hero sprite sheets (see Hero animator below)
```

## Hero animator (GBA field standard)

`/hero` plays the hero clips on a canvas. The art standard from Navi is:

- Field cells: 32×32 px. Battle cells: 64×64 px. Feet soles end on pixel row 29 of a field cell (baseline line y = 30); battle doubles both to row 59 and y = 60. Body centre is x = 16 (x = 32 for battle).
- Scaling is integer nearest-neighbor only: 32 px cells at 8×, 64 px cells at 4×. CSS uses `image-rendering: pixelated`. No smooth scaling.
- Drawn facings: S, SE, E, NE, N. The engine mirrors SE, E and NE for SW, W and NW.
- Timing: idle 4 frames at 4 fps (loop), walk 6 frames at 10 fps (loop, ~100 ms/frame), run 6 frames at 15 fps (loop), actions 6 frames each (play once), battle 6 frames at 8 fps (loop).

Placeholder sheets in-engine (Navi, 15:58 UTC; 4-row, kept until the corrected walk sheets land):

| File | Grid | Status |
| --- | --- | --- |
| `legend-of-promise-hero-hood-down-anim-gba32.png` | 6×4 of 32 | Placeholder idle + walk, hood down. Rows: DOWN, UP, LEFT, RIGHT. Idle = col 0; walk = cols 0–5 at 10 fps. |
| `legend-of-promise-hero-hood-up-anim-gba32.png` | 6×4 of 32 | Same rows and timing for hood up. |

Idle and Walk play for all 8 facings. On the placeholder sheets, S = DOWN, N = UP, W = LEFT, E = RIGHT, and diagonals use the side rows (SE/NE = RIGHT, SW/NW = LEFT). When a corrected walk sheet is loaded, the engine uses it instead of the placeholder automatically.

Still expected from Navi (buttons stay disabled and show the file name until the sheet lands):

| File | Grid | Contents |
| --- | --- | --- |
| `lop-hero-hood-down-walk.png`, `lop-hero-hood-up-walk.png` | 6×6 of 32 | Corrected walk + idle, rows S/SE/E/NE/N/W (SW/NW mirror SE/NE), idle = col 1, walk = cols 0–5 at 10 fps |
| `lop-hero-hood-down-run.png`, `lop-hero-hood-up-run.png` | 6×6 of 32 | Run, rows S/SE/E/NE/N/W (SW/NW mirror SE/NE), 6 frames, 15 fps |
| `lop-hero-hood-down-actions.png`, `lop-hero-hood-up-actions.png` | 6×6 of 32 | Rows: attack, cast/Listen, interact, hurt, victory, defeat (facing S) |
| `lop-hero-hood-down-battle.png`, `lop-hero-hood-up-battle.png` | 6×2 of 64 | Row 1 battle front, row 2 battle back |

The grid, anchor and clip list live in `src/game/heroAnimations.ts`. To change a sheet layout, edit that file only.

Navi's 32 px test conversions are bundled as `legend-of-promise-hero-hood-down-gba32.png` (128×128) and `legend-of-promise-hero-hood-up-gba32.png` (128×96). They are pose proofs, not cycles, and appear under **Draft test clips** for pose reference. The 400×400 transparent sheets from Navi are review masters and are not bundled.

## Visual style

Warm parchment, antique brass, fine rules, and a light double-frame on cards. No artwork is generated or bundled. Typography uses locally bundled Cormorant Garamond and Source Sans 3 so the built site makes no font requests to third parties. Layouts are checked at 360 px and desktop widths.
