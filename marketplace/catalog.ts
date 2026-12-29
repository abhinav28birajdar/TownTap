import type { Business, Offering, Review } from './backend';

type Schedule = Pick<Business, 'hours' | 'holidays' | 'timeZone' | 'breakStart' | 'breakEnd'>;
type Range = [number, number];
export function parseHours(raw?: string): (Range | null)[] | undefined {
  if (!raw) return;
  try {
    const hours: unknown = JSON.parse(raw);
    if (
      Array.isArray(hours) &&
      hours.length === 7 &&
      hours.some(Boolean) &&
      hours.every(
        (pair) =>
          pair === null ||
          (Array.isArray(pair) &&
            pair.length === 2 &&
            pair.every((n) => Number.isInteger(n) && n >= 0 && n <= 1440 && n % 15 === 0) &&
            pair[0] < 1440 &&
            pair[0] !== pair[1]),
      )
    )
      return hours;
  } catch {
    /* An invalid schedule should not prevent browsing the shop. */
  }
}

export function parseHolidays(raw?: string): string[] | undefined {
  if (!raw) return [];
  try {
    const dates: unknown = JSON.parse(raw);
    if (Array.isArray(dates) && dates.every(day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day))) return dates;
  } catch { /* Require the provider to correct an unreadable calendar. */ }
}

export function clockTime(minutes: number) {
  return [Math.floor(minutes / 60), minutes % 60].map((value) => String(value).padStart(2, '0')).join(':');
}

// The booking API publishes Asia/Kolkata hours, including overnight shifts.
export function openStatus(shop: Schedule, now: number) {
  const hours = parseHours(shop.hours);
  if (!hours || (shop.timeZone && shop.timeZone !== 'Asia/Kolkata')) return;
  const local = new Date(now + 330 * 60000);
  const day = local.getUTCDay();
  const minute = local.getUTCHours() * 60 + local.getUTCMinutes();
  const holidays = parseHolidays(shop.holidays);
  if (!holidays) return;
  if (holidays.includes(local.toISOString().slice(0, 10))) return 'Closed today';
  const today = hours[day];
  const previous = hours[(day + 6) % 7];
  if (!(
    (today && minute >= today[0] && (today[1] < today[0] || minute < today[1])) ||
    (previous && previous[1] < previous[0] && minute < previous[1])
  ))
    return 'Closed';
  if (shop.breakStart != null && shop.breakEnd != null && minute >= shop.breakStart && minute < shop.breakEnd)
    return 'On break';
  return 'Open now';
}

export function distanceKm(
  shop: Pick<Business, 'latitude' | 'longitude'>,
  point?: { latitude: number; longitude: number },
) {
  if (!point || shop.latitude == null || shop.longitude == null) return Infinity;
  const rad = Math.PI / 180;
  const chord =
    Math.sin(((shop.latitude - point.latitude) * rad) / 2) ** 2 +
    Math.cos(point.latitude * rad) *
      Math.cos(shop.latitude * rad) *
      Math.sin(((shop.longitude - point.longitude) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, chord)));
}

export type Summary = { names: string[]; low?: number; rating?: number; count: number };
export function summarize(
  keys: string[],
  offers: Pick<Offering, 'businessId' | 'name' | 'priceMinor' | 'stock'>[],
  reviews: Pick<Review, 'businessId' | 'rating'>[],
) {
  const result = new Map<string, Summary>(keys.map((id) => [id, { names: [], count: 0 }]));
  for (const item of offers) {
    const summary = result.get(item.businessId);
    if (!summary) continue;
    summary.names.push(item.name);
    if (item.stock == null || item.stock > 0) summary.low = Math.min(summary.low ?? Infinity, item.priceMinor);
  }
  for (const row of reviews) {
    const summary = result.get(row.businessId);
    if (!summary) continue;
    summary.count++;
    summary.rating = (summary.rating ?? 0) + row.rating;
  }
  for (const summary of result.values()) if (summary.rating !== undefined) summary.rating /= summary.count;
  return Array.from(result.entries());
}

export const pageSize = 100;
// The SDK returns a page even when the total is unknown. Stop on a short page
// and fail explicitly on a stalled cursor instead of showing partial ratings.
export async function collectPages<T extends { $id: string }>(
  read: (cursor?: string) => Promise<T[]>,
  signal?: AbortSignal,
) {
  const rows = new Map<string, T>();
  let cursor: string | undefined;
  for (;;) {
    if (signal?.aborted) throw new Error('Catalog request cancelled.');
    const page = await read(cursor);
    const count = rows.size;
    for (const row of page) rows.set(row.$id, row);
    if (page.length < pageSize) return [...rows.values()];
    if (count === rows.size || cursor === page.at(-1)?.$id) throw new Error('Catalog pagination stalled.');
    cursor = page.at(-1)?.$id;
  }
}

export function matchesSearch(search: string, values: (string | undefined)[]) {
  const words = search.trim().toLowerCase().split(/\s+/);
  const haystack = values.join(' ').toLowerCase();
  return words.every((word) => haystack.includes(word));
}
