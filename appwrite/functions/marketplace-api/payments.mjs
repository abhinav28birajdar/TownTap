import {scheduleReminder} from './reminders.mjs';
import Stripe from 'stripe';
import {ID, Permission, Query, Role} from 'node-appwrite';
import {id, integer, text, requireValue as check, stableId} from './domain.mjs';
import {notificationSender} from './notices.mjs';

const permanent='6b1eabf7001cde0a175d';
const table='booking_payments';
export function paymentMode(env=process.env){
  const project=env.APPWRITE_FUNCTION_PROJECT_ID;
  return project && project!==permanent && env.TOWNTAP_STRIPE_PROJECT_ID===project &&
    env.STRIPE_MODE==='test' && /^sk_test_\w+$/.test(env.STRIPE_SECRET_KEY??'') &&
    /^whsec_\w+$/.test(env.STRIPE_WEBHOOK_SECRET??'') ? 'test' : false;
}
export function paymentProvider(env=process.env){
  check(paymentMode(env),'Payments are unavailable for this project.',503);
  return new Stripe(env.STRIPE_SECRET_KEY,{timeout:5500,maxNetworkRetries:1});
}
const parties=row=>[row.customerId,row.ownerId].map(uid=>Permission.read(Role.user(uid)));
const publicResult=p=>({status:p.status,amountMinor:p.amountMinor,refundedMinor:p.refundedMinor});
const now=()=>new Date().toISOString();

export function paymentStore(db,databaseId){
  const ref=(tableId,rowId,transactionId)=>({databaseId,tableId,rowId,transactionId});
  const get=(...args)=>db.getRow(ref(...args));
  const optional=async(...args)=>{
    try{return await get(...args)}catch(error){if(error.code!==404)throw error;return null}
  };
  async function transaction(fn){
    const {$id:transactionId}=await db.createTransaction({ttl:45});
    try{
      const value=await fn(transactionId);
      await db.updateTransaction({transactionId,commit:true});
      return value;
    }catch(error){
      await db.updateTransaction({transactionId,rollback:true}).catch(()=>{});
      throw error;
    }
  }
  const create=(t,k,data,permissions,tx)=>db.createRow({...ref(t,k,tx),data,permissions});
  const update=(t,k,data,tx)=>db.updateRow({...ref(t,k,tx),data});
  const lock=(p,tx)=>create('state_transitions',stableId('card',p.$id,p.revision),{recordId:p.$id},[],tx);
  async function booking(b,data,tx){
    await create('state_transitions',stableId(b.$id,b.version??'initial'),{recordId:b.$id},[],tx);
    if(data.status)await scheduleReminder(db,databaseId,{...b,...data},tx);
    return update('bookings',b.$id,{...data,version:ID.unique()},tx);
  }
  async function write(p,data,tx){
    await lock(p,tx);
    return update(table,p.$id,{...data,revision:ID.unique()},tx);
  }
  const notify=notificationSender(db,databaseId);
  async function announce(b,event,body,tx){
    await create('record_events',ID.unique(),{kind:'bookings',recordId:b.$id,actorId:'system',event},parties(b),tx);
    for(const uid of [b.customerId,b.ownerId])await notify(uid,b.$id,body,tx,'bookings');
  }
  return {get,optional,transaction,create,write,booking,announce,notify};
}

export function validateIntent(p,intent,project){
  check(intent.livemode===false && intent.metadata?.project===project &&
    intent.metadata.booking===p.$id && intent.metadata.attempt===p.attempt &&
    (!p.intentId||p.intentId===intent.id) && intent.currency==='inr' &&
    p.amountMinor===intent.amount && Number.isSafeInteger(intent.amount) && intent.amount>0 &&
    (intent.status!=='succeeded'||intent.amount_received===p.amountMinor),
    'Payment details do not match this booking.',409);
}

