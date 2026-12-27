# Sudoku

A mobile-first Sudoku web app with four difficulty levels, hint tracking, achievements, and customisable themes. Built as a React frontend and a Node API in a single repository, deployed as a single Vercel project with PostgreSQL on Neon.

**Play it:** https://sudoku-nine-khaki.vercel.app

| Home                                          | A game                                           | Settings                                              |
| --------------------------------------------- | ------------------------------------------------ | ----------------------------------------------------- |
| ![The home screen](docs/screenshots/home.png) | ![A game in progress](docs/screenshots/game.png) | ![The settings screen](docs/screenshots/settings.png) |

## Architecture

The browser app is a PWA that works on its own: puzzles are cached and games, statistics and achievements are kept on the device. An account adds one serverless API on the same origin, which stores finished games in Postgres and works out achievements from them. The rules of the game, the solver and grader, the request schemas and the themes live in `shared`, so the app and the API cannot disagree. Puzzles are generated ahead of time by a scheduled job, never during a request.

The full product and technical specification is in [docs/SPEC.md](docs/SPEC.md).

## Tech stack

- **Frontend:** React, TypeScript, Vite
- **Backend:** Node, TypeScript, Hono (one Vercel serverless function)
- **Database:** PostgreSQL (Neon)
- **Shared code:** TypeScript package used by both apps
- **Tooling:** npm workspaces, ESLint, Prettier, Vitest, GitHub Actions

## Prerequisites

- Node.js 24 or newer (see `.nvmrc`)
- npm 11 or newer (ships with Node 24)

## Getting started

```bash
npm ci
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
npm run dev
```

- Frontend: http://localhost:5173
- API health check: http://localhost:5173/api/health (proxied to http://localhost:3001/api/health)

The health check reports `503` with `db: "error"` until the database is configured (next section).

## Database (Neon)

