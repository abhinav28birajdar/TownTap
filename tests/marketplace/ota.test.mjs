import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {updateTarget} from '../../scripts/update-target.mjs';
const require=createRequire(import.meta.url);
const env={GITHUB_REF:'refs/heads/master',CHANNEL:'preview',NOTE:'Test update',
  TOWNTAP_RUNTIME:require('../../app.json').expo.runtimeVersion,
  TOWNTAP_TEST_PRODUCTION_ID:require('../../eas.json').build.preview.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID};
test('OTA exports are scoped to master, channel, registered project and approved native runtime',()=>{
  assert.equal(updateTarget(env).EXPO_PUBLIC_APPWRITE_PROJECT_ID,env.TOWNTAP_TEST_PRODUCTION_ID);
  for(const patch of [{GITHUB_REF:'refs/heads/main'},{CHANNEL:'production'},{NOTE:''},{TOWNTAP_RUNTIME:'old'},
    {TOWNTAP_TEST_PRODUCTION_ID:'wrong'},{CHANNEL:'staging',TOWNTAP_TEST_PROJECT_ID:env.TOWNTAP_TEST_PRODUCTION_ID}]){
    assert.throws(()=>updateTarget({...env,...patch}));
  }
  const staging={...env,CHANNEL:'staging',TOWNTAP_TEST_PROJECT_ID:'fixture',TOWNTAP_TEST_ENDPOINT:'https://sgp.cloud.appwrite.io/v1'};
  assert.equal(updateTarget(staging).EXPO_PUBLIC_APPWRITE_PROJECT_ID,'fixture');
  assert.equal(updateTarget(staging).EXPO_PUBLIC_APPWRITE_ENDPOINT,staging.TOWNTAP_TEST_ENDPOINT);
});
