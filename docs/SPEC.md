# Sudoku — Product & Technical Specification

Status: Draft v0.1

## 1. Overview

A mobile-first Sudoku web application, installable as a PWA, with four graded difficulty levels, hint tracking, an achievements engine, and a customisable look and feel (colour themes, palettes, fonts). Players can start playing immediately as a guest and optionally create a username/password account to sync progress across devices.

### 1.1 Goals

- Fast, thumb-friendly gameplay on phones; fully usable on desktop.
- Genuinely graded difficulty (Insane must be hard because of the techniques required, not just because it has few givens).
- Zero-friction start (no sign-up wall), with progress that is never lost when a guest later registers.
- Playable offline once loaded.
- Runs entirely on free tiers (Vercel + Neon).

### 1.2 Non-goals (v1)

Daily puzzles, leaderboards, multiplayer, social login/SSO, email of any kind, native app store builds. The design leaves room for daily puzzles and leaderboards later (see §13).

## 2. Decisions Log

| Area          | Decision                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| Frontend      | React + TypeScript, built with Vite, deployed on Vercel                                                       |
| Backend       | Node + TypeScript API deployed as a Vercel serverless function in the **same** Vercel project as the frontend |
| Database      | PostgreSQL on Neon (free tier)                                                                                |
| Repo          | Single GitHub monorepo with separate `frontend/`, `backend/`, `shared/` packages                              |
| Identity      | Guest-first; optional account with **username + password only** (no email, no SSO)                            |
| Puzzle source | Server-side generation, uniqueness-checked, graded by human solving techniques, pre-generated into Postgres   |
| v1 extras     | Pencil notes, undo/redo, installable PWA with offline play                                                    |

## 3. Gameplay Requirements

### 3.1 Difficulty levels

Difficulty is defined by the **hardest solving technique required**, with a technique score as a tiebreaker. Puzzles never require guessing/backtracking. Given-count ranges are guides, not the definition.

| Level  | Techniques required (cumulative)                                           | Typical givens |
| ------ | -------------------------------------------------------------------------- | -------------- |
| Easy   | Naked singles, hidden singles; technique score under 40 (about 42+ givens) | 42–48          |
| Medium | Same singles, but a score of 40 or more (fewer givens, more work)          | 30–40          |
| Hard   | + naked/hidden pairs, pointing pairs, box/line reduction                   | 22–26          |
| Insane | + naked/hidden triples, X-Wing, XY-Wing, Swordfish                         | 22–28          |

Thresholds are tunable constants in `shared/` and re-grading existing puzzles is a script, not a migration.

### 3.2 Core board

- 9×9 grid, 3×3 boxes clearly delineated.
- Select a cell, then enter a digit from an on-screen number pad (primary on mobile) or keyboard (1–9, arrows, Backspace/Delete, N to toggle notes).
- Given cells are locked.
- Number pad shows remaining count per digit; a digit with all 9 placed is dimmed.
- Optional "digit-first" input: tap a digit on the pad, then tap cells to place it (toggle in settings).
- Conflict highlighting (duplicate in row/column/box) — toggleable in settings, on by default.
- Completion detected automatically; completion screen shows time, difficulty, hints used, mistakes, and any newly unlocked achievements.

### 3.3 Same-number highlight (key feature)

When the player selects a cell containing a digit:

1. All other cells containing the same digit are visually highlighted (distinct style, strong enough to scan at a glance).
2. The selected cell is emphasised separately.
3. Row, column and box peers of the selected cell receive a subtler highlight (setting, default on).
4. Pencil notes containing that digit are also highlighted within the notes.

Also works in digit-first mode: selecting a digit on the number pad highlights all of that digit on the board. Highlight styling is theme-driven and tested for contrast in every palette.

### 3.4 Notes and undo/redo

- Notes mode toggle; each cell holds a set of candidates 1–9.
- Placing a digit auto-removes that digit from notes in the cell's peers (setting, default on).
- "Auto-fill notes" action (counts as neither hint nor mistake; recorded as a boolean `used_auto_notes` for stats only).
- Full undo/redo stack across entries, erasures and note edits for the lifetime of the game (persisted with the game state).
- Erase button clears the selected non-given cell.