The database is PostgreSQL on [Neon](https://neon.com). The API reaches it with `pg` and Drizzle ORM.

```bash
npm i -g neon@latest
neon login
neon link              # pick the Neon project; writes DATABASE_URL and DATABASE_URL_UNPOOLED to .env.local (git-ignored)
npm run db:migrate     # applies backend/drizzle migrations over the direct connection
```

- `DATABASE_URL` is the pooled connection and is what the API uses at runtime.
- `DATABASE_URL_UNPOOLED` is the direct connection and is used only for migrations.
- Change the schema in `backend/src/db/schema.ts`, run `npm run db:generate`, review the SQL in `backend/drizzle/`, then migrate. Try migrations on a branch first (`neon checkout dev --create`) before applying them to production.
- `neon.ts` declares the Neon services for the project; `neon deploy` applies it.

### Database tests

`npm run test:db` applies every migration to an empty database and runs the queries against it. CI runs it on each pull request. To run it locally, start a Postgres 18 server, for example with Docker:

```sh
docker run --rm -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=sudoku_test postgres:18
TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/sudoku_test npm run test:db
```

The tests **erase the database**, so they only accept a local one whose name ends in `_test`, and they never read `DATABASE_URL`.

### End-to-end tests and budgets

Playwright drives the built app on a phone-sized screen (and once on a desktop one), against the real API and a local Postgres holding a fixed set of puzzles, with the headers from `vercel.json`. About a minute in all, plus the install; CI runs it on every pull request.

```bash
docker run --rm -d -p 5432:5432 -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=sudoku_e2e postgres:18
npx playwright install chromium   # once
npm run test:e2e
```

Another local database can be named in `E2E_DATABASE_URL`. It is **erased**, so it must be local and end in `_e2e`. After a failure, `npx playwright show-report e2e/playwright-report` shows the traces and screenshots; CI attaches them to the run.

The budgets fail the run when the first screen's script passes 150 KB gzipped, the stats, achievements or settings screen is no longer loaded on demand, a Lighthouse mobile score (performance, accessibility, best practices) drops below 90, or selecting a cell takes 100 ms on a processor slowed four times.

**Flaky tests:** there are no retries. A test that fails now and then is fixed, or set aside by adding `@quarantine` and a ticket number to its title, which leaves it out of the run; nothing is skipped without a ticket.

## Deployment (Vercel)

One Vercel project serves both the frontend and the API, so the browser only talks to a single origin (cookies are first-party, no CORS).

- **Project settings:** import the repository with the Root Directory set to the repository root and the Framework Preset set to Vite. Leave the build, output and install settings at their defaults; `vercel.json` sets them.
- **Environment variables:** `DATABASE_URL` (pooled Neon connection) for Production and Preview, and `DATABASE_URL_UNPOOLED` (direct connection) for Production, which the build uses to migrate. See `.env.example` for every variable.
- **How it builds:** `vercel.json` builds the Vite app into `frontend/dist` and bundles the API (`npm run build:vercel`) into `backend/dist/vercel.js`, which the committed `api/index.js` re-exports. The bundle is needed because Vercel runs plain Node, which cannot load the shared package's TypeScript source.
- **Migrations:** applied by the production build (see Releases). The _Migrate_ GitHub workflow is a manual fallback.
- **Previews:** each pull request gets its own preview of the frontend and API. Connect the Vercel–Neon integration so previews use a Neon branch database instead of production.

### Releases

Merging to `main` releases. The Vercel production build compiles the app and then, as its last step, applies pending migrations (`backend/scripts/migrate-production.mjs`). Preview and local builds skip that step.

- **A failed migration** fails the build, so Vercel keeps serving the previous deployment.
- **Schema changes must be backward compatible.** The old code keeps running while the new build migrates, and runs again after a rollback. Add first (new tables, nullable or defaulted columns), backfill, and remove or rename only in a later release, once no deployed code uses the old shape.
- **After the deploy** the _Check deploy_ workflow asks the live site for `/api/health` and a puzzle of each difficulty, and fails (GitHub emails you) if either is broken or the database has fewer migrations than the released code. Run it by hand from the Actions tab, or with `npm run check:deploy -w @sudoku/scripts -- <address>`.

### Region, cold starts and rollback

- **Region:** the function runs in `sin1` (Singapore, set in `vercel.json`) next to the Neon database in `ap-southeast-1`. Running it in the default US region made each health check about 0.7 s instead of about 0.3 s. Keep the two regions together if either moves.
- **Cold start:** the first request after an idle period is slower (function start, plus Neon waking its compute if it suspended). Measured on 2026-12-02: first request about 2.1 s before the region change and about 0.45 s after it; warm requests about 0.3 s. These are single samples from one network. The app shell must not wait on the API.
- **Roll back a deployment:** in the Vercel project open Deployments, pick the last good one and choose _Promote to Production_ (or run `vercel rollback`). Frontend and API roll back together. This does **not** undo migrations; the older code runs on the newer schema, which the compatibility rule above allows.
- **Roll back a migration:** Drizzle migrations only move forward. To undo one, write a new migration that reverses it. If data was damaged, restore the Neon `production` branch to a point in time before the migration (Neon console, Restore). Try risky migrations on a Neon branch first.

## Security

The assets, trust boundaries and accepted risks are in [`docs/threat-model.md`](docs/threat-model.md). The headers for the app are in `vercel.json`; the API sets its own. The one inline script (the theme, applied before first paint) is allowed by its hash, and a test fails when the script changes until the hash in `vercel.json` is updated. The API should connect with the restricted role in [`docs/app-database-role.sql`](docs/app-database-role.sql).

## Scripts

Run from the repository root.

| Script                 | Purpose                                 |
| ---------------------- | --------------------------------------- |
| `npm run dev`          | Start the frontend and backend together |
| `npm run build`        | Typecheck and build every workspace     |
| `npm run typecheck`    | Typecheck every workspace               |
| `npm test`             | Run all unit and component tests        |
| `npm run lint`         | Lint the whole repository               |
| `npm run format`       | Format the repository with Prettier     |
| `npm run format:check` | Check formatting (used in CI)           |

## Repository layout

```
.
├── frontend/   React + Vite app
├── backend/    Hono API source
├── api/        Vercel function stub (re-exports the bundled backend)
├── shared/     Types and logic shared by frontend and backend (includes the solver and difficulty grader)
├── scripts/    Command-line tools (puzzle grader)
├── docs/       Specification
├── lint/       Local ESLint rule for the module boundaries
└── .github/    CI workflow and pull request template
```

Workspace packages are imported by name, for example `import { APP_NAME } from '@sudoku/shared'`.

### Styling conventions

- Every style lives in a CSS module (`Component.module.css`) next to its component, or in a design token in `features/theme/tokens/tokens.css`. There are no inline `style` props; the only runtime style writes are the `--board-scale` and `--digit-scale` variables set from settings.
- Style elements by **class name, never by element type**. A rule like `.table th` or `.facts dd` is easy to break and hard to find, so give each element its own class (`.headCell`, `.factValue`) and share a base with `composes: base;`.
- A state that changes how something looks is a `data-*` or `aria-*` attribute on the element, selected with `.cell[data-selected='true']`. Keep the attribute name next to the class it modifies.
- Colours come only from `var(--token)`; a test fails if a stylesheet contains a colour literal.

### Inside `src`

Every package groups files by feature, and every hook, component and page (and every logic module with a test) lives in its own folder named after it, with its test and CSS module beside it, for example `hooks/useNotice/useNotice.ts` and `useNotice.test.ts`. The full rules are in `docs/SPEC.md` section 9.7. Folders that hold one unit each are not expanded below.

```
frontend/src/
  main.tsx, styles.css            entry point and global styles
  App/                            routes and the app-wide test
  api/  constants/  types/  hooks/   fetch helpers, routes and query keys, shared types, shared hooks
  components/                     shared UI: ErrorBoundary/
  features/account/               login and registration form, who is signed in
  features/sync/                  queue of games for the account, upload offer, history
  pages/                          one folder per screen: Home/ (+ components/), Play/, Completion/, Stats/, SettingsPage/
  features/
    game/        Game/, components/ (Board, NumberPad, ActionBar, SettingsPanel), hooks/ (puzzle loading, finishing a game, keyboard, notice), logic/ (start, abandon and finish a game; keys, stopwatch, haptics), levels.ts
    achievements/  settings/  theme/  pwa/
    persistence/                  game records, saved game, useSaveGame
  test/                           Vitest setup
shared/src/
  engine/      solver/, grader/, generator/, techniques/, symmetry/ (+ bits, state, human-solver)
  gameplay/    board/, game/ (model and reducer), restore/ (validates stored games), rules/, highlights/, hints/, session/
  progress/    achievements/ (types.ts, catalogue/, metrics/, evaluate/), stats/
  theme/  api/  testing/ (fixtures and helpers)   index.ts  the public barrel
backend/src/
  app/  server.ts  vercel.ts     app factory and entry points
  auth/        account routes, account store, password hashing
  games/       saving finished games and statistics
  routes/      health, puzzles/   db/  connection, schema, env loading
```

## Installable app (PWA)

The app can be added to a phone's home screen and opens full screen. `vite-plugin-pwa` (Workbox, config in `frontend/vite.config.ts`) builds the manifest and the service worker; the code is in `frontend/src/features/pwa`.

- **Offline shell:** scripts, styles, the page and icons are precached, so every screen opens with no connection. The service worker is only registered in production builds; `npm run dev` has none.
- **What is cached from the API (the rules):** only `GET /api/puzzles`, network first with a 4 second timeout, kept for 7 days (30 entries). That is public puzzle data. No other response under `/api` is ever stored, and `/api` is never answered with the page. The one other thing kept is an unsent `POST /api/games` (see Offline play). Keep it that way: responses about an account (`/api/me`, `/api/auth/*`) must never be cached.
- **Install hint and button:** the app never takes layout space on Home for this. Once, a few seconds after Home opens, a closable snackbar says the app can be added from Settings (with an Install button where the browser has its own install dialog, or a Settings button on iPhone and iPad). It is shown a single time (`sudoku.install-hint-seen` in `localStorage`) and only where something can be done: Chrome, Edge and Samsung Internet on Android and desktop, and Safari on iOS. Settings has an "Add to home screen" row that is always there: it opens the browser dialog where there is one, gives the Share, Add to Home Screen steps on iPhone and iPad, and elsewhere (Firefox, for instance, has no install API) says the browser cannot install with one tap and where to look in its menu. The row reads "Added" once the app is installed. `InstallProvider` catches the browser's one-time install event above the routes so both screens can use it.
- **Updates:** the service worker uses `registerType: 'prompt'`. A new version downloads in the background and a Refresh notice appears; the page never reloads by itself, and the notice is never shown during a game (`/play`). Leaving a game saves it, so refreshing resumes where the player stopped. An open app checks for a new version hourly.
- **Icons:** `frontend/public/icons` (192, 512, maskable 512, Apple touch icon) and `favicon.svg`; the PNGs are drawn from `favicon.svg`.
- **Try it locally:** `npm run build -w @sudoku/frontend`, then `npx vite preview` in `frontend`, open it in Chrome and use the install button; turn on offline mode in DevTools to check the shell.

## Offline play

- **Puzzle pool:** up to 8 unplayed puzzles per difficulty are kept in IndexedDB (`puzzle-pool`), topped up in the background when a difficulty drops below 5: on opening the app, on moving between screens and on reconnecting. A new game takes from the pool first and asks the server only when it is empty. With no connection and only played puzzles left, one is repeated in disguise. Opening a puzzle by number, or replaying one, still needs a connection.
- **Sending results:** a signed-in player's finished games are queued on the device and crossed off once the server answers. A failed send is retried after 2 seconds, doubling up to 5 minutes, and again when the app opens or the connection returns. Where the browser has Background Sync, the service worker also resends a failed request with the app closed. The server takes each game once.
- **What the player sees:** a few words under the Home title: Synced, Offline, how many games are waiting, or Storage full when the device will not keep puzzles.

## Puzzle engine

`shared/src/engine` holds a solver and difficulty grader with no runtime dependencies. It runs in the browser and on the server.

- **Solver:** `checkPuzzle`, `solve` and `countSolutions` use bitmask backtracking and report whether a puzzle is invalid, unsolvable, unique or has several solutions.
- **Human solver:** `humanSolve` and `findNextStep` apply logic techniques cheapest first and record every step: naked and hidden singles, pairs and triples, pointing pairs, box/line reduction, X-Wing, XY-Wing and Swordfish. It never guesses.
- **Grader:** `gradePuzzle` rates a unique puzzle Easy, Medium, Hard or Insane. Singles-only puzzles are Easy or Medium by score (about one point per empty cell, so roughly 42 or more givens is Easy); pairs, pointing pairs and box/line reduction make a puzzle Hard; triples, X-Wing, XY-Wing and Swordfish make it Insane. The weighted score can also promote a puzzle. A puzzle the techniques cannot finish gets no difficulty. All tuning lives in `DIFFICULTY_THRESHOLDS` (`grader.ts`) and the per-technique `level` and `weight` (`human-solver.ts`).
- **Try it:** `npm run grade -w scripts -- <81-character puzzle>` (use `0` or `.` for blanks) prints the solution count, difficulty, hardest technique, score and techniques used.

## Puzzles

Puzzles are generated ahead of time and stored in the `puzzles` table; the API only reads them. Generation never runs in a request handler.

```bash
npm run puzzles:generate -- --difficulty hard --count 100      # add 100 new Hard puzzles
npm run puzzles:generate -- --difficulty all --top-up-to 500   # fill every level up to 500 stored
npm run puzzles:generate -- --difficulty insane --count 20 --dry-run   # generate and report, write nothing
```

- Each puzzle is carved from a random solved grid with exactly one solution, graded by the engine, and kept only if it lands in the requested difficulty. Duplicates (including rotated, reflected or relabelled copies) are rejected by a canonical form stored in `canonical_hash`.
- Every run prints the acceptance rate and time per puzzle. Hard and Insane puzzles are rare (about 16% and 5% of candidates at their given counts), so those runs are slower than Easy and Medium.
- Each puzzle has a number within its difficulty ("Hard #137"). `GET /api/puzzles?difficulty=hard&number=137` returns that puzzle; `GET /api/puzzles?difficulty=hard&count=3&exclude=<id>,<id>` returns random puzzles, avoiding the excluded ids where possible.
- A replay of a puzzle can be shown through `disguisePuzzle` (in `shared`), which relabels digits and rearranges the grid so it looks new while staying logically identical.
- **Scheduled top-up:** `.github/workflows/top-up-puzzles.yml` runs weekly (and on demand from the Actions tab) with `--use-targets`, topping each difficulty up to `POOL_TARGETS` in `scripts/src/pool-config.ts` and writing before/after counts, acceptance rate and duration to the job summary. Each difficulty stops at `--max-seconds` (default 900) and a partial top-up finishes next run. The run fails, so GitHub emails you, if a pool ends below `POOL_MINIMUM`. Runs cannot overlap (concurrency group). It uses the repository secret `DATABASE_URL_PUZZLES`, which should be a role with only `select` and `insert` on `puzzles`.
- **Running it manually:** Actions, Top up puzzles, Run workflow; or locally `npm run puzzles:generate -- --difficulty all --use-targets` against a rehearsal branch. If grader thresholds change, existing puzzles keep their old grade until you run `npm run puzzles:regrade` (add `--dry-run` to see the moves first). It grades every stored puzzle again, moves it to its new difficulty and renumbers each difficulty 1..n in a single transaction; puzzle ids do not change. Rehearse on a Neon branch before production.
- **Safety:** the script refuses to write when the target is the `production` Neon branch (or the branch cannot be identified) unless you pass `--confirm-production`. Rehearse on a branch first: `neon branches create --name rehearsal --parent production`, then point `DATABASE_URL` and `NEON_BRANCH` at it for the run.

## Playing

Routes: `/` (home), `/play` (`?difficulty=hard`, optionally `&number=137` and `&seed=n`), `/stats`, `/achievements`, `/settings`, `/appearance`, `/account` and `/about`. Vercel rewrites every non-API path to `index.html` so direct links work.

- **Home:** one centred column that never scrolls, on any screen size or orientation. The cards are Resume (the game in progress, with its difficulty and time played), Play again (the last completed puzzle), Easy, Medium, Hard and Insane in a 2x2 grid, and Go to puzzle, which opens a picker (difficulty and number) in place of the cards. Stats, Achievements and Settings sit in a row below. Starting a game while one is in progress asks first, in place of the cards: Resume it, Start new game (the old one is recorded as abandoned) or Cancel.
- **Board:** same-digit, row/column/box and conflict highlighting; pencil notes with undo and redo (a notes switch, and digit-first input as a setting); keyboard play (digits, arrows, `N` for notes, `Ctrl+Z` / `Ctrl+Y`).
- **Timer and pause:** the clock starts on the first interaction and counts only active time. It stops while paused, while the tab is hidden or the app is backgrounded, and when the game ends. Pause replaces the board with a "Paused" cover.
- **Mistakes:** a digit that differs from the solution counts when it is entered and never goes down, even after undo. The setting "Three strikes" (off by default) ends the game on the third mistake. "Vibrate on a mistake" is on by default.
- **Hints:** three per game. A hint fills the selected empty or wrong cell, or, with nothing selected, a cell the simplest available technique can place. A hinted cell is locked, is not undoable, never counts as a mistake and clears that digit from its peers' notes. A hint on a given, an earlier hint or an already-correct cell is refused and not used.
- **Finishing:** a win shows the completion screen (time, mistakes, hints used, a Hint-free badge, personal bests). The Stats page shows played, won, win rate, day streaks, best times per difficulty (hint-free and any) and the recent games.
- **Repeats:** puzzles finished on this device are sent as `exclude` so new games do not repeat them. If a player has finished every puzzle of a level, repeats are served in disguise with a short notice. Replaying a finished puzzle always goes through `disguisePuzzle` with a random seed kept in the URL, so reloading shows the same view.
- **First run:** a three step introduction shows the first time Home opens, and again from Settings, _How to play_.
- **Errors:** a crash while rendering shows a "Something went wrong" panel (Reload, Home) instead of a blank page.

### Accounts

Optional, username and password only, with **no recovery of any kind**; the registration form says so before the account is created. It keeps finished games, so statistics and history follow the player to other devices; achievements and settings follow too, while the game in progress stays on its device. Guests are unaffected.

- **Endpoints:** `POST /api/auth/register`, `/login`, `/logout`, `/logout-all`, `/password` (needs the current one and logs out other sessions), `GET /api/me`, `DELETE /api/me` (needs the password and removes every row) and `GET /api/me/export`. Writes must be same-origin JSON.
- **Passwords:** Argon2id (64 MiB, 3 passes), 10 to 128 characters, checked against a bundled list of 2,000 common ones. Only the hash is stored.
- **Sessions:** a random token in an `HttpOnly; Secure; SameSite=Lax` cookie for 30 days. The database keeps its SHA-256, and logging out deletes it; _Log out everywhere_ deletes all of the account's.
- **Rate limits** (counted in Postgres, keys hashed): login 5 per username and 20 per address each 15 minutes; registration 5 per address and per username each hour; puzzle fetches 120 per address and saves 120 per account each 10 minutes. Anyone can use up a username's attempts, which locks it for up to 15 minutes.
- **Testing on a phone:** the cookie is `Secure`, so signing in works on `https` and on `localhost`, but not on a plain `http` address on your network. Use a Vercel deployment.

### Saved games

- **What is sent:** a game finished while signed in is queued on the device and sent at once; if that fails it goes when the app next opens or the connection returns. Saving the same game twice has no effect.
- **Guest games** are sent only if the player chooses "Upload your guest progress" on the Account screen, and can then be removed from the device.
- **Endpoints:** `POST /api/games` (one), `POST /api/games/import` (up to 100) and `GET /api/stats?timeZone=`. Statistics are worked out from the games by the same `computeStats` as on the device. A signed-in player is also not served puzzles finished elsewhere.
- **Checks** are for sanity, not anti-cheat: the puzzle must exist, at most 3 hints, and a win needs at least half a second per empty cell. An account holds at most 10,000 games.

### Achievements on the account

- **The server decides.** After saving games it runs the same engine as the app over everything the account holds. A device can never claim an achievement; it sends the themes it has tried, its calendar's time zone, and when it unlocked things, which can only move an earned date earlier.
- **On the device** the account's unlocks are kept beside the guest's own, so they show offline and are not announced twice. Logging out removes them.
- **Endpoints:** `GET` and `POST /api/achievements`.
- **After changing the catalogue,** run `npm run achievements:backfill -w @sudoku/scripts` against the database (it asks for `--confirm-production` there). It only ever adds, so it is safe to repeat.

### Themes and settings

Every colour comes from a design token. The tokens live in one typed object, `THEMES` in `shared/src/theme/theme.ts`, for four themes: Light, Dark, High contrast and AMOLED black (plus System, which follows the device and changes live). Settings (`/settings`, also reachable from Home and from the in-game panel) fit one screen without scrolling, in one column upright and two columns sideways or on a wide screen: Gameplay (highlights, digit-first, notes, three strikes, vibration) and Appearance (theme as a drop-down, board size, digit size, left-handed layout, motion).

- **Changing a token:** edit `shared/src/theme/theme.ts`, then run `npm run theme:build`. It regenerates `frontend/src/features/theme/tokens/tokens.css`; a test fails if the file is out of date. No component style may contain a colour literal (a test scans every stylesheet), only `var(--token)`.
- **Contrast:** `shared/src/theme/theme.test.ts` checks every theme: AA text contrast for digits, notes and conflicts on every cell state, 3:1 for the highlight ring and focus ring, and that peer, same-number and selected cells stay distinguishable and get stronger in that order. Same-number cells also use a dashed outline and the selected cell a solid ring, so colour is never the only cue.
- **No flash:** `frontend/vite.config.ts` puts a small script in the page head (`renderPrePaintScript`) that sets `data-theme` and the browser `theme-color` from the stored setting before the first paint. If a Content-Security-Policy is added later, this inline script needs a hash or nonce.
- **Left-handed layout** mirrors the header buttons, the status row and the action bar, and in landscape puts the controls to the left of the board. The number pad keeps its order.
- **Settings store:** `sudoku.settings` is versioned (`SETTINGS_VERSION`, currently 2). A version 1 record is read and the new options take their defaults.

### Data kept on the device

Everything below lives in the browser (IndexedDB through `idb-keyval`, falling back to memory where it is unavailable, plus `localStorage` for settings). Only finished games are sent to the server, and only for a signed-in player or one who chooses to upload them.

| Key                                | What                                                                                                                                                                                      | Where in the code                         |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `in-progress-game`                 | The one game in progress: puzzle, board, notes, undo history, timer, mistakes, hints used. Saved shortly after each change, when the page is hidden, and every few seconds for the clock. | `frontend/src/saved.ts`, `useSaveGame.ts` |
| `game-records`                     | One record for every game that ended: `completed`, `failed` or `abandoned`, with time, mistakes, `hintsUsed` and `hintFree`. Stats and "puzzles already played" are derived from these.   | `frontend/src/records.ts`                 |
| `achievements`                     | Unlocked achievements (`code`, `unlockedAt`, `gameId`) and the themes the player has used. What is earned is recomputed from `game-records`; this keeps when each one was unlocked.       | `frontend/src/achievements/store.ts`      |
| `sudoku.settings` (`localStorage`) | Highlight, input and gameplay settings.                                                                                                                                                   | `frontend/src/settings/settings.ts`       |

Starting, abandoning and finishing a game are plain functions that take their stores as arguments (`startGame`, `abandonSavedGame`, `finishGame`); the hooks only call them. When a game ends the result is recorded first, then the saved game is cleared, then achievements are awarded. Closing the app part way can offer a recorded game for resume again, but cannot lose the result.

The in-progress game carries a `schemaVersion` (currently 3). Older versions (1 and 2) are upgraded when read; an unknown version, or data that does not belong to its puzzle, is ignored and a new game starts. Bump `SAVED_GAME_VERSION` and extend `parseSavedGame` when the stored shape changes. Statistics are never stored: `computeStats` and `personalBests` in `shared` rebuild them from the records. Achievements work the same way: the catalogue and `evaluate` live in `shared/src/achievements.ts` (pure, no browser APIs), and adding one means adding an entry to `ACHIEVEMENTS`. A corrected definition grants retroactively the next time it is evaluated.

## Conventions

- Branches: `feature/<short-description>`; open a pull request into `main`.
- CI must pass (format check, lint, typecheck, test, build) before merging.
- Releases follow [`docs/release-checklist.md`](docs/release-checklist.md).

## Licence

[MIT](LICENSE)
