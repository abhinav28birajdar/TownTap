import { Query } from 'node-appwrite';
import { integer, requireValue, segmentTimes, slotId, slotMillis, slotTimes, stableId } from './domain.mjs';

export const policy = 'Cancel while pending for no charge. For a confirmed visit, cancel before the appointment starts. No online payment is collected.';
export const timeZone = 'Asia/Kolkata';
export const holdLife = 5 * 60000;
export function budget(operations) {
  requireValue(operations <= 100, 'Too many changes for one reservation. Choose a nearer time.', 409);
}
export function interval(row, startAt = row.startAt) {
  const before = integer(row.beforeMinutes ?? 0, 'Preparation', 0, 90);
  const after = integer(row.afterMinutes ?? 0, 'Cleanup', 0, 90);
  const start = Date.parse(startAt) - Math.ceil(before / 15) * slotMillis;
  return segmentTimes(start, row.durationMinutes + 15 * (Math.ceil(before / 15) + Math.ceil(after / 15)));
}
export function weeklyHours(input) {
  let days;
  try { days = JSON.parse(input); } catch { /* invalid below */ }
  requireValue(Array.isArray(days) && days.length === 7 && days.some(Boolean), 'Set at least one open day.');
  for (const day of days) {
    if (day === null) continue;
    requireValue(Array.isArray(day) && day.length === 2 && day[0] !== day[1] &&
      day.every(v => Number.isInteger(v) && v >= 0 && v <= 1440 && v % 15 === 0) && day[0] < 1440,
      'Set hours on 15-minute boundaries. Use a blank day for closed.');
  }
  return days;
}
const istClock = new Intl.DateTimeFormat('en-US', { timeZone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle:'h23' });
export function isOpen(hours, iso, zone = timeZone) {
  if (!hours) return true; // Legacy businesses have no published schedule.
  const parts = (zone===timeZone?istClock:new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', hour: '2-digit',
    minute: '2-digit', hourCycle: 'h23' })).formatToParts(new Date(iso));
  const local = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(local.weekday);
  const minute = Number(local.hour) * 60 + Number(local.minute);
  const today = hours[day], yesterday = hours[(day + 6) % 7];
  return Boolean((today && minute >= today[0] && (today[1] < today[0] || minute < today[1])) ||
    (yesterday && yesterday[1] < yesterday[0] && minute < yesterday[1]));
}
export function occupied(service, business, startAt, now = Date.now()) {
  slotTimes(startAt, service.durationMinutes, now);
  const times = interval(service, startAt);
  const holidays = new Set(business.holidays ? JSON.parse(business.holidays) : []);
  requireValue(business.accepting !== false && times.every(time => {
    const local = new Date(Date.parse(time) + 330 * 60000);
    if(service.weekdays&&!service.weekdays.includes(String(local.getUTCDay())))return false;
    const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
    return !holidays.has(local.toISOString().slice(0,10)) &&
      (business.breakStart == null || minutes < business.breakStart || minutes >= business.breakEnd);
  }), 'This time is outside the provider’s availability.', 409);
  const hours = business.hours ? weeklyHours(business.hours) : null;
  requireValue(Date.parse(times[0]) > now && times.every(t => isOpen(hours, t, business.timeZone)),
    'Choose a time within business hours, including preparation and cleanup.', 409);
  return times;
}
export function assertHold(hold, uid, now = Date.now()) {
  requireValue(hold.customerId === uid, 'This time is reserved by another customer.', 403);
  requireValue(hold.status === 'held' && Date.parse(hold.expiresAt) > now, 'Your hold expired. Choose a time again.', 409);
}
export function changes(oldTimes, newTimes) {
  const remove = oldTimes.filter(t => !newTimes.includes(t));
  const add = newTimes.filter(t => !oldTimes.includes(t));
  // Transition guard, booking, timeline, availability, team notice, recipient and up to ten pushes.
  budget(remove.length + add.length + 16);
  return { remove, add };
}

export async function closeHold(db, databaseId, hold, status, transactionId) {
  const ref = (tableId, rowId) => ({ databaseId, tableId, rowId, transactionId });
  // Exactly one confirmation, release or expiry can consume this unique guard.
  await db.createRow({ ...ref('state_transitions', stableId('hold', hold.$id)), data: { recordId: hold.$id }, permissions: [] });
  const times = interval(hold);
  budget(times.length + 20);
  const locks = await db.listRows({ databaseId, tableId: 'slot_locks', transactionId, total: false,
    queries: [Query.equal('$id', times.map(time => slotId(hold.businessId, time))), Query.limit(times.length)] });
  requireValue(locks.rows.length === times.length && locks.rows.every(lock => lock.bookingId === hold.$id),
    'Reservation changed. Check availability again.', 409);
  if (status === 'confirmed') assertHold(hold, hold.customerId);
  else {
    for (const lock of locks.rows) await db.deleteRow(ref('slot_locks', lock.$id));
    await db.upsertRow({ ...ref('availability', hold.businessId), data: { version: stableId(status, hold.$id) }, permissions: [] });
  }
  await db.updateRow({ ...ref('booking_holds', hold.$id), data: { status } });
}

export async function expireHolds(db, databaseId, filters = [], limit = 8) {
  const now = Date.now();
  const { rows } = await db.listRows({ databaseId, tableId: 'booking_holds', total: false, queries: [
    Query.equal('status', 'held'), Query.lessThanEqual('expiresAt', new Date(now).toISOString()),
    ...filters, Query.orderAsc('expiresAt'), Query.limit(limit),
  ] });
  for (const row of rows) {
    const { $id: transactionId } = await db.createTransaction({ ttl: 60 });
    try {
      const current = await db.getRow({ databaseId, tableId: 'booking_holds', rowId: row.$id, transactionId });
      if (current.status === 'held' && current.$updatedAt === row.$updatedAt && Date.parse(current.expiresAt) <= now) {
        await closeHold(db, databaseId, current, 'expired', transactionId);
        await db.updateTransaction({ transactionId, commit: true });
      } else await db.updateTransaction({ transactionId, rollback: true });
    } catch (err) {
      await db.updateTransaction({ transactionId, rollback: true }).catch(() => {});
      if (err.code !== 409) throw err;
    }
  }
}
