import test from 'node:test';
import assert from 'node:assert/strict';
import { bookingDetails, staffAvailable, listingExtras, deliveryTerms, nextStage } from '../../appwrite/functions/marketplace-api/workflows.mjs';

const startAt='2031-02-03T04:00:00.000Z';
const team={role:'staff',userId:'sam',businessId:'shop',displayName:'Sam',online:true,workDays:'1',startMinute:570,endMinute:660};

test('professional selection limits by date, local hours and the full visit length',async()=>{
  assert.equal(staffAvailable(team,startAt,90),true);
  assert.equal(staffAvailable(team,startAt,91),false);
  for (const change of [{startMinute:571},{role:'delivery'},{online:false},{workDays:'23'}]) {
    assert.equal(staffAvailable({...team,...change},startAt,30),false);
  }
  const args={startAt,staffKey:'member'};
  const shop={$id:'shop'},service={durationMinutes:60};
  assert.deepEqual(await bookingDetails(args,shop,service,async()=>team),{staffId:'sam',staffName:'Sam'});
  await assert.rejects(bookingDetails(args,shop,service,async()=>({...team,businessId:'other'})),/another professional/);
});

test('options reject false discounts, invalid stock thresholds and invalid weekly schedules',()=>{
  const item={kind:'products',priceMinor:300,retailMinor:500,lowAt:2,categoryLabel:'Bread',groupLabel:'Size'};
  assert.equal(listingExtras(item).lowAt,2);
  assert.throws(()=>listingExtras({...item,retailMinor:299}));
  assert.throws(()=>listingExtras({...item,lowAt:-1}));
  for(const weekdays of ['112','7','1 2',''])assert.throws(()=>listingExtras({kind:'services',weekdays}));
  assert.equal(listingExtras({kind:'services',weekdays:'135'}).weekdays,'135');
});

test('delivery price is server-owned and time windows honor hours, lead time and granularity',()=>{
  const shop={deliveryFeeMinor:900,hours:JSON.stringify(Array(7).fill([540,1080]))};
  const order={paymentMethod:'cash_on_delivery',deliveryFeeMinor:0,deliverAt:startAt};
  const at=Date.parse(startAt);
  assert.equal(deliveryTerms(order,shop,at-3600000).deliveryFeeMinor,900);
  assert.deepEqual(deliveryTerms({...order,paymentMethod:'cash_on_pickup'},shop),{});
  for (const now of [at,at-3599999,at-15*86400000])assert.throws(()=>deliveryTerms(order,shop,now));
  for (const delta of [1,-3600000,12*3600000])assert.throws(()=>deliveryTerms({...order,deliverAt:new Date(at+delta).toISOString()},shop,at-86400000));
});

test('dispatch transitions reject premature handoff and require a return to the shop after failure',()=>{
  assert.throws(()=>nextStage('accepted','en_route'));
  assert.throws(()=>nextStage('arrived','completed'));
  assert.equal(nextStage('failed','returning'),'returning');
  assert.equal(nextStage('returning','back_at_shop'),'back_at_shop');
  assert.throws(()=>nextStage('failed','back_at_shop'));
});
