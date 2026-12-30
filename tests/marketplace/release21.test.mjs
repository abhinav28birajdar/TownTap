import test from 'node:test';
import assert from 'node:assert/strict';
import {ledger, ledgerCSV, balanceMovements} from '../../marketplace/activity.ts';
import {billHtml} from '../../marketplace/invoice.ts';
import {photoAudience, stableId} from '../../appwrite/functions/marketplace-api/domain.mjs';
import {notificationCategory} from '../../appwrite/functions/marketplace-api/push.mjs';
import {drivingSteps, authorizeManager} from '../../appwrite/functions/marketplace-api/release.mjs';

test('ledger uses settled amounts, distinct IDs and inclusive India day boundaries',()=>{
  const sale={$id:'sale',cashReceivedAt:'2026-12-20T18:30:00Z',totalMinor:7200};
  const payout={$id:'job',orderId:sale.$id,paidAt:'2026-12-21T18:29:59Z',stage:'completed',feeMinor:400};
  const refund={$id:'refund',recordId:sale.$id,status:'approved',amountMinor:800,receivedAt:sale.cashReceivedAt};
  const data=ledger([sale,sale,{...sale,$id:'next',cashReceivedAt:'2026-12-21T18:30:00Z'}],
    [refund,refund,{...refund,$id:'pending',receivedAt:null}],[payout,payout,{...payout,$id:'later',paidAt:null}],'2026-12-21',1);
  assert.deepEqual([data.net,data.gross,data.refunded,data.pending,data.fees],[6000,7200,800,800,400]);
  assert.equal(data.events.length,3);
  assert.match(ledgerCSV(data.events),/,-800/);
  assert.match(ledgerCSV([{...data.events[0],id:'=1+1'}]),/"'=1\+1"/);
});
test('stock history reports the portion not reconciled and ignores repeated pages',()=>{
  assert.deepEqual(balanceMovements(13,[{$id:'in',delta:8},{$id:'in',delta:8},{$id:'out',delta:-3}]),{delta:5,unexplained:8});
});
test('printable statements escape seller and line names and require exact totals',()=>{
  const row={$id:'order',businessId:'shop',deliveryFeeMinor:300,discountMinor:100,totalMinor:1800,paymentMethod:'cash_on_delivery',$createdAt:'2026-12-23'};
  const lines=[{quantity:2,priceMinor:800,name:'<script>bad</script>'}];
  const html=billHtml(row,lines,'A & B');
  assert.doesNotMatch(html,/<script>|Paid invoice/);
  assert.match(html,/A &amp; B/);
  assert.match(html,/INR 18.00/);
  assert.match(html,/Payment pending/);
  assert.match(billHtml({...row,cashReceivedAt:'2026-12-24'},lines,'Shop'),/cash receipt/);
  const card={...row,paymentMethod:'stripe',cardPaidAt:'2026-12-24',refundedMinor:800};
  assert.match(billHtml(card,lines,'Shop'),/Card payment receipt[\s\S]*Net paid[\s\S]*INR 10\.00/);
  assert.throws(()=>billHtml({...card,refundedMinor:1801},lines,'Shop'),/Totals/);
  assert.throws(()=>billHtml(row,[{name:'Invalid',quantity:-1,priceMinor:-1600}],'Shop'),/Totals/);
  assert.throws(()=>billHtml({...row,totalMinor:1900},lines,'Shop'),/Totals/);
});
test('applicant owns draft images and only verification documents include reviewers',async()=>{
  const key=stableId('business','user');
  const get=async()=>assert.fail('No application needs to be submitted yet');
  for(const kind of ['draftLogo','draftGallery','draftCover']){
    assert.deepEqual(await photoAudience(get,kind,key,'user'),{users:['user']});
    await assert.rejects(photoAudience(get,kind,key,'other'));
  }
  assert.deepEqual(await photoAudience(get,'document',key,'user'),{users:['user'],operator:true});
});
test('all restricted manager actions enforce scopes, leaving read operations accessible',()=>{
  const manager={role:'manager',restrictions:'sales,catalogue,offers,shop,dispatch'};
  for(const action of ['acknowledgeCash','restock','pauseCoupon','editBusiness','offerDelivery','changeStatus','setOfferingActive']){
    assert.throws(()=>authorizeManager(manager,action),e=>e.code===403);
    assert.doesNotThrow(()=>authorizeManager({role:'manager'},action));
  }
  assert.doesNotThrow(()=>authorizeManager(manager,'listBusinessRecords'));
});
test('driving cues discard invalid distances and cap provider results',()=>{
  const step={distance:51.8,name:'Hill Road',maneuver:{type:'turn',modifier:'right'}};
  assert.deepEqual(drivingSteps({legs:[{steps:[step,{...step,distance:-2},null]}]}),[{action:'turn right',road:'Hill Road',meters:52}]);
  assert.equal(drivingSteps({legs:[{steps:Array(200).fill(step)}]}).length,100);
  assert.deepEqual(drivingSteps({}),[]);
});
test('sign-in alerts use an independent preference without changing chat or order routing',()=>{
  assert.equal(notificationCategory({category:'security'}),'security');
  assert.equal(notificationCategory({kind:'bookings'}),'purchases');
  assert.equal(notificationCategory({kind:'orders',messageId:'one'}),'messages');
});
