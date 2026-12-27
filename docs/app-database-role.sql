-- The role the API connects as: it can use the app's tables and nothing else, so a flaw in the API
-- cannot change the schema or the puzzles. Run once as the database owner, after choosing a
-- password, then use this role's pooled connection string as the DATABASE_URL in Vercel. Migrations
-- keep using the owner (DATABASE_URL_UNPOOLED). A migration that adds a table must be granted here.
create role sudoku_app login password 'CHOOSE-A-LONG-RANDOM-PASSWORD';

grant usage on schema public, drizzle to sudoku_app;
grant select on puzzles, app_meta, drizzle.__drizzle_migrations to sudoku_app;
grant select, insert, update, delete
  on users, sessions, auth_limits, games, user_achievements, user_preferences
  to sudoku_app;