async function reserve(store,uid,key){
  return store.transaction(async tx=>{
    const b=await store.get('bookings',key,tx);
    check(b.customerId===uid&&b.ownerId!==uid,'Booking customer required.',403);
    check(b.status==='pending'&&!b.proposedAt&&!b.cashReceivedAt&&Date.parse(b.startAt)>Date.now(),
      'This time is no longer available for checkout.',409);
    const existing=await store.optional(table,key,tx);
    if(existing&&existing.status!=='cancelled'){
      check(!existing.paidAt&&b.paymentMethod==='stripe','Check the payment status.',409);
      return existing;
    }
    const shop=await store.get('business_private',b.businessId,tx);
    check(shop.status==='approved'&&shop.ownerId===b.ownerId&&b.paymentMethod==='cash_on_service',
      'Business unavailable for payment.',409);
    const data={customerId:uid,ownerId:b.ownerId,businessId:b.businessId,attempt:ID.unique(),
      status:'creating',amountMinor:integer(b.priceMinor,'Price',1,99999999),refundedMinor:0,
      intentId:null,startedAt:now(),revision:ID.unique()};
    await store.booking(b,{paymentMethod:'stripe'},tx);
    return existing?store.write(existing,data,tx):store.create(table,key,data,parties(b),tx);
  });
}

async function resolveIntent(stripe,store,p,project){
  if(p.intentId)return stripe.paymentIntents.retrieve(p.intentId);
  // Never replay a create after the provider's idempotency retention window.
  check(Date.now()-Date.parse(p.startedAt)<20*3600000,'Contact Support to verify this checkout.',409);
  const intent=await stripe.paymentIntents.create({
    amount:p.amountMinor,currency:'inr',payment_method_types:['card'],
    metadata:{project,booking:p.$id,attempt:p.attempt},
  },{idempotencyKey:'booking-'+p.attempt});
  validateIntent(p,intent,project);
  await store.transaction(async tx=>{
    const current=await store.get(table,p.$id,tx);
    validateIntent(current,intent,project);
    if(!current.intentId)await store.write(current,{intentId:intent.id,status:'pending'},tx);
  });
  return intent;
}

export function paymentState(p,intent,refunds=[]){
  if(intent.status==='canceled')return {status:'cancelled'};
  if(intent.status!=='succeeded'){
    check(!p.paidAt,'Payment state changed. Refresh.',409);
    return {status:intent.status==='requires_payment_method'?(intent.last_payment_error?'failed':'pending'):'processing'};
  }
  const refundedMinor=refunds.filter(r=>r.status==='succeeded').reduce((s,r)=>s+r.amount,0);
  check(Number.isSafeInteger(refundedMinor)&&refundedMinor>=p.refundedMinor&&refundedMinor<=p.amountMinor,'Recheck the returned amount.',409);
  const own=p.refundKey&&refunds.find(r=>r.metadata?.request===p.refundKey);
  const outstanding=p.refundKey&&!own||refunds.some(r=>!['succeeded','failed','canceled'].includes(r.status));
  const status=outstanding?'refunding':refundedMinor===p.amountMinor?'refunded':refundedMinor?'partially_refunded':'paid';
  return {status,paidAt:p.paidAt??now(),refundedMinor,...(outstanding?{}:{
    refundKey:null,refundMinor:null,refundStarted:null,...(own?.status==='succeeded'?{reason:null}:{})
  })};
}

