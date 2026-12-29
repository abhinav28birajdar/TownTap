import {readSessions,stagingProject} from './staging-project.mjs';
import {id,slotTimes} from '../appwrite/functions/marketplace-api/domain.mjs';

// Validate the entire isolated fixture before consuming an appointment or last product.
export function stagingChecks(env=process.env, now=Date.now()) {
  const {project}=stagingProject(env);
  if (env.TOWNTAP_ENVIRONMENT !== 'staging' || project !== env.TOWNTAP_CASH_FIXTURE_PROJECT_ID ||
    project !== env.TOWNTAP_TEST_JOURNEY_FIXTURE) throw new Error('Check the staging fixture project IDs.');
  for (const name of ['SERVICE_ID','PRODUCT_ID','COMPLETED_CASH_ORDER','CHAT_ORDER']) id(env['TOWNTAP_TEST_'+name]);
  if (env.TOWNTAP_TEST_CHAT_ORDER === env.TOWNTAP_TEST_COMPLETED_CASH_ORDER) {
    throw new Error('Use separate chat and cash orders.');
  }
  const booking=env.TOWNTAP_TEST_START_AT;
  const journey=env.TOWNTAP_TEST_JOURNEY_START_AT;
  for(const start of [booking,journey]) slotTimes(start,15,now);
  if(booking===journey) throw new Error('Choose non-overlapping times for the booking and journey tests.');
  function sessions(group,values,minimum) {
    if(!Array.isArray(values) || values.length<minimum || values.some(value=>typeof value!=='string'||!value.trim()) ||
      values.length !== new Set(values).size) throw new Error('Provide independent staging sessions for '+group+'.');
  }
  sessions('bookings',readSessions(env.TOWNTAP_TEST_CUSTOMER_SESSIONS),5);
  for(const [group,roles] of [['JOURNEY',['customer','owner','other','driver']],['CHAT',['customer','owner','outsider']]]) {
    const credentials=readSessions(env['TOWNTAP_TEST_'+group+'_SESSIONS']);
    sessions(group,roles.map(role=>credentials?.[role]),roles.length);
  }
  const cash=role=>env['TOWNTAP_TEST_CASH_'+role+'_SESSION'];
  sessions('cash',['CUSTOMER','OUTSIDER','COLLECTOR'].map(cash),3);
  sessions('refund',['CUSTOMER','OUTSIDER','OWNER'].map(cash),3);
  return true;
}
