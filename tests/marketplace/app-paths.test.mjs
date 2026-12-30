import test from 'node:test';
import assert from 'node:assert/strict';
import { workspaceFor, passwordScore } from '../../marketplace/account-path.ts';
import { coordinate, locationURL, viewport, routeData } from '../../marketplace/map-model.ts';
import { tools } from '../../appwrite/functions/marketplace-api/tools.mjs';
import { checkTransfer } from '../../appwrite/functions/marketplace-api/media.mjs';
import { deliveryFields, storefrontFields, photoAudience } from '../../appwrite/functions/marketplace-api/domain.mjs';

test('a workspace preference can only open the application list or customer home',()=>{
  assert.equal(workspaceFor({townTapStart:'Business'}),'Business');
  for(const pref of ['Customer','owner','admin','Dashboard','delivery',true,undefined]){
    assert.equal(workspaceFor({townTapStart:pref}),'Home');
  }
  assert.equal(workspaceFor(null),'Home');
  assert.equal(passwordScore(''),0);
  assert.equal(passwordScore('short'),1);
  assert.equal(passwordScore('long phrase!2345'),4);
});

test('pins reject partial and out-of-range coordinates, retaining zero and longitude first',()=>{
  assert.deepEqual(coordinate(0,0),[0,0]);
  for(const bad of [[null,null],[NaN,0],[181,0],[0,86],[0,Infinity],['15',12]])assert.equal(coordinate(...bad),undefined);
  assert.match(locationURL([73,18]),/mlat=18&mlon=73/);
  assert.deepEqual(routeData([[73,18],[73,19]]).geometry.coordinates,[[73,18],[73,19]]);
});

test('the camera fits all shops, follows selection and survives filtered or coincident pins',()=>{
  const pins=[{id:'shop',point:[73,18]},{id:'home',point:[74,17]}];
  assert.deepEqual(viewport(pins),{bounds:[73,17,74,18]});
  assert.deepEqual(viewport(pins,'home'),{center:[74,17]});
  assert.deepEqual(viewport(pins.slice(0,1),'home'),{center:[73,18]});
  assert.deepEqual(viewport([pins[0],pins[0]]),{center:[73,18]});
  assert.equal(viewport([]),undefined);
});

test('applications retain public location and coverage and never copy private contact or privileges',()=>{
  const data={area:' Pune ',radius:10,latitude:18,longitude:73,pickupOnly:true,contact:'private',role:'owner',status:'approved'};
  assert.deepEqual(storefrontFields(data),{area:'Pune',radius:10,latitude:18,longitude:73,pickupOnly:true});
  assert.throws(()=>storefrontFields({...data,longitude:undefined}));
  assert.throws(()=>storefrontFields({...data,radius:-1}));
  assert.equal(storefrontFields({}).latitude,null);
});

test('delivery radius enforced on the server and private pins omitted on pickup',()=>{
  const target={deliveryLatitude:18.501,deliveryLongitude:73.82};
  const shop={latitude:18.5,longitude:73.81};
  const request={...target,paymentMethod:'cash_on_delivery'};
  assert.deepEqual(deliveryFields(request,{radius:5},shop),target);
  assert.throws(()=>deliveryFields(request,{radius:1},shop),{code:409});
  assert.throws(()=>deliveryFields({...request,deliveryLongitude:undefined},{},shop));
  assert.throws(()=>deliveryFields({paymentMethod:'cash_on_delivery'},{radius:5},shop));
  assert.deepEqual(deliveryFields({...request,paymentMethod:'pay_at_store'},{radius:5},shop),{});
});

test('only an approved shop owner can publish gallery or listing photos',async()=>{
  const shop={ownerId:'owner',status:'pending'};
  const get=async(table,key)=>{
    if(table==='products'&&key==='rose')return {businessId:'flower'};
    assert.equal(table,'business_private');
    assert.equal(key,'flower');
    return shop;
  };
  assert.deepEqual(await photoAudience(get,'document','flower','owner'),{users:['owner'],operator:true});
  await assert.rejects(photoAudience(get,'gallery','flower','owner'),{code:403});
  shop.status='approved';
  await assert.rejects(photoAudience(get,'products','rose','other'),{code:403});
  assert.deepEqual(await photoAudience(get,'products','rose','owner'),{published:true});
  assert.deepEqual(await photoAudience(get,'document','flower','owner'),{users:['owner'],operator:true});
  await assert.rejects(photoAudience(get,'bogus','flower','owner'),{code:400});
});