export async function reconcile(store,stripe,project,key,intentId,eventId){
  const eventKey=eventId&&stableId('stripe',eventId);
  if(eventKey&&await store.optional('stripe_events',eventKey))return {received:true};
  const before=await store.get(table,key);
  const intent=await stripe.paymentIntents.retrieve(intentId);
  if(before.attempt!==intent.metadata?.attempt&&eventKey)return {received:true};
  validateIntent(before,intent,project);
  const refunds=[];
  if(intent.status==='succeeded'){
    for await(const r of stripe.refunds.list({payment_intent:intentId,limit:100})){
      check(r.currency==='inr'&&r.payment_intent===intentId&&r.amount>0,'Invalid provider refund.',409);
      refunds.push(r);
    }
  }
  return store.transaction(async tx=>{
    if(eventKey&&await store.optional('stripe_events',eventKey,tx))return {received:true};
    const p=await store.get(table,key,tx);
    check(p.revision===before.revision,'Payment changed. Check again.',409);
    const b=await store.get('bookings',key,tx);
    check(b.priceMinor===p.amountMinor&&b.customerId===p.customerId&&b.ownerId===p.ownerId&&!b.cashReceivedAt,'Booking has changed.',409);
    const data=paymentState(p,intent,refunds);
    if(eventKey)await store.create('stripe_events',eventKey,{bookingId:key},[],tx);
    if(p.status===data.status&&p.refundedMinor===(data.refundedMinor??0)&&p.intentId&&(!p.refundKey||data.status==='refunding'))return publicResult(p);
    check(b.paymentMethod==='stripe','Checkout closed.',409);
    if(!p.paidAt&&data.paidAt){
      check(b.status==='pending','Reconcile booking before confirmation.',409);
      const late=Date.parse(b.startAt)<=Date.now();
      await store.booking(b,{status:late?'cancelled':'confirmed'},tx);
      await store.announce(b,late?'late_payment':'confirmed',late?
        'Payment arrived after the start time. Request a card refund.':'Card payment verified. Booking confirmed.',tx);
    }else if(data.status==='cancelled'){
      check(!p.paidAt&&b.status==='pending','Payment already recorded.',409);
      await store.booking(b,{paymentMethod:'cash_on_service'},tx);
      await store.announce(b,'checkout_cancelled','Card checkout closed. The cash request is still pending.',tx);
    }else if(p.status!==data.status||p.refundedMinor!==data.refundedMinor){
      const failed=p.status==='refunding'&&data.status!=='refunding'&&p.refundedMinor===data.refundedMinor;
      await store.announce(b,'payment_'+data.status,failed?'Card refund failed. Check the payment before retrying.':
        'Card payment · '+data.status.replaceAll('_',' '),tx);
    }
    return publicResult(await store.write(p,{...data,intentId},tx));
  });
}

export async function cardRefund(store,stripe,project,uid,input){
  const key=id(input.recordId);
  const p=await store.transaction(async tx=>{
    const b=await store.get('bookings',key,tx);
    const row=await store.get(table,key,tx);
    check(['completed','cancelled','rejected'].includes(b.status)&&b.paymentMethod==='stripe'&&row.paidAt&&
      row.amountMinor>row.refundedMinor&&row.ownerId===b.ownerId&&row.customerId===b.customerId,'No refundable balance.',409);
    if(input.action==='requestCardRefund'){
      check(uid===row.customerId,'Only the customer may request a refund.',403);
      check(!row.reason&&!row.refundKey&&row.status!=='refunding','A request is already open.',409);
      await store.notify(row.ownerId,key,'A customer requested a card refund.',tx,'bookings');
      return store.write(row,{reason:text(input.reason,'Reason',500)},tx);
    }
    check(uid===b.ownerId&&uid!==b.customerId&&row.reason,'Owner approval required.',403);
    const shop=await store.get('business_private',b.businessId,tx);
    check(shop.ownerId===uid&&shop.status==='approved','Approved shop owner required.',403);
    check(input.revision===row.revision,'Check the latest payment status.',409);
    if(row.refundKey){
      check(input.amountMinor===row.refundMinor&&Date.now()-Date.parse(row.refundStarted)<20*3600000,
        'Check the refund with Support before retrying.',409);
      return row;
    }
    check(row.status!=='refunding','A provider refund is pending.',409);
    const refundMinor=integer(input.amountMinor,'Refund',1,row.amountMinor-row.refundedMinor);
    return store.write(row,{refundKey:ID.unique(),refundStarted:now(),refundMinor,status:'refunding'},tx);
  });
  if(input.action==='requestCardRefund')return publicResult(p);
  const intent=await stripe.paymentIntents.retrieve(p.intentId);
  validateIntent(p,intent,project);
  check(intent.status==='succeeded','The payment has not settled.',409);
  await stripe.refunds.create({payment_intent:p.intentId,amount:p.refundMinor,metadata:{request:p.refundKey}},
    {idempotencyKey:'refund-'+p.refundKey});
  return reconcile(store,stripe,project,key,p.intentId);
}