### 3.5 Hints (key feature)

- **3 hints per game**, shown as a counter on the hint button (e.g. 3 → 2 → 1 → 0).
- Hint behaviour (v1): reveal the correct digit for the selected empty cell; if none is selected, reveal a cell that is currently resolvable by a simple technique. The revealed digit is marked visually as hint-filled and cannot be erased.
- Using a hint decrements the counter immediately and permanently for that game (survives refresh/resume).
- On game end the record stores `hints_used` (0–3) and a derived `hint_free` flag.
- Statistics and (future) leaderboards separate hint-free results from hinted results; achievements can key off either.

### 3.6 Mistakes

Mistakes are counted whenever a placed digit differs from the solution. Configurable game rule, default **off** (unlimited mistakes, counted for stats only). Optional "3 strikes" mode as a setting is cheap to add and recorded on the game (`mistake_limit`).

### 3.7 Timer and game lifecycle

- Timer starts on first interaction; pauses on pause button, tab hidden, or app backgrounded. Board is hidden while paused to prevent studying the puzzle.
- Game states: `in_progress`, `completed`, `abandoned`. Only one game can be in progress at a time (per device for guests, per account once logged in), and it is resumable.
- Starting a new game over an in-progress one prompts to abandon it; abandoned games are recorded.
- A visible "hints used" indicator on the completion screen and in history.

## 4. Accounts and Identity

### 4.1 Guest-first

- No sign-up required to play. Guest data (current game, history, stats, achievements, preferences) lives in IndexedDB on the device. The backend holds **no** guest records.
- Guests receive the full experience, including achievements and themes, locally.

### 4.2 Optional account

- Registration: unique username + password. No email, no phone, no third-party identity providers.
- Passwords hashed with Argon2id (`@node-rs/argon2`, prebuilt binaries that work on Vercel) or bcrypt (cost ≥ 12) as fallback. Never logged, never returned.
- Usernames: 3–20 chars, letters/numbers/underscore, case-insensitive uniqueness (Postgres `citext` or a lowercase unique index).
- Password policy: minimum 10 characters, max 128; check against a small bundled list of common passwords. No composition rules.
- **No password recovery (decision):** there is no email and no recovery mechanism. A forgotten password means the account cannot be recovered. The registration screen states this plainly before the account is created. Logged-in users can still change their password (requires the current password).
- Sessions: signed token in an `HttpOnly; Secure; SameSite=Lax` cookie, 30-day expiry, stored server-side in a `sessions` table so logout and "log out everywhere" work.
- Login/registration rate limiting (per IP and per username), implemented against Postgres (or Upstash Redis free tier) because serverless functions hold no in-memory state.

### 4.3 Guest → account migration

On registration or first login, the client offers to upload local data. The server accepts a batch of completed games and preferences, validates each (puzzle exists, plausible elapsed time vs. technique score, valid hint count), recomputes stats and re-runs the achievements engine over the imported history. Local data is kept until the server confirms. If the account already has data, histories are merged by de-duplicating on `client_game_id`.

## 5. Achievements Engine

### 5.1 Design principles

- **One pure, shared engine** in `shared/`: `evaluate(definitions, stats, event) → newlyUnlocked[]`. The same code runs client-side (guests, offline) and server-side (authoritative for accounts).
- Definitions are typed data, not scattered `if` statements. Adding an achievement means adding a definition (and, rarely, a new metric).
- Evaluation is event-driven (`game_completed`, `game_abandoned`, `hint_used`, `theme_changed`, `day_rolled_over`) and idempotent — re-evaluating never double-awards.
- Unlocks record when and by which game (`unlocked_at`, `game_id`).

### 5.2 Definition shape (illustrative)

