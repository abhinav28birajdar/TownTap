import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {openSnapshot,sealSnapshot} from '../../scripts/vault.mjs';

test('encrypted snapshots round trip and reject missing keys and damaged files',()=>{
  const key=randomBytes(32).toString('hex');
  const snapshot={tables:{sample:[{name:'local sample'}]}};
  assert.throws(()=>sealSnapshot(snapshot,''));
  const record=sealSnapshot(snapshot,key);
  assert.ok(!JSON.stringify(record).includes('local sample'));
  assert.deepEqual(openSnapshot(record,key),snapshot);
  assert.throws(()=>openSnapshot(record,randomBytes(32).toString('hex')));
  assert.throws(()=>openSnapshot({...record,payload:record.payload.slice(4)},key));
});
