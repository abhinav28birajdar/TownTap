import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';

const require = createRequire(new URL('../appwrite/functions/marketplace-api/package.json', import.meta.url));
export const sdk = require('node-appwrite') as typeof import('../appwrite/functions/marketplace-api/node_modules/node-appwrite/dist/index.js');

type Table = { public?: boolean; columns: Record<string, string>; indexes?: Record<string, string[]> };
export const schema = JSON.parse(await readFile(new URL('../appwrite/schema.json', import.meta.url), 'utf8')) as Record<string, Table>;

export function adminConnection() {
  const endpoint = process.env.APPWRITE_ENDPOINT;
  const project = process.env.APPWRITE_PROJECT_ID;
  const key = process.env.APPWRITE_SERVER_API_KEY;
  const databaseId = process.env.TOWNTAP_DATABASE_ID || 'marketplace';
  const url = endpoint ? new URL(endpoint) : null;
  if (!url || url.protocol !== 'https:' || url.username || url.password || url.search || url.hash || !/^\/v1\/?$/.test(url.pathname) || !project || !key) {
    throw new Error('Set APPWRITE_ENDPOINT, APPWRITE_PROJECT_ID, and APPWRITE_SERVER_API_KEY using a server-only environment.');
  }
  const target = process.env.TOWNTAP_ENVIRONMENT;
  if (!['staging', 'production'].includes(target ?? '')) throw new Error('Choose TOWNTAP_ENVIRONMENT=staging or production.');
  const production = process.env.TOWNTAP_TEST_PRODUCTION_ID?.trim().toLowerCase();
  if (!production) throw new Error('Confirm the permanent project ID before provisioning.');
  if ((target === 'production') !== (project.trim().toLowerCase() === production)) {
    throw new Error('The selected project does not match the TownTap environment.');
  }
  if (target === 'production' && (endpoint !== process.env.TOWNTAP_PRODUCTION_ENDPOINT || !/^[a-z0-9-]+\.cloud\.appwrite\.io$/.test(url.hostname))) throw new Error('Production endpoint mismatch.');
  if (target === 'staging' && (project !== process.env.TOWNTAP_TEST_PROJECT_ID || project.toLowerCase() === '6b1eabf7001cde0a175d')) throw new Error('Confirm the isolated staging project.');
  const client = new sdk.Client().setEndpoint(endpoint!).setProject(project).setKey(key);
  return { databaseId, client, db: new sdk.TablesDB(client) };
}

export async function optional<T>(get: () => Promise<T>): Promise<T | null> {
  try {
    return await get();
  } catch (cause) {
    if ((cause as { code?: number }).code === 404) return null;
    throw cause;
  }
}

export async function* rows(db: InstanceType<typeof sdk.TablesDB>, databaseId: string, tableId: string) {
  let cursor = '';
  for (;;) {
    const queries = [sdk.Query.limit(100), sdk.Query.orderAsc('$id')];
    if (cursor) queries.push(sdk.Query.cursorAfter(cursor));
    const page = await db.listRows({ databaseId, tableId, total: false, queries });
    yield* page.rows;
    if (page.rows.length < 100) return;
    cursor = page.rows.at(-1)!.$id;
  }
}
