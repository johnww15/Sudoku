import { attachDatabasePool } from '@vercel/functions';
import { handle } from 'hono/vercel';
import { createApp } from './app';
import { getDatabase, getDatabasePool } from './db';
import { checkDatabase } from './health';

attachDatabasePool(getDatabasePool());

const app = createApp({ checkDatabase: () => checkDatabase(getDatabase()) });

export const GET = handle(app);
export const POST = handle(app);
export const PUT = handle(app);
export const PATCH = handle(app);
export const DELETE = handle(app);