test('support, booking and handoff images stay private and require an active record',async()=>{
  const order={customerId:'buyer',ownerId:'seller',deliveryId:'rider',status:'out_for_delivery'};
  const get=async table=>table==='support_tickets'?{userId:'buyer',status:'open'}:order;
  assert.deepEqual(await photoAudience(get,'ticket','ticket','buyer'),{users:['buyer'],operator:true});
  await assert.rejects(photoAudience(get,'ticket','ticket','seller'),{code:403});
  assert.deepEqual(await photoAudience(get,'proof','order','rider'),{users:['buyer','seller']});
  await assert.rejects(photoAudience(get,'proof','order','seller'),{code:403});
  order.status='delivered';
  await assert.rejects(photoAudience(get,'proof','order','rider'),{code:403});
  order.status='confirmed';
  assert.deepEqual(await photoAudience(get,'reference','booking','buyer'),{users:['buyer','seller']});
  await assert.rejects(photoAudience(get,'reference','booking','rider'),{code:403});
  const grant={purpose:'record-write',userId:'buyer',expiresAt:new Date(1000).toISOString()};
  assert.throws(()=>checkTransfer(grant,0),{code:403});
  const scoped={...grant,kind:'reference',recordId:'booking'};
  assert.doesNotThrow(()=>checkTransfer(scoped,0));
  assert.throws(()=>checkTransfer(scoped,1000),{code:403});
});

function teamContext(action,uid='member',role='staff'){
  const activity=[];
  return {
    activity,teamEvent:async(...args)=>activity.push(args),
    input:{action,recordId:'membership',revision:'current',role:'remove',availability:'weekdays',online:true,
      vehicle:'bike',displayName:'Aditi',workSchedule:'Tue 09:00'},
    uid, transaction:work=>work('tx'), get:async()=>({$id:'membership',$updatedAt:'current',businessId:'shop',userId:'member',role:'staff'}),
    businessAccess:async()=>({role,business:{$id:'shop',status:'approved',ownerId:'owner'}}),
    update:async(table,key,fields)=>fields,notification:async()=>{},optional:async()=>null
  };
}

test('member profile cannot set roles, schedule or delivery details and checks the revision',async()=>{
  const context=teamContext('memberProfile');
  assert.deepEqual(await tools(context),{displayName:'Aditi',availability:'weekdays',online:true,bio:'',vehicleNumber:null,vehicle:null});
  assert.deepEqual(context.activity,[['shop','owner','profile_updated','membership','tx']]);
  await assert.rejects(tools(teamContext('memberProfile','other')),{code:403});
  context.input.revision='outdated';
  await assert.rejects(tools(context),{code:409});
  await assert.rejects(tools(teamContext('memberSchedule')),{code:403});
  assert.deepEqual(await tools(teamContext('memberSchedule','owner','owner')),{workSchedule:'Tue 09:00'});
});

test('self departure cannot remove peers, change roles, or bypass active assignments',async()=>{
  await assert.rejects(tools(teamContext('leaveBusiness','other')),{code:403});
  const context=teamContext('leaveBusiness');
  context.input.role='manager';
  await assert.rejects(tools(context),{code:403});
  context.input.role='remove';
  context.db={listRows:async()=>({rows:[{$id:'active'}]})};
  await assert.rejects(tools(context),{code:409});
  context.db.listRows=async()=>({rows:[]});
  context.permissions=()=>[];
  context.create=async()=>{};
  const removed=[];
  context.remove=async(...args)=>removed.push(args);
  assert.equal(await tools(context),true);
  assert.deepEqual(removed,[['business_members','membership','tx']]);
  assert.deepEqual(context.activity,[['shop','owner','left_team','membership','tx']]);
});