```ts
type AchievementDefinition = {
  code: string; // stable id, e.g. "win_hint_free_insane"
  name: string;
  description: string;
  category: 'progress' | 'skill' | 'difficulty' | 'streak' | 'collection';
  tier?: 'bronze' | 'silver' | 'gold';
  hidden?: boolean; // description revealed on unlock
  criteria: Criteria; // metric + comparator + threshold + optional filters
  reward?: { unlock: 'theme' | 'palette' | 'font'; id: string };
};
```

### 5.3 Metrics available to criteria

Total wins; wins by difficulty; hint-free wins (total / by difficulty / consecutive); flawless wins (zero mistakes); best time by difficulty (hint-free); consecutive-day play streak; games played; notes-used wins; themes tried; puzzles completed without undo.

### 5.4 Launch catalogue (starter set, ~20)

- **Progress:** First Win; 10 / 50 / 100 wins.
- **Difficulty:** First win on each of Easy, Medium, Hard, Insane.
- **Skill:** Hint-Free win (any difficulty); Hint-Free Insane; Flawless win; hint-free 5 wins in a row; time-based "speed" achievements per difficulty (thresholds tunable).
- **Streaks:** play 3 / 7 / 30 days in a row.
- **Collection:** try 5 different themes; try every font.
- **Hidden:** a few secret ones (e.g. finish a game with exactly 3 hints used).

### 5.5 Rewards (recommendation)

Optionally gate a few premium-looking themes/palettes behind achievements to give players a reason to chase them. Default-available themes always include a complete accessible set so nothing essential is locked.

### 5.6 UX

Toast on unlock during play (non-blocking), summary on the completion screen, an Achievements page with locked/unlocked/hidden states and progress bars toward threshold-based ones.

## 6. Themes, Palettes and Fonts

### 6.1 Model

Three independent axes the player can mix:

- **Theme (mode):** Light, Dark, System, plus optional high-contrast and AMOLED black.
- **Palette:** accent/board colour set (e.g. 6–10 curated palettes at launch).
- **Font:** a curated list (~5–6).

Implemented as **CSS custom properties (design tokens)** applied on the root element via data attributes (`data-theme`, `data-palette`, `data-font`). No component hard-codes a colour. Each palette defines tokens for: background, surface, board lines (thin/thick), given digit, player digit, hint digit, error, selected cell, peer highlight, same-number highlight, note text, accent.

### 6.2 Requirements

- WCAG AA contrast for digits and highlights in every theme × palette combination, verified by an automated contrast test over the full matrix.
- At least one colour-blind-safe palette; same-number highlight must not rely on colour alone (use shape/weight/outline too).
- Fonts self-hosted (e.g. via Fontsource) so they work offline and avoid third-party requests. Include a readability-focused option (e.g. Atkinson Hyperlegible) and a dyslexia-friendly option; digits must be tabular/lining so the grid does not jitter.
- Additional appearance settings: board size/digit scale, reduced motion respects `prefers-reduced-motion`.
- Live preview in the picker; selection applies instantly with no reload.
- Persistence: local first, synced to the account when logged in; applied before first paint (inline script) to avoid a theme flash.

## 7. Mobile-First UX

- Layout designed at 360–430 px width first; board sized by `min(100vw − padding, available height)` using `dvh` so mobile browser chrome does not clip the number pad.
- Number pad, notes, undo, erase and hint controls in the **thumb zone** at the bottom of the screen.
- Touch targets ≥ 44×44 px; `touch-action: manipulation` to remove double-tap zoom delay; prevent text selection and pull-to-refresh interference during play.
- Respect safe-area insets (`env(safe-area-inset-*)`).
- Haptic feedback via the Vibration API where supported (setting, default on; silently no-ops on iOS Safari).
- Optional sound effects (default off).
- Landscape and tablet/desktop layouts: board plus side panel; keyboard support on desktop.
- Left-handed mode (mirror controls) — cheap and appreciated.
- Screens: Home / New Game, Game, Pause, Completion, Stats, Achievements, Settings (appearance + gameplay), Account (login/register).

## 8. PWA and Offline

