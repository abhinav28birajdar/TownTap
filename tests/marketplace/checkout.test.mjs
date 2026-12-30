import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {paymentProvider,paymentMode,checkout,paymentState,validateIntent,signedEvent,reconcile,paymentStore,closeAbandonedCheckout} from '../../appwrite/functions/marketplace-api/payments.mjs';
import {scheduleReminder,drainReminders} from '../../appwrite/functions/marketplace-api/reminders.mjs';

const secret=()=>randomBytes(18).toString('hex');
const env={APPWRITE_FUNCTION_PROJECT_ID:'lab',TOWNTAP_STRIPE_PROJECT_ID:'lab',STRIPE_MODE:'test',
  STRIPE_SECRET_KEY:'sk_test_'+secret(),STRIPE_WEBHOOK_SECRET:'whsec_'+secret()};
test('payment capability requires an isolated project with test-only credentials',()=>{
  assert.equal(paymentMode(env),'test');
  for(const patch of [{STRIPE_MODE:'live'},{STRIPE_WEBHOOK_SECRET:''},{STRIPE_SECRET_KEY:'sk_live_'+secret()},
    {APPWRITE_FUNCTION_PROJECT_ID:'second'},{APPWRITE_FUNCTION_PROJECT_ID:'6b1eabf7001cde0a175d',TOWNTAP_STRIPE_PROJECT_ID:'6b1eabf7001cde0a175d'}]){
    assert.equal(paymentMode({...env,...patch}),false);
  }
});
test('Stripe SDK validates exact bytes, timestamp, mode and account',()=>{
  const stripe=paymentProvider(env), secret=env.STRIPE_WEBHOOK_SECRET;
  const event={id:'evt_1',livemode:false,object:'event'};
  function request(obj,timestamp=Math.floor(Date.now()/1000)){
    const payload=JSON.stringify(obj);
    const signature=stripe.webhooks.generateTestHeaderString({payload,secret,timestamp});
    return {method:'POST',bodyBinary:Buffer.from(payload),headers:{'stripe-signature':signature}};
  }
  const good=request(event);
  assert.equal(signedEvent(good,stripe,secret).id,'evt_1');
  for(const bad of [{...good,bodyBinary:Buffer.from('{}')},request({...event,account:'other'}),
    request(event,1),request({...event,livemode:true}),{...good,method:'GET'}]){
    assert.throws(()=>signedEvent(bad,stripe,secret));
  }
});
const p={$id:'b',attempt:'a',amountMinor:8000,refundedMinor:0};
const settled={id:'pi_1',metadata:{booking:'b',attempt:'a',project:'lab'},currency:'inr',amount:8000,
  amount_received:8000,status:'succeeded',livemode:false};
test('reject amount, currency, mode, project, attempt and capture mismatches',()=>{
  validateIntent(p,settled,'lab');
  for(const patch of [{currency:'usd'},{amount:7},{amount_received:0},{livemode:true},
    {metadata:{...settled.metadata,attempt:'old'}},{metadata:{...settled.metadata,project:'other'}}]){
    assert.throws(()=>validateIntent(p,{...settled,...patch},'lab'));
  }
});
test('declines stay retryable and pending refunds never reduce the paid balance',()=>{
  assert.equal(paymentState(p,{status:'requires_payment_method',last_payment_error:{}}).status,'failed');
  const pending=paymentState(p,settled,[{status:'pending',amount:3000}]);
  assert.equal(pending.refundedMinor,0);
  assert.equal(pending.status,'refunding');
  assert.throws(()=>paymentState({...p,refundedMinor:1000},settled,[]));
});

