import assert from 'node:assert/strict';
import test from 'node:test';
import { dayCandidates } from '../../appwrite/functions/marketplace-api/tools.mjs';

const now = Date.parse('2027-01-03T00:00:00.000Z');
const service = { durationMinutes: 30, beforeMinutes: 15, afterMinutes: 15 };
const business = { accepting: true, hours: JSON.stringify([null, [540, 720], null, null, null, null, null]), holidays: '[]', breakStart: 600, breakEnd: 630, timeZone: 'Asia/Kolkata' };
const times = ['2027-01-04T03:45:00.000Z', '2027-01-04T05:15:00.000Z', '2027-01-04T05:30:00.000Z', '2027-01-04T05:45:00.000Z'];
test('candidates include preparation and cleanup within hours and outside break', () => { assert.deepEqual(dayCandidates('2027-01-04', service, business, new Set(), now), times); });
test('busy intervals exclude every overlapping candidate', () => { const busy = new Set([Date.parse('2027-01-04T05:30:00.000Z')]); assert.deepEqual(dayCandidates('2027-01-04', service, business, busy, now), [times[0]]); });
test('holiday and invalid calendar date', () => { assert.deepEqual(dayCandidates('2027-01-04', service, { ...business, holidays: '["2027-01-04"]' }, new Set(), now), []); assert.throws(() => dayCandidates('2027-02-30', service, business, new Set(), now)); });