- `vite-plugin-pwa` (Workbox): precache app shell and fonts; web app manifest with icons, `display: standalone`, theme colour that follows the active theme.
- Offline play: the client keeps a **prefetched pool** of puzzles per difficulty (e.g. 5–10 each) in IndexedDB, refilled in the background when online. Puzzles include the solution so the client can validate and give hints without a network.
- Completed games made offline go into an **outbox** with a client-generated UUID (`client_game_id`) and sync idempotently when connectivity returns (Background Sync where available, otherwise on app open/online event).
- In-progress game state is persisted locally on every move, so a refresh or app kill never loses progress.
- Update flow: "New version available — refresh" prompt rather than silent mid-game reloads.

## 9. Architecture

### 9.1 Repository layout

```
/
├── frontend/          # React + Vite app (static build served by the Vercel project)
├── backend/           # API source; bundled into the Vercel function in api/
├── api/               # Committed Vercel function stub that re-exports the bundled backend handler
├── shared/            # Types, Zod schemas, sudoku engine, achievements engine
├── scripts/           # Puzzle generation/grading/seeding CLI (added with the puzzle engine)
├── docs/              # This specification
├── .github/workflows/ # CI, scheduled puzzle top-up
├── package.json       # npm workspaces
└── README.md
```

`shared/` is the single source of truth for the solver, grader, validators, achievement definitions and API schemas, imported by frontend, backend and scripts.

### 9.2 Frontend stack

React 18+, TypeScript, Vite; Zustand for game/UI state; TanStack Query for server state; React Router; `idb` for IndexedDB; plain CSS modules + design tokens (no UI framework needed for a game board); Vitest + Testing Library; Playwright for mobile-viewport E2E.

### 9.3 Backend stack

Node + TypeScript on Vercel Functions. Hono (small, serverless-friendly, typed) or Express — recommend Hono. Zod request/response validation from `shared/`. Drizzle ORM + `drizzle-kit` migrations with the Neon serverless driver (use the **pooled** connection string).

### 9.4 Frontend ↔ backend and cookies

One Vercel project serves both. The Vite build is the static site and `/api/*` is a single serverless function, so the browser only ever talks to one origin: the session cookie is first-party and CORS is unnecessary, with no rewrite or second project involved. A PR preview deployment contains its own frontend and its own API, wired to a Neon branch database, so previews never touch production data.

The function is bundled at build time (esbuild) because Vercel runs plain Node, which cannot load the shared package's TypeScript source. Vercel registers functions from files present _before_ the build, so a small stub `api/index.js` is committed and re-exports the generated bundle in `backend/dist/`. Frontend and API are deployed and rolled back together.

_Decision (2026-12-02):_ an earlier draft used two Vercel projects joined by a rewrite. It was dropped because it needed cross-project configuration, let frontend previews call the production API, and cost repeated deployment fixes for no user-visible benefit. Split them again only if a non-web client or a heavy background service is ever added.

### 9.5 Puzzle generation pipeline

1. Generator builds a full valid grid and removes cells while a solver confirms **exactly one solution**.
2. A human-technique solver solves the puzzle step by step, recording the techniques used; the grader maps this to a difficulty level and a numeric technique score.
3. Puzzles that do not land cleanly in a level are discarded.
4. Accepted puzzles are inserted into Postgres (`givens`, `solution`, `difficulty`, `score`, `hardest_technique`, `generator_version`), de-duplicated by canonical form (also considering symmetries/relabelling).
5. Generation is **not** done in request handlers (Insane generation is slow and serverless timeouts are short). It runs as a script locally and via a **scheduled GitHub Actions workflow** that tops up each difficulty pool to a target size (e.g. 500+ per level). Neon free storage (0.5 GB) is ample: each puzzle is roughly 200 bytes.
6. Serving a puzzle is a cheap indexed read, preferring puzzles the user has not played; if a player has seen them all, a random puzzle is repeated rather than failing.
7. Every puzzle has a human-friendly **number** within its difficulty ("Hard #137"), assigned in insertion order, so players can name a puzzle, share it and replay it.
8. **Replay disguise.** A reattempt of a puzzle the player has already played is shown through a random equivalent transformation (digit relabelling, rotations and reflections, swapping bands or stacks and rows or columns within a band or stack). These never change uniqueness or difficulty, so the puzzle is the same logically but looks new and the old solution cannot be memorised. The stored puzzle and its id/number stay canonical; the client keeps the transformation seed with the saved game so a resumed game shows the same view. A first play is not disguised.