function setup(){
  const startAt=new Date(Date.now()+7200000).toISOString();
  const rows=new Map([['bookings/b',{$id:'b',ownerId:'seller',businessId:'shop',customerId:'buyer',priceMinor:8000,
    status:'pending',paymentMethod:'cash_on_service',startAt}],['business_private/shop',{$id:'shop',ownerId:'seller',status:'approved'}]]);
  const get=(table,id='b')=>rows.get(table+'/'+id);
  const db={
    createTransaction:async()=>({$id:'tx'}),updateTransaction:async()=>{},
    getRow:async({tableId,rowId})=>{if(!get(tableId,rowId))throw Object.assign(Error('absent'),{code:404});return get(tableId,rowId)},
    createRow:async({tableId,rowId,data})=>{
      assert.ok(!get(tableId,rowId),'duplicate '+tableId);
      rows.set(tableId+'/'+rowId,{$id:rowId,...data});return get(tableId,rowId);
    },
    updateRow:async({tableId,rowId,data})=>{rows.set(tableId+'/'+rowId,{...get(tableId,rowId),...data});return get(tableId,rowId)},
    upsertRow:async({tableId,rowId,data})=>rows.set(tableId+'/'+rowId,{$id:rowId,...data}),
    listRows:async({tableId})=>({rows:[...rows.keys()].filter(k=>k.startsWith(tableId+'/')).map(k=>rows.get(k))}),
    deleteRow:async({tableId,rowId})=>rows.delete(tableId+'/'+rowId),
  };
  let intent,creates=0;
  const refunds=[];
  const stripe={paymentIntents:{
    create:async(data,options)=>{
      creates++;assert.ok(options.idempotencyKey);
      return intent={...settled,...data,status:'requires_payment_method',client_secret:'ephemeral'};
    },
    retrieve:async()=>intent,cancel:async()=>{intent.status='canceled'},
  },refunds:{
    list:()=>refunds,
    create:async(data,o)=>{assert.ok(o.idempotencyKey);refunds.push({...data,currency:'inr',status:'succeeded'})},
  }};
  const call=(action,uid='buyer',data={})=>checkout({db,databaseId:'db',input:{action,recordId:'b',...data},uid},stripe,'lab');
  const settle=async()=>{intent.status='succeeded';await reconcile(paymentStore(db,'db'),stripe,'lab','b',intent.id,'evt_1')};
  return {call,get,settle,db,stripe,creates:()=>creates};
}
test('scheduled checkout recovery respects recent attempts and verifies cancellation before releasing cash',async()=>{
  const {db,stripe,call,get}=setup();
  await call('startPayment');
  assert.equal(await closeAbandonedCheckout(db,'db',env,stripe),false);
  get('booking_payments').startedAt=new Date(Date.now()-3600000).toISOString();
  assert.equal(await closeAbandonedCheckout(db,'db',{},stripe),false);
  assert.equal(await closeAbandonedCheckout(db,'db',env,stripe),true);
  assert.equal(get('bookings').paymentMethod,'cash_on_service');
  assert.equal(get('booking_payments').status,'cancelled');
});
test('server chooses the price, enforces access, and confirms once on webhook replay',async()=>{
  const {get,call,settle,creates,db}=setup();
  await assert.rejects(call('startPayment','outsider'));
  await call('startPayment','buyer',{amountMinor:1});
  await call('startPayment');
  assert.equal(creates(),1);
  assert.equal(get('booking_payments').amountMinor,8000);
  assert.equal(get('bookings').status,'pending');
  assert.doesNotMatch(JSON.stringify(get('booking_payments')),/ephemeral/);
  await assert.rejects(call('paymentRefresh','outsider'));
  await settle();await settle();
  assert.equal(get('bookings').status,'confirmed');
  assert.equal((await db.listRows({tableId:'notifications'})).rows.length,2);
  await assert.rejects(call('startPayment'));
});
test('cancelled checkout releases the pending cash request',async()=>{
  const {call,get}=setup();
  await call('startPayment');
  await call('cancelPayment');
  assert.equal(get('bookings').paymentMethod,'cash_on_service');
  assert.equal(get('booking_payments').status,'cancelled');
});
test('only the booking owner can approve a requested refund and stale revisions cannot be reused',async()=>{
  const {call,get,settle}=setup();
  await call('startPayment');await settle();
  await assert.rejects(call('requestCardRefund','buyer',{reason:'Cancelled'}));
  get('bookings').status='cancelled';
  for(const amountMinor of [3000,5000]){
    await call('requestCardRefund','buyer',{reason:'Cancelled'});
    const revision=get('booking_payments').revision;
    await assert.rejects(call('issueCardRefund','buyer',{revision,amountMinor}));
    await assert.rejects(call('issueCardRefund','seller',{revision,amountMinor:9000}));
    await call('issueCardRefund','seller',{revision,amountMinor});
    await assert.rejects(call('issueCardRefund','seller',{revision,amountMinor}));
  }
  assert.equal(get('booking_payments').status,'refunded');
  assert.equal(get('booking_payments').refundedMinor,8000);
});
test('reminders are replaced on reschedule and never sent for cancelled or stale visits',async()=>{
  const {db,get}=setup();
  const booking=get('bookings');
  booking.status='confirmed';
  const now=Date.now();
  await scheduleReminder(db,'db',booking,'tx',now);
  booking.startAt=new Date(now+3*3600000).toISOString();
  await drainReminders(db,'db',now+70*60000);
  assert.equal((await db.listRows({tableId:'notifications'})).rows.length,0);
  await scheduleReminder(db,'db',booking,'tx',now);
  await drainReminders(db,'db',now+121*60000);
  await drainReminders(db,'db',now+122*60000);
  assert.equal((await db.listRows({tableId:'notifications'})).rows.length,2);
  await scheduleReminder(db,'db',{...booking,status:'cancelled'},'tx',now);
  assert.equal(get('booking_reminders'),undefined);
});
