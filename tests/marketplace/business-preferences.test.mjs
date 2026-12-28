import assert from 'node:assert/strict';
import test from 'node:test';
import { businessPreferences } from '../../appwrite/functions/marketplace-api/tools.mjs';

const base = { visit: 'store', accepting: true, pickupOnly: false, radius: 10, experience: 1, hours: JSON.stringify([[540, 1020], null, null, null, null, null, null]) };
test('omitted break clears both fields', () => { const data = businessPreferences(base); assert.equal(data.breakStart, null); assert.equal(data.breakEnd, null); });
test('valid break is retained', () => { const data = businessPreferences({ ...base, breakStart: 600, breakEnd: 660 }); assert.equal(data.breakStart, 600); assert.equal(data.breakEnd, 660); });
test('incomplete or invalid breaks are rejected', () => { for (const fields of [{ breakStart: 600 }, { breakStart: 600, breakEnd: 600 }, { breakStart: 601, breakEnd: 660 }]) assert.throws(() => businessPreferences({ ...base, ...fields })); });
