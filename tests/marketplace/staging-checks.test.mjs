import test from 'node:test';
import assert from 'node:assert/strict';
import {stagingChecks} from '../../scripts/staging-checks.mjs';

const now=Date.parse('2026-12-16T00:00:00Z');
function fixture() {
  return {
    TOWNTAP_ENVIRONMENT:'staging',TOWNTAP_TEST_ENDPOINT:'https://cloud.appwrite.io/v1',
    TOWNTAP_TEST_PROJECT_ID:'test-shop',TOWNTAP_TEST_PRODUCTION_ID:'permanent',
    TOWNTAP_TEST_JOURNEY_FIXTURE:'test-shop',TOWNTAP_CASH_FIXTURE_PROJECT_ID:'test-shop',
    TOWNTAP_TEST_SERVICE_ID:'haircut',TOWNTAP_TEST_PRODUCT_ID:'bread',TOWNTAP_TEST_CHAT_ORDER:'thread',
    TOWNTAP_TEST_COMPLETED_CASH_ORDER:'paid',TOWNTAP_TEST_START_AT:'2026-12-18T05:30:00.000Z',
    TOWNTAP_TEST_JOURNEY_START_AT:'2026-12-19T06:45:00.000Z',
    TOWNTAP_TEST_CUSTOMER_SESSIONS:JSON.stringify(['one','two','three','four','five']),
    TOWNTAP_TEST_JOURNEY_SESSIONS:JSON.stringify({customer:'one',owner:'shop',other:'two',driver:'driver'}),
    TOWNTAP_TEST_CHAT_SESSIONS:JSON.stringify({customer:'one',owner:'shop',outsider:'two'}),
    TOWNTAP_TEST_CASH_CUSTOMER_SESSION:'one',TOWNTAP_TEST_CASH_OUTSIDER_SESSION:'two',
    TOWNTAP_TEST_CASH_COLLECTOR_SESSION:'shop',TOWNTAP_TEST_CASH_OWNER_SESSION:'shop',
  };
}
test('staging preflight accepts independent fixtures and rejects every missing field',()=>{
  const input=fixture();
  assert.equal(stagingChecks(input,now),true);
  for(const key of Object.keys(input))assert.throws(()=>stagingChecks({...input,[key]:undefined},now),key);
});
test('staging preflight rejects shared projects, duplicate sessions and conflicting test data',()=>{
  const input=fixture();
  for(const override of [
    {TOWNTAP_ENVIRONMENT:'production'},{TOWNTAP_TEST_PRODUCTION_ID:input.TOWNTAP_TEST_PROJECT_ID},
    {TOWNTAP_TEST_CHAT_ORDER:input.TOWNTAP_TEST_COMPLETED_CASH_ORDER},
    {TOWNTAP_TEST_CUSTOMER_SESSIONS:'["one","one","two","three","four"]'},
    {TOWNTAP_TEST_JOURNEY_SESSIONS:'{}'},{TOWNTAP_TEST_CHAT_SESSIONS:'invalid'},
    {TOWNTAP_TEST_CASH_OUTSIDER_SESSION:'shop'},{TOWNTAP_TEST_START_AT:input.TOWNTAP_TEST_JOURNEY_START_AT},
    {TOWNTAP_TEST_START_AT:'2026-12-17T05:31:00.000Z'},{TOWNTAP_CASH_FIXTURE_PROJECT_ID:'other'},
    {TOWNTAP_TEST_JOURNEY_FIXTURE:'other'},
  ])assert.throws(()=>stagingChecks({...input,...override},now));
});