export async function checkout({db,databaseId,input,uid},stripe=paymentProvider(),project=process.env.APPWRITE_FUNCTION_PROJECT_ID){
  const store=paymentStore(db,databaseId);
  const key=id(input.recordId);
  if(['issueCardRefund','requestCardRefund'].includes(input.action))return cardRefund(store,stripe,project,uid,input);
  const start=input.action==='startPayment';
  const p=start?await reserve(store,uid,key):await store.get(table,key);
  check([p.ownerId,p.customerId].includes(uid),'Payment unavailable.',403);
  const intent=await resolveIntent(stripe,store,p,project);
  validateIntent(p,intent,project);
  if(start){
    check(['requires_payment_method','requires_action','requires_confirmation'].includes(intent.status)&&intent.client_secret,
      'Check payment status before continuing.',409);
    return {clientSecret:intent.client_secret};
  }
  if(input.action==='cancelPayment'&&!['succeeded','canceled'].includes(intent.status)){
    check(!p.paidAt,'Payment already received.',409);
    await stripe.paymentIntents.cancel(intent.id,{}, {idempotencyKey:'cancel-'+p.attempt});
  }
  return reconcile(store,stripe,project,key,intent.id);
}

// Bound scheduled provider traffic. A missed webhook is reconciled from Stripe
// before any abandoned checkout can return to cash.
export async function closeAbandonedCheckout(db,databaseId,env=process.env,provider){
  if(!paymentMode(env))return false;
  const cutoff=Date.now()-30*60000;
  const {rows}=await db.listRows({databaseId,tableId:table,total:false,queries:[
    Query.equal('status',['pending','failed']),Query.lessThan('startedAt',new Date(cutoff).toISOString()),
    Query.orderAsc('startedAt'),Query.limit(1),
  ]});
  if(!rows.length)return false;
  const candidate=rows[0];
  const store=paymentStore(db,databaseId);
  const current=await store.get(table,candidate.$id);
  if(!current.intentId||current.revision!==candidate.revision||current.paidAt||
    !['pending','failed'].includes(current.status)||!(Date.parse(current.startedAt)<cutoff))return false;
  const stripe=provider??paymentProvider(env);
  const intent=await stripe.paymentIntents.retrieve(current.intentId);
  validateIntent(current,intent,env.APPWRITE_FUNCTION_PROJECT_ID);
  if(['requires_payment_method','requires_confirmation','requires_action'].includes(intent.status)){
    await stripe.paymentIntents.cancel(intent.id,{}, {idempotencyKey:'cancel-'+current.attempt});
  }
  await reconcile(store,stripe,env.APPWRITE_FUNCTION_PROJECT_ID,current.$id,intent.id);
  return true;
}

export function signedEvent(req,stripe,secret){
  const raw=req.bodyBinary??req.bodyText;
  check(req.method==='POST'&&raw&&Buffer.byteLength(raw)<=256000,'Invalid webhook.',400);
  let event;
  try{event=stripe.webhooks.constructEvent(raw,req.headers['stripe-signature'],secret)}
  catch{check(false,'Invalid webhook signature.',400)}
  check(event.livemode===false&&!event.account&&!event.context,'Invalid Stripe mode or account.',400);
  return event;
}
export async function stripeWebhook(req,db,databaseId){
  const stripe=paymentProvider();
  const project=process.env.APPWRITE_FUNCTION_PROJECT_ID;
  const event=signedEvent(req,stripe,process.env.STRIPE_WEBHOOK_SECRET);
  const obj=event.data.object;
  const intentId=obj.object==='payment_intent'?obj.id:['refund','charge'].includes(obj.object)?obj.payment_intent:null;
  if(!intentId)return;
  const intent=await stripe.paymentIntents.retrieve(intentId);
  if(intent.metadata?.project!==project||!intent.metadata.booking)return;
  await reconcile(paymentStore(db,databaseId),stripe,project,id(intent.metadata.booking),intentId,event.id);
}
