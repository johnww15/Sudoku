# Threat model

Last reviewed: 2026-12-27 (SUD-022). Revisit when a new kind of data, endpoint or third party is added.

## What is worth protecting

| Asset                               | Why it matters                                                    |
| ----------------------------------- | ----------------------------------------------------------------- |
| Passwords                           | Players reuse them elsewhere.                                     |
| Sessions                            | Holding one is being that player.                                 |
| Saved games, achievements, settings | The player's history. No email address or real name is collected. |
| The database credentials            | Full control of all of the above and of the puzzles.              |
| The puzzle pool                     | Costs generation time to rebuild.                                 |
| The deployed code                   | Whoever changes it controls every player's browser.               |

## Trust boundaries

| Boundary                        | What is assumed                                                                                                                                          |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser to API                  | Nothing sent is trusted: bodies and queries are validated, the player comes only from the session cookie, and achievements are worked out by the server. |
| API to database                 | The API connects as the database owner for now. A role limited to the app's tables is written (`app-database-role.sql`) but not yet in use.              |
| Build and workflows to database | Migrations use the owner role; the weekly top-up uses a role that can only read and add puzzles.                                                         |
| GitHub and Vercel               | Merging to `main` releases, so these two accounts are as powerful as the database owner.                                                                 |

## Threats and what answers them

| Threat                                          | Answer                                                                                                                                                 |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Guessing passwords                              | Argon2id; limits per username and per address; common passwords refused.                                                                               |
| Finding out which usernames exist by logging in | The same answer and the same work whether or not the name exists.                                                                                      |
| Stealing a session                              | `HttpOnly; Secure; SameSite=Lax` cookie; only a hash is stored; a new token on each login; 30 day expiry; log out, or log out everywhere.              |
| Another site acting as the player (CSRF)        | `SameSite=Lax`, JSON-only writes, and `Sec-Fetch-Site` or `Origin` must show the app itself.                                                           |
| Injected script (XSS)                           | React escapes output; the content security policy allows only the app's files and one hashed inline script.                                            |
| Framing, protocol downgrade, type sniffing      | `frame-ancestors 'none'`, HSTS, `nosniff`.                                                                                                             |
| Flooding or filling the database                | Body size limits; rate limits on puzzle fetches and on writes; a cap of games per account.                                                             |
| Secrets in code or logs                         | Secrets live only in Vercel, GitHub and `.env.local`; logs carry the kind of error and its database code, never messages, parameters or personal data. |
| Vulnerable dependencies                         | CI fails on a high or critical advisory; Dependabot proposes updates weekly.                                                                           |

## Accepted risks

- **The API has more database access than it needs** until it connects with the restricted role, so a flaw in it could reach every table.
- **Solutions are sent to the device.** Offline play and instant feedback need them, so a player can cheat. There are no public rankings.
- **Times and results are reported by the device.** They are only sanity-checked, and only affect that player's own statistics.
- **The puzzle pool can be copied slowly.** The rate limit slows it; the puzzles are generated and replaceable.
- **Registration says when a username is taken.** It has to.
- **A username can be locked for 15 minutes** by someone making wrong guesses.
- **No password recovery or change.** There is no email address. A forgotten password means a new account, and a known one can only be answered by logging out everywhere and asking the owner to delete the account.
- **The address hashes in the rate-limit table could be reversed** by someone who already reads the database. They are removed after a day, at the next login or registration.
- **Vercel and Neon are trusted** with the data they host. Vercel's own request logs hold addresses.
- **No external penetration test.**

## Secrets and variables

| Name                    | Where it is set                                  | Access it gives                                     |
| ----------------------- | ------------------------------------------------ | --------------------------------------------------- |
| `DATABASE_URL`          | Vercel (Production, Preview), `.env.local`       | Database owner, until the restricted role is in use |
| `DATABASE_URL_UNPOOLED` | Vercel (Production), GitHub secret, `.env.local` | Database owner, for migrations                      |
| `DATABASE_URL_PUZZLES`  | GitHub secret                                    | Read and add puzzles only                           |

`TEST_DATABASE_URL`, `NEON_BRANCH`, `PORT` and `VITE_API_PROXY_TARGET` are not secrets.
