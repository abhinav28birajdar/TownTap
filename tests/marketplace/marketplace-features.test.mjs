import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {checkTransfer} from '../../appwrite/functions/marketplace-api/media.mjs';
import {decodeAvatarImage} from '../../appwrite/functions/marketplace-api/avatar.mjs';
import {notificationCategory} from '../../appwrite/functions/marketplace-api/push.mjs';
import {tools, cleanAddress, safeAdminRecord, discount, quoteDecision} from '../../appwrite/functions/marketplace-api/tools.mjs';
import {matches, report, csv, schedule} from '../../marketplace/activity.ts';

const api=new URL('../../appwrite/functions/marketplace-api/',import.meta.url);
test('the actual API uses the shared request limiter for media and caps all JSON requests',async()=>{
  const index=await readFile(new URL('index.mjs',api),'utf8');
  assert.ok(index.includes("limitRequests('media-rate',"));
  assert.doesNotMatch(index,/limitAvatarRequests|imageBase64/);
  assert.match(index,/Buffer.byteLength\(req.bodyText\) <= 16000/);
  const schema=JSON.parse(await readFile(new URL('../../appwrite/schema.json',import.meta.url)));
  for(const kind of ['media_grants','avatar_locks','avatar_profiles','chat_photos','push_preferences','addresses','quotes','shift_records']){
    assert.ok(schema[kind]&&!schema[kind].public);
  }
});
test('photos require live purpose-bound grants and conversation references',()=>{
  const now=Date.now();
  const grant={purpose:'avatar-write',userId:'a',expiresAt:new Date(now+1000).toISOString()};
  checkTransfer(grant,now);
  assert.throws(()=>checkTransfer(grant,now+1000));
  for(const change of [{purpose:'delete'},{userId:''},{purpose:'chat-read'},{purpose:'chat-write',kind:'addresses',recordId:'x'}]){
    assert.throws(()=>checkTransfer({...grant,...change},now));
  }
});
test('real decoder produces a bounded WebP without private metadata and rejects arbitrary bytes',async()=>{
  const sharp=createRequire(new URL('package.json',api))('sharp');
  const input=await sharp({create:{width:800,height:600,channels:3,background:'#213456'}})
    .withExif({IFD0:{Copyright:'private'}}).jpeg().toBuffer();
  const avatar=await decodeAvatarImage(input);
  const meta=await sharp(avatar).metadata();
  assert.deepEqual([meta.format,meta.width,meta.height,meta.exif],['webp',512,512,undefined]);
  const attachment=await sharp(await decodeAvatarImage(input,undefined,false)).metadata();
  assert.equal(attachment.width/attachment.height,4/3);
  await assert.rejects(decodeAvatarImage(Buffer.from('invalid')),e=>e.code===400);
  await assert.rejects(decodeAvatarImage(Buffer.alloc(4*1024*1024+1)),e=>e.code===400);
});
test('record access, report redaction and coordinate validation',async()=>{
  await assert.rejects(tools({input:{action:'adminReport',kind:'orders'},admin:false}),e=>e.code===403);
  assert.deepEqual(safeAdminRecord('orders',{$id:'1',deliveryAddress:'private',customerId:'a',status:'pending'}),{$id:'1',status:'pending'});
  assert.throws(()=>safeAdminRecord('messages',{}));
  const home={label:'Home',address:'Street 1'};
  assert.equal(cleanAddress(home).latitude,null);
  for(const loc of [{latitude:3},{latitude:-91,longitude:4},{latitude:3,longitude:181}])assert.throws(()=>cleanAddress({...home,...loc}));
});
test('coupon spend, shop, expiry and offer transitions are enforced by the function',()=>{
  const now=Date.now(), offer={businessId:'a',enabled:true,expiresAt:new Date(now+1000).toISOString(),minimumMinor:300,discountMinor:50};
  assert.equal(discount(offer,'a',300,now),50);
  for(const [shop,total,time] of [['a',299,now],['a',300,now+1000],['b',300,now]])assert.throws(()=>discount(offer,shop,total,time));
  const quote={ownerId:'s',customerId:'c',status:'requested'};
  assert.equal(quoteDecision(quote,'s','offered'),'offered');
  assert.throws(()=>quoteDecision(quote,'c','offered'));
  assert.throws(()=>quoteDecision({...quote,status:'offered'},'s','accepted'));
  assert.equal(quoteDecision({...quote,status:'offered'},'c','accepted'),'accepted');
});
test('IST reporting counts cash only once, respects day boundaries and escapes formula prefixes',()=>{
  const stamp='2027-01-04T18:30:00.000Z';
  const sale={$id:'x',name:'  =1+1',cashReceivedAt:stamp,startAt:stamp,$createdAt:stamp,totalMinor:450,status:'completed'};
  const unpaid={...sale,$id:'y',cashReceivedAt:null};
  assert.equal(report([sale,unpaid],'2027-01-05',1).amount,450);
  assert.equal(schedule([sale],'2027-01-04',1).length,0);
  assert.ok(matches(unpaid,'Outstanding')&&!matches(sale,'Outstanding'));
  assert.ok(csv([sale]).includes("'  =1+1"));
});
test('chat and ticket push preferences are independent from purchases',()=>{
  assert.equal(notificationCategory({kind:'orders',messageId:'m'}),'messages');
  assert.equal(notificationCategory({kind:'orders'}),'purchases');
  assert.equal(notificationCategory({kind:'support_tickets'}),'support');
  assert.equal(notificationCategory({}),'business');
});