### 9.6 Trust model

The client receives the solution so the app works offline and hints are instant. This is acceptable because there are no competitive leaderboards in v1. The server still sanity-checks submitted results (valid puzzle id, plausible time, hint count ≤ 3). If leaderboards are added later, completion moves to server-verified submission of the filled grid plus a minimum-time heuristic.

### 9.7 Source code organisation

The same rules apply in `frontend/src`, `shared/src` and `backend/src`, so a developer who knows one package can navigate the others.

1. **One folder per unit.** Every hook, component and page lives in its own folder named after it, and so does every logic module that has a test. The folder holds the source, its test and its CSS module, and nothing else: `hooks/useNotice/useNotice.ts` and `useNotice.test.ts`; `components/Board/Board.tsx`, `Board.module.css` and `Board.test.tsx`; `engine/solver/solver.ts` and `solver.test.ts`. A small part that only exists for its parent (`Board/CellView.tsx`) sits in the parent's folder. A single file with neither a test nor a stylesheet (a type, a constant, a one-off helper) can stay a plain file beside the unit folders. When a feature folder holds only one unit and shares its name (`shared/src/theme/`, `backend/src/db/`), it is that unit's folder and is not nested again.
2. **Tests sit next to the code they test**, in that unit's folder. There is no separate `__tests__` or `tests` tree. A test that exercises several units together (a whole screen, a flow) sits in the folder of the unit that owns the behaviour it checks (`Game/Lifecycle.test.tsx`, `AchievementsProvider/AchievementsProvider.test.tsx`) or of the top-most unit it renders (`App/App.test.tsx`).
3. **Group by feature first, then by kind.** A feature folder (`features/game`) holds its own `components/`, `hooks/` and `logic/` folders, each of which contains only unit folders. Anything used by more than one feature goes in a shared folder at the top of the package: `hooks/`, `components/`, `logic/`, `constants/`, `types/`.
4. **Import the file, not the folder.** There are no per-folder `index.ts` barrels (`import { useNotice } from './hooks/useNotice/useNotice'`). The one exception is the public entry point of `shared` (`shared/src/index.ts`).
5. **Styling:** classes only, no element-type selectors and no inline styles; states are `data-*` or `aria-*` attributes; colours come from tokens.
6. **Shared types and constants** do not live in component files. Routes, query keys and board constants are in `constants/`; types used by several features are in `types/`.
7. **Handle rejections, do not silence them.** A promise nobody awaits ends in `.catch(reportFailure('…'))`, so a failed background write is logged instead of vanishing into an unhandled rejection. `void` is reserved for a call whose type is `void | Promise<void>` and so has no `.catch` to call — in practice React Router's `navigate`. Where ignoring a failure is genuinely right, `.catch(() => {})` carries a comment saying why.
8. **Move files with `git mv`** and update imports in the same commit, so history follows the file.
9. **Imports go one way.** `npm run lint` enforces this (`lint/boundaries.mjs`).
   - Packages: `shared` imports no app package and no React. `frontend` and `backend` import `shared` only. `scripts` may also import `backend`, for the database.
   - Frontend folders, from the top: `App` and `main.tsx`, then `pages/`, then `features/`, then the shared folders (`api/`, `components/`, `constants/`, `hooks/`, `logic/`, `types/`). A folder never imports one above it.
   - Between features: `game` may use `achievements`, `persistence` and `settings`; `achievements` may use `persistence` and `theme`; `theme` may use `settings`; `sync` may use `account`, `achievements`, `persistence` and `settings`. `persistence`, `settings`, `pwa` and `account` use no other feature. A new dependency is added to this list and to the rule together, and must not make a cycle.
   - Test files follow the package rules but not the folder rules, because a test may render a whole screen (rule 2).

