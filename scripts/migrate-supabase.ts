import { readFile } from 'node:fs/promises';
import { writeSnapshot, type Snapshot, type SnapshotRow } from './snapshot.ts';

type SourceRow = Record<string, unknown>;
const [input, output] = process.argv.slice(2);
if (!input || !output) throw new Error('Usage: node scripts/migrate-supabase.ts <reviewed-catalog-export.json> <private-snapshot.json>');
const source = JSON.parse(await readFile(input, 'utf8')) as Record<string, SourceRow[]>;
const supported = ['categories', 'businesses', 'services'];
if (Object.keys(source).some(table => !supported.includes(table)) || supported.some(table => !Array.isArray(source[table]))) {
  throw new Error('Provide the reviewed categories, businesses and services export. Other tables require separate migration.');
}
const converted: Snapshot = { version: 1, source: 'supabase-catalog', tables: { categories: [], business_private: [], businesses: [], services: [] } };
const string = (value: unknown, label: string) => {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`Missing or invalid ${label}.`);
  return value;
};
function row(input: SourceRow, data: Record<string, unknown>, permissions: string[] = []): SnapshotRow {
  const timestamps: Record<string, string> = {};
  if (input.created_at != null) timestamps.$createdAt = new Date(string(input.created_at, 'created_at')).toISOString();
  if (input.updated_at != null) timestamps.$updatedAt = new Date(string(input.updated_at, 'updated_at')).toISOString();
  return { id: string(input.id, 'ID'), data: { ...data, ...timestamps }, permissions };
}
function minorUnits(value: unknown) {
  const result = /^(\d{1,6})(?:\.(\d{1,2}))?$/.exec(String(value));
  if (!result) throw new Error('A service has an invalid legacy price.');
  return Number(result[1]) * 100 + Number((result[2] ?? '').padEnd(2, '0'));
}
for (const item of source.categories) {
  if (item.is_active === false) throw new Error('Review archived categories before generating an active catalog.');
  converted.tables.categories.push(row(item, { name: string(item.name, 'category name') }));
}
for (const item of source.businesses) {
  const data = { name: string(item.name, 'business name'), description: item.description ?? '', categoryId: string(item.category_id, 'category reference') };
  const ownerId = string(item.owner_id, 'owner ID');
  const approved = item.approved_for_appwrite === true;
  converted.tables.business_private.push(row(item, { ...data, ownerId, status: approved ? 'approved' : 'pending' }, [`read("user:${ownerId}")`, 'read("label:towntapadmin")']));
  if (approved) converted.tables.businesses.push(row(item, data));
}
const publicBusinesses = new Set(converted.tables.businesses.map(item => item.id));
for (const item of source.services) {
  const businessId = string(item.business_id, 'business reference');
  if (!publicBusinesses.has(businessId)) throw new Error('An imported service requires a reviewed approved business.');
  const durationMinutes = Number(item.duration_minutes);
  if (!Number.isInteger(durationMinutes) || durationMinutes < 15 || durationMinutes > 720 || durationMinutes % 15) {
    throw new Error('Resolve service durations outside the 15-minute scheduling model before importing.');
  }
  converted.tables.services.push(row(item, {
    businessId, name: string(item.name, 'service name'), priceMinor: minorUnits(item.price),
    durationMinutes, active: item.is_active === true,
  }));
}
await writeSnapshot(output, converted);
console.log('Catalog snapshot generated. Reconcile user IDs before applying it to Appwrite.');
