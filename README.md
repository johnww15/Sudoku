# Sudoku

A mobile-first Sudoku web app with four difficulty levels, hint tracking, achievements, and customisable themes. Built as a React frontend and a Node API in a single repository, deployed on Vercel with PostgreSQL on Neon.

The full product and technical specification is in [docs/SPEC.md](docs/SPEC.md).

## Tech stack

- **Frontend:** React, TypeScript, Vite
- **Backend:** Node, TypeScript, Hono (Vercel serverless functions)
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
- Change the schema in `backend/src/schema.ts`, run `npm run db:generate`, review the SQL in `backend/drizzle/`, then migrate. Try migrations on a branch first (`neon checkout dev --create`) before applying them to production.
- `neon.ts` declares the Neon services for the project; `neon deploy` applies it.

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
├── backend/    Hono API
├── shared/     Types and logic shared by frontend and backend
├── docs/       Specification
└── .github/    CI workflow and pull request template
```

Workspace packages are imported by name, for example `import { APP_NAME } from '@sudoku/shared'`.

## Conventions

- Branches: `feature/<short-description>`; open a pull request into `main`.
- CI must pass (format check, lint, typecheck, test, build) before merging.

## Licence

[MIT](LICENSE)