## 10. Data Model (PostgreSQL)

```
users
  id (uuid pk), username (citext unique), password_hash, created_at, last_login_at

sessions
  id (uuid pk), user_id → users, token_hash, created_at, expires_at, user_agent

puzzles
  id (uuid pk), difficulty (enum easy|medium|hard|insane), number (int, unique per difficulty),
  givens (char(81)), solution (char(81)), technique_score (int), hardest_technique (text),
  generator_version (int), canonical_hash (unique), created_at

games
  id (uuid pk), client_game_id (text, the device's record id), user_id → users, puzzle_id → puzzles,
  status (in_progress|completed|abandoned), started_at, completed_at,
  elapsed_ms, hints_used (smallint 0–3), hint_free (generated: hints_used = 0),
  mistakes (int), used_auto_notes (bool), mistake_limit (nullable),
  unique (user_id, client_game_id)

user_stats           -- not built: statistics are computed from games on each request
  user_id pk, games_played, wins, wins_hint_free, current_streak_days,
  longest_streak_days, last_played_date, best_times jsonb (per difficulty, hint-free),
  per_difficulty jsonb

user_achievements
  user_id, achievement_code, unlocked_at, game_id, primary key (user_id, achievement_code)

user_preferences
  user_id pk, theme, palette, font, settings jsonb, updated_at
```

Indexes: `puzzles (difficulty)`; `games (user_id, completed_at desc)`; `games (user_id, status)`.
In-progress game state (board, notes, undo stack) stays on-device by default; optional cross-device resume can store it as `games.state jsonb` later.

## 11. API (REST, JSON, all under `/api`)

| Method  | Path                          | Purpose                                                             |
| ------- | ----------------------------- | ------------------------------------------------------------------- |
| POST    | `/auth/register`              | Create account and start session                                    |
| POST    | `/auth/login`                 | Start session                                                       |
| POST    | `/auth/logout`                | End session                                                         |
| GET     | `/me`                         | Current user                                                        |
| DELETE  | `/me`                         | Delete the account and all its data (password required)             |
| GET     | `/me/export`                  | Download the account's data as JSON                                 |
| POST    | `/auth/password`              | Change password; other sessions are ended                           |
| POST    | `/auth/logout-all`            | End every session                                                   |
| GET     | `/puzzles?difficulty=&count=` | Fetch puzzle(s), preferring unseen; `number=` fetches one by number |
| POST    | `/games`                      | Submit a completed/abandoned game (idempotent on `client_game_id`)  |
| POST    | `/games/import`               | Bulk-import guest history on registration                           |
| GET     | `/stats`                      | Aggregated stats                                                    |
| GET     | `/achievements`               | Unlock state and progress (the app holds the definitions)           |
| POST    | `/achievements`               | Merge a device's themes and unlock dates, then return the same      |
| GET/PUT | `/preferences`                | Theme, palette, font, settings                                      |

Conventions: Zod-validated bodies, consistent error shape `{ error: { code, message } }`, `Cache-Control` on puzzle reads off, idempotent writes. `GET /health` is a status report: it answers 503 with its usual body when the database is down.

Request and response schemas live in `shared/src/api`, and the client validates every response against them; one that does not match is treated as a failed request.

**Compatibility.** Installed apps keep running an old version until the player accepts an update, so the API must keep serving them:

- Allowed: new endpoints, new optional query parameters, new response fields (clients ignore unknown ones), new error codes.
- Not allowed on an existing path: removing or renaming a field, changing its type or meaning, adding a required parameter, or adding a value to a response enum such as `difficulty`.
- A change that is not allowed gets a new path, and the old one stays until old clients are gone.

## 12. Non-Functional Requirements

- **Performance:** first load < 150 KB gzipped JS for the shell (route-split stats/achievements/settings); board interaction under 100 ms; Lighthouse PWA/performance/accessibility ≥ 90 on mobile.
- **Accessibility:** full keyboard play; ARIA grid semantics and live announcements for selection/conflicts; no colour-only signalling; reduced-motion support; screen-reader labels for notes.
- **Security:** HTTPS only; Argon2id hashing; HttpOnly session cookies; parameterised queries via ORM; rate limiting on auth; strict input validation; CSP header; no secrets in the repo (Vercel env vars); dependency audit in CI.
- **Privacy:** no email, no analytics that identify users; store only username, hash, game data, preferences. Account deletion endpoint that removes all user rows.
- **Reliability on free tiers:** Neon free compute auto-suspends when idle, so the first request after idle can take roughly a second — the app shell and puzzle pool must function without waiting on it. Vercel Hobby function timeouts are short, which is a further reason puzzle generation stays out of request paths.
- **Browser support:** current and previous major versions of Safari iOS, Chrome Android, Chrome/Edge/Firefox/Safari desktop.

## 13. Future Enhancements (designed-for, not built)

- Daily puzzle per difficulty with streak tracking (generation pipeline and `puzzles` table already support pinning a puzzle to a date).
- Leaderboards (hint-free vs. any), with server-verified submissions.
- Technique-based hints that explain _why_ (the grader already produces the technique trail).
- Variant puzzles (killer, diagonal), puzzle sharing by code, custom puzzle import by scanning/typing.
- Localisation.

## 14. Testing and CI/CD

- **Unit:** solver, uniqueness checker, grader, generator invariants, achievements engine (table-driven), reducers for undo/redo and notes.
- **Property tests:** every generated puzzle has one solution, solution satisfies Sudoku rules, difficulty label matches grader output.
- **API tests:** against a Neon branch or a local Postgres container.
- **Theme tests:** automated contrast check over every theme × palette × font combination.
- **E2E (Playwright, mobile viewport):** guest play to completion, hint limit of 3, same-number highlight, offline play then sync, register → import guest history.
- **CI (GitHub Actions):** lint, typecheck, test on every PR; scheduled workflow to top up puzzle pools; a check of the live site after each production deploy.
- **Migrations:** applied by the production build, so a failed migration stops the release. Preview builds never migrate production. _Decision (2026-12-25):_ this replaced a separate workflow that ran alongside the deploy, where new code could go live on an unmigrated database.
- **Compatibility rule:** every schema change works with both the previous and the new code. Add, backfill, then remove in a later release. Rolling back a deployment does not undo a migration.
- **Deploy:** one Vercel project at the repository root (static Vite build plus one bundled API function); preview deployments per PR using a Neon branch database.

## 15. Milestones

1. **M0 – Scaffold & deploy:** monorepo, workspaces, CI, one Vercel project live with a frontend page showing API and database status, Neon connected.
2. **M1 – Engine:** solver, uniqueness check, technique grader, generator, seed script, first pools in Postgres.
3. **M2 – Core gameplay (guest, local only):** board, number pad, notes, undo/redo, same-number highlight, hints (3/game), timer, completion screen, local persistence.
4. **M3 – Accounts & sync:** register/login, game submission, stats, guest import.
5. **M4 – Achievements:** shared engine, catalogue, toasts, achievements page.
6. **M5 – Themes/palettes/fonts:** token system, picker, contrast tests, sync of preferences.
7. **M6 – PWA & offline:** service worker, puzzle prefetch pool, outbox sync, install prompt.
8. **M7 – Polish & hardening:** accessibility pass, performance budget, rate limiting, E2E suite, README and launch.

## 16. Decisions and Open Questions

**Decided**

1. **Password recovery:** none. A forgotten password means a lost account; the registration screen says so.
2. **Resume policy:** one in-progress game at a time (per device for guests, per account when logged in).
3. **Mistake limit:** unlimited by default, optional 3-strikes setting.
4. **Hint style:** reveal the correct digit of a cell.
5. **Earned themes:** a few palettes unlockable via achievements; the core set is always free.
6. **Account deletion and data export:** included before launch.
7. **Sound and haptics:** haptics in v1, sound deferred.

**Settled at launch**

Nothing. The app is named Sudoku, with its own icon set, and the repository is public under the MIT licence.
