import {ID, Permission, Role, Query} from 'node-appwrite';
import {requireValue as check, id, stableId, integer, text, orderLines, deliveryFields} from './domain.mjs';
import {occupied} from './reservations.mjs';
import {tools} from './tools.mjs';

const stages = {
  offered: ['accepted','declined'], accepted: ['at_shop','declined'], at_shop: ['picked_up','declined'],
  picked_up: ['en_route'], en_route: ['arrived'], failed: ['returning'], returning: ['back_at_shop']
};

export function nextStage(current, next) {
  check(stages[current]?.includes(next),'That delivery step has changed. Refresh the assignment.',409);
  return next;
}
export function listingExtras(input) {
  const retailMinor = input.retailMinor == null || input.retailMinor === 0 ? null :
    integer(input.retailMinor,'Regular price',input.priceMinor,10000000);
  const general={retailMinor,groupLabel:text(input.groupLabel??'','Option group',80,0),
    categoryLabel:text(input.categoryLabel??'','Category',80,0)};
  if(input.kind==='products')return {...general,lowAt:integer(input.lowAt??5,'Low stock threshold',0,10000)};
  const weekdays=text(input.weekdays??'0123456','Working days',7);
  check(/^[0-6]+$/.test(weekdays)&&new Set(weekdays).size===weekdays.length,'Select service days.');
  return {...general,weekdays};
}
export function deliveryTerms(input, business, now=Date.now()) {
  if(input.paymentMethod!=='cash_on_delivery')return {};
  const deliveryFeeMinor=integer(business.deliveryFeeMinor??0,'Delivery fee',0,1000000);
  if(!input.deliverAt)return {deliveryFeeMinor};
  const at=Date.parse(input.deliverAt);
  check(Number.isFinite(at) && at>=now+3600000 && at<=now+14*86400000 && at%1800000===0,
    'Pick a half-hour time at least an hour ahead within 14 days.');
  const deliverAt=new Date(at).toISOString();
  occupied({durationMinutes:30},business,deliverAt,now);
  return {deliveryFeeMinor,deliverAt};
}
export function staffAvailable(member,startAt,minutes) {
  if(!member || member.role!=='staff' || member.online===false)return false;
  const local=new Date(Date.parse(startAt)+330*60000);
  const m=local.getUTCHours()*60+local.getUTCMinutes();
  return !isNaN(local.getTime())&&(!member.workDays||member.workDays.includes(String(local.getUTCDay()))) &&
    m >= (member.startMinute??0) && m+minutes <= (member.endMinute??1440);
}
export async function bookingDetails(input,business,service,get,tx) {
  const data={};
  if(input.visit==='home') {
    const pin=deliveryFields({...input,paymentMethod:'cash_on_delivery'},business,business);
    data.visitLatitude=pin.deliveryLatitude;
    data.visitLongitude=pin.deliveryLongitude;
  }
  if(input.staffKey) {
    const member=await get('business_members',id(input.staffKey),tx);
    check(member.businessId===business.$id && staffAvailable(member,input.startAt,service.durationMinutes),
      'Choose another professional or another time.',409);
    data.staffId=member.userId;
    data.staffName=member.displayName||'Team member';
  }
  return data;
}
export async function workflow(ctx) {
  const {db,databaseId,uid,input,transaction,get,optional,create,update,remove,read,permissions,manage,businessAccess,
    notification,notifyBusiness,guardRecord,idempotent,allowMessage,history}=ctx;
  const list=async(tableId,filters,tx,limit=50)=>(await db.listRows({databaseId,tableId,transactionId:tx,total:false,
    queries:[...filters, Query.limit(limit)]})).rows;
  const approved=async (shop,tx)=>{
    const a=await businessAccess(shop,tx);
    check(a.business.status==='approved','Shop unavailable.',409);
    return a;
  };
  const record=async tx=>{
    check(['bookings','orders'].includes(input.kind),'Invalid purchase.');
    return get(input.kind,id(input.recordId),tx);
  };
  const revision=row=>check(input.revision===row.$updatedAt,'Refresh to see the latest change.',409);
  switch(input.action) {
    case 'deliveryWindows': {
      const {business}=await approved(id(input.businessId));
      check(!business.pickupOnly && business.accepting!==false,'Pickup only.',409);
      const day=Date.parse(input.day+'T00:00:00+05:30');
      check(Number.isFinite(day),'Choose a delivery date.');
      const slots=await list('delivery_slots',[Query.equal('businessId',business.$id),Query.between('deliverAt',
        new Date(day).toISOString(),new Date(day+86400000-1).toISOString())]);
      const result=[];
      for(let n=0;n<48;n++){
        const at=day+n*1800000;
        if(slots.some(x=>Date.parse(x.deliverAt)===at))continue;
        try{result.push(deliveryTerms({paymentMethod:'cash_on_delivery',deliverAt:new Date(at).toISOString()},business).deliverAt);}
        catch(err){if(![400,409].includes(err.code))throw err;}
      }
      return result;
    }
    case 'professionals': {
      const service=await get('services',id(input.serviceId));
      const {business}=await approved(service.businessId);
      check(service.active,'This service is unavailable.',409);
      occupied(service,business,input.startAt);
      const team=await list('business_members',[Query.equal('businessId',service.businessId),Query.equal('role','staff')],undefined,100);
      return team.filter(m=>m.displayName&&staffAvailable(m,input.startAt,service.durationMinutes))
        .map(m=>({key:m.$id,name:m.displayName,bio:m.bio}));
    }
    case 'offerDelivery':return transaction(async tx=>{
      const order=await get('orders',id(input.recordId),tx);
      const access=await approved(order.businessId,tx);
      manage(access);
      check(order.status==='ready' && order.paymentMethod==='cash_on_delivery','Only ready delivery orders can be assigned.',409);
      const driverId=id(input.driverId);
      const driver=await get('business_members',stableId(order.businessId,driverId),tx);
      check(driver.role==='delivery'&&driver.online!==false&&driverId!==order.customerId&&
        driver.verification==='approved','Choose an available delivery partner.',409);
      const key=order.$id;
      const past=await optional('dispatches',key,tx);
      check(!past||['declined','withdrawn'].includes(past.stage),'A delivery is already offered.',409);
      const data={businessId:order.businessId,ownerId:order.ownerId,orderId:key,driverId,stage:'offered',
        feeMinor:integer(input.feeMinor,'Courier earnings',0,1000000),name:access.business.name,version:ID.unique(),reason:''};
      if(past)await guardRecord(past,tx);
      await guardRecord(order,tx);
      await update('orders',key,{version:ID.unique(),deliveryStage:'offered',requiresOffer:true},tx);
      await notification(driverId,key,'Delivery offer available. Open Deliveries.',tx);
      const grants=read(order.ownerId,driverId);
      return past?update('dispatches',key,data,tx,grants):create('dispatches',key,data,grants,tx);
    });
    case 'dispatchStep':return transaction(async tx=>{
      const key=id(input.recordId);
      const task=await get('dispatches',key,tx);
      const order=await get('orders',key,tx);
      const access=await approved(task.businessId,tx);
      const driver=uid===task.driverId&&access.role==='delivery';
      check(driver || (input.stage==='withdrawn' && ['owner','manager'].includes(access.role)),'Delivery access required.',403);
      revision(task);
      if(input.stage==='accepted'){
        const member=await get('business_members',stableId(task.businessId,uid),tx);
        check(member.online!==false&&member.verification==='approved','Courier unavailable.',409);
      }
      if(input.stage==='withdrawn'){
        manage(access);
        check(['offered','accepted','at_shop'].includes(task.stage),'Already collected.',409);
      }else{
        check(driver,'Active courier access required.',403);
        nextStage(task.stage,input.stage);
      }
      const stage=input.stage;
      const reason=stage==='declined'?text(input.reason,'Reason',320):'';
      const expected=stage==='arrived'?'out_for_delivery':['returning','back_at_shop'].includes(stage)?'delivery_failed':'ready';
      check(order.status===expected&&order.businessId===task.businessId,'Order changed.',409);
      await guardRecord(task,tx);
      await guardRecord(order,tx);
      const change={version:ID.unique(),deliveryStage:stage};
      if(stage==='en_route'){
        change.deliveryId=uid;
        change.status='out_for_delivery';
      }
      await update('orders',key,change,tx,stage==='en_route'?permissions(order.ownerId,order.customerId,uid):undefined);
      await history('orders',order,stage,tx);
      await notification(driver?order.ownerId:task.driverId,key,'Delivery · '+stage.replaceAll('_',' '),tx,driver?'orders':undefined);
      if(['en_route','arrived'].includes(stage))await notification(order.customerId,key,
        stage==='arrived'?'Your delivery has arrived.':'Your delivery is on its way.',tx,'orders');
      await notifyBusiness(order.businessId,tx);
      return update('dispatches',key,{stage,reason,version:ID.unique()},tx);
    });
    case 'settlement':return transaction(async tx=>{
      const task=await get('dispatches',id(input.recordId),tx);
      const order=await get('orders',task.orderId,tx);
      revision(task);
      check(task.stage==='completed'&&order.status==='completed'&&order.cashReceivedAt,'Record the cash receipt first.',409);
      const cashMinor=order.cashReceivedBy===task.driverId?order.totalMinor:0;
      const owner=uid===task.ownerId;
      check((!task.settlement&&uid===task.driverId)||(task.settlement==='submitted'&&owner),
        'Courier submission and owner confirmation required.',403);
      await guardRecord(task,tx);
      await notification(owner?task.driverId:task.ownerId,task.orderId,owner?'Settlement confirmed.':'Review courier settlement.',tx);
      return update('dispatches',task.$id,{settlement:owner?'settled':'submitted',cashMinor,
        ...(owner?{paidAt:new Date().toISOString()}:{}),version:ID.unique()},tx);
    });
    case 'rateItem':return transaction(async tx=>{
      const row=await record(tx);
      check(row.status==='completed'&&row.customerId===uid,'Complete the purchase before rating.',403);
      const kind=input.target;
      const key=kind==='delivery'?row.deliveryId:kind==='services'?row.serviceId:kind==='products'&&input.kind==='orders'?
        orderLines(row).find(line=>line.productId===input.targetId)?.productId:null;
      check(key && key!==uid,'Invalid review target.',403);
      const feedbackId=stableId('rating',row.$id,kind,key);
      const body=text(input.body,'Feedback',700);
      const rating=integer(input.rating,'Stars',1,5);
      const data={targetId:key,kind,rating,body};
      const acl=kind==='delivery'?read(uid,key, row.ownerId):[Permission.read(Role.any())];
      const existing=await optional('feedback_owners',feedbackId,tx);
      if(existing){
        check(existing.userId===uid,'This review belongs to another account.',403);
        return update('item_feedback',feedbackId,{body,rating},tx);
      }
      await create('feedback_owners',feedbackId,{purchaseId:row.$id,userId:uid,kind,targetId:key,businessId:row.businessId},read(uid),tx);
      await notification(row.ownerId,row.$id,'New customer rating.',tx,input.kind);
      return create('item_feedback',feedbackId,data,acl,tx);
    });
    case 'requestReturn':return transaction(async tx=>{
      const order=await get('orders',id(input.recordId),tx);
      check(order.status==='completed'&&order.customerId===uid,'Only completed purchases can be returned.',403);
      await notification(order.ownerId,order.$id,'A customer requested a return.',tx,'orders');
      return create('returns',order.$id,{businessId:order.businessId,orderId:order.$id,customerId:uid,
        ownerId:order.ownerId,reason:text(input.reason,'Reason',700),stage:'requested',version:ID.unique()},read(uid,order.ownerId),tx);
    });
    case 'decideReturn':return transaction(async tx=>{
      const item=await get('returns',id(input.recordId),tx);
      revision(item);
      check(item.ownerId===uid,'Owner access required.',403);
      check(item.stage==='requested'?['approved','declined'].includes(input.stage):item.stage==='approved'&&input.stage==='received',
        'Return already changed.',409);
      await guardRecord(item,tx);
      await notification(item.customerId,item.orderId,'Return '+input.stage,tx,'orders');
      return update('returns',item.$id,{stage:input.stage,decision:text(input.note,'Instructions',500),version:ID.unique()},tx);
    });
    case 'refundTransfer':return transaction(async tx=>{
      const item=await get('refund_requests',id(input.refundId),tx);
      const row=await get(item.kind,item.recordId,tx);
      check(item.status==='approved'&&!item.receivedAt,'No outstanding refund.',409);
      check(!item.repaidAt?uid===row.ownerId:uid===item.customerId,'The other party needs to confirm first.',403);
      await guardRecord({...item,version:item.$updatedAt},tx);
      const field=item.repaidAt?'receivedAt':'repaidAt';
      await notification(item.repaidAt?row.ownerId:item.customerId,item.recordId,'Cash refund updated.',tx,item.kind);
      return update('refund_requests',item.$id,{[field]:new Date().toISOString()},tx);
    });

    case 'staffSchedule':return transaction(async tx=>{
      const member=await get('business_members',id(input.recordId),tx);
      revision(member);
      const access=await approved(member.businessId,tx);
      check(access.role==='owner','Owner access required.',403);
      const workDays=text(input.workDays,'Work days',7);
      check(/^[0-6]+$/.test(workDays)&&new Set(workDays).size===workDays.length,'Choose working days.');
      const startMinute=integer(input.startMinute,'Shift start',0,1425);
      const endMinute=integer(input.endMinute,'Shift end',startMinute+15,1440);
      await notification(member.userId,member.businessId,'Your work schedule changed.',tx);
      return update('business_members',member.$id,{workDays,startMinute,endMinute,
        displayName:text(input.displayName,'Name',80),workSchedule:text(input.workSchedule??'','Shift note',320,0)},tx);
    });
    case 'assignWork':return idempotent(input.action,'staff_tasks',async(key,tx)=>{
      const member=await get('business_members',id(input.recordId),tx);
      const access=await approved(member.businessId,tx);
      check(access.role==='owner'&&member.role==='staff','Owner and staff membership required.',403);
      check(Date.parse(input.dueAt)>Date.now(),'Select a future deadline.');
      await notification(member.userId,key,'New task in Business workspace.',tx);
      return create('staff_tasks',key,{ownerId:uid,businessId:member.businessId,staffId:member.userId,
        description:text(input.description,'Task',500),dueAt:new Date(input.dueAt).toISOString(),status:'assigned',version:ID.unique()},read(uid,member.userId),tx);
    });
    case 'finishWork':return transaction(async tx=>{
      const task=await get('staff_tasks',id(input.recordId),tx);
      const access=await approved(task.businessId,tx);
      check(task.staffId===uid&&access.role==='staff'&&task.status!=='completed','Assigned staff required.',403);
      revision(task);
      await guardRecord(task,tx);
      const status=task.status==='assigned'?'started':'completed';
      await ctx.teamEvent(task.businessId,task.ownerId,'task_'+status,task.$id,tx);
      await notification(task.ownerId,task.$id,'Staff task '+status,tx);
      return update('staff_tasks',task.$id,{status,version:ID.unique()},tx);
    });
    case 'verifyCourier':return transaction(async tx=>{
      const member=await get('business_members',id(input.recordId),tx);
      const access=await approved(member.businessId,tx);
      revision(member);
      check(member.role==='delivery','Courier membership required.',403);
      if(input.status==='pending'){
        check(!['pending','approved'].includes(member.verification) && member.userId===uid && member.displayName && member.vehicle,'Complete your delivery profile first.',403);
        const photos=await list('record_photos',[Query.equal('recordId',member.$id),Query.equal('kind','courierDoc')],tx,1);
        check(photos.length,'Attach a verification document first.');
        await notification(access.business.ownerId,member.businessId,'A courier submitted verification documents.',tx);
      }else{
        check(access.role==='owner'&&member.verification==='pending'&&['approved','rejected'].includes(input.status),
          'Owner review required.',403);
        await notification(member.userId,member.businessId,'Courier verification '+input.status+'.',tx);
      }
      return update('business_members',member.$id,{verification:input.status,decision:input.status==='pending'?'':text(input.note,'Decision',200)},tx);
    });
    case 'teamNote':return idempotent(input.action,'team_notes',async(key,tx)=>{
      let businessId,topic,peer,recordId,threadId;
      if(input.replyId){
        const last=await get('team_notes',id(input.replyId),tx);
        check([last.senderId,last.recipientId].includes(uid),'Private conversation.',403);
        ({businessId,topic,threadId,recordId}=last);
        peer=last.senderId===uid?last.recipientId:last.senderId;
        if(recordId){
          const purchase=await optional('orders',recordId,tx)??await get('bookings',recordId,tx);
          check([uid,peer].includes(purchase.staffId)&&[uid,peer].includes(purchase.customerId)&&
            ['confirmed','preparing','ready','in_progress'].includes(purchase.status),'Assignment ended.',403);
          const member=await get('business_members',stableId(businessId,purchase.staffId),tx);
          check(member.role==='staff','Assignment ended.',403);
        }
      }else if(input.recordId){
        const purchase=await record(tx);
        const member=await get('business_members',stableId(purchase.businessId,purchase.staffId),tx);
        check(member.role==='staff'&&[purchase.staffId,purchase.customerId].includes(uid)&&
          ['confirmed','preparing','ready','in_progress'].includes(purchase.status),'Active assignment required.',403);
        peer=uid===purchase.customerId?purchase.staffId:purchase.customerId;
        businessId=purchase.businessId;recordId=purchase.$id;topic=purchase.name;
      }else{
        businessId=id(input.businessId);
        const {business}=await approved(businessId,tx);
        peer=business.ownerId;topic=business.name;
      }
      check(peer!==uid,'Choose another business.');
      await allowMessage(peer,tx);
      threadId??=stableId('conversation',businessId,recordId??'',...[uid,peer].sort());
      await notification(peer,key,'New message in Inbox.',tx);
      return create('team_notes',key,{businessId,topic,threadId,recordId,senderId:uid,recipientId:peer,
        body:text(input.body,'Message',1000)},read(uid,peer),tx);
    });
    case 'stockWatch':return transaction(async tx=>{
      const product=await get('products',id(input.productId),tx);
      const key=stableId('stock',uid,product.$id);
      if(await optional('stock_watches',key,tx)){
        await remove('stock_watches',key,tx);return {enabled:false};
      }
      check(product.active&&product.stock===0,'Product is available.',409);
      await create('stock_watches',key,{userId:uid,productId:product.$id,name:product.name},read(uid),tx);
      return {enabled:true};
    });
    case 'removeListing':return transaction(async tx=>{
      const item=await get('products',id(input.recordId),tx);
      const a=await approved(item.businessId,tx);
      check(a.role==='owner','Owner access required.',403);
      revision(item);
      // Retain the inventory reference for outstanding orders and historical receipts.
      await create('audit_logs',ID.unique(),{action:'removeListing',actorId:uid,recordId:item.$id},permissions(),tx);
      return update('products',item.$id,{removed:true,active:false},tx);
    });
    case 'accountRequest':return transaction(async tx=>{
      const action=input.kind;
      check(['delete','deactivate','restore','close_shop'].includes(action),'Invalid request.');
      if(action==='close_shop'){
        const {role,business}=await approved(input.businessId,tx);
        check(role==='owner','Owner access required.',403);
        await update('business_private',business.$id,{accepting:false},tx);
        await update('businesses',business.$id,{accepting:false},tx);
      }
      const key=stableId('privacy',uid,action==='close_shop'?input.businessId:'account');
      const prev=await optional('privacy_requests',key,tx);
      if(action==='restore')check(prev?.kind==='deactivate','No deactivated profile.',409);
      if(prev?.kind==='delete'&&!['withdrawn','denied'].includes(prev.status))check(false,'Deletion review in progress.',409);
      if(prev?.kind===action && !['withdrawn','denied'].includes(prev.status) && action==='close_shop')return prev;
      if(action==='deactivate'){
        const pending=await list('dispatches',[Query.equal('driverId',uid),
          Query.equal('stage',['accepted','at_shop','picked_up','en_route','arrived','failed','returning'])],tx,1);
        check(!pending.length,'Finish active deliveries before pausing your profile.',409);
        const shift=await optional('active_shifts',stableId('shift',uid),tx);
        check(!shift,'End the current shift before pausing your profile.',409);
      }
      const data={userId:uid,kind:action,requestedAt:new Date().toISOString(),status:action==='restore'?'restored':action==='deactivate'?'paused':'requested'};
      if(['delete','close_shop'].includes(action)){
        data.ticketId=ID.unique();
        const scope=action==='delete'?Query.equal('customerId',uid):Query.equal('businessId',input.businessId);
        const open=[];
        for(const [table,states] of [
          ['bookings',['pending','confirmed','in_progress']],
          ['orders',['pending','confirmed','preparing','ready','out_for_delivery','delivery_failed']],
          ['booking_payments',['creating','pending','processing','refunding']],
          ['refund_requests',['requested','approved']],
        ]){
          const found=await list(table,[scope,Query.equal('status',states)],tx,1);
          if(found.length)open.push(table);
        }
        const detail=action==='delete'?'Review my account for permanent deletion.':'Close my shop '+input.businessId;
        const checklist=open.length?'Review outstanding records in '+open.join(', ')+'.':'Check for new transactions before final approval.';
        await create('support_tickets',data.ticketId,{userId:uid,subject:action==='delete'?'Account deletion':'Shop closure',
          detail:detail+' '+checklist+' Verify ownership, assignments, settlement and retention before closing.',status:'open'},permissions(uid),tx);
        await notification(uid,data.ticketId,'Closure review requested. '+checklist,tx,'support_tickets');
      }
      return prev?update('privacy_requests',key,data,tx):create('privacy_requests',key,data,permissions(uid),tx);
    });
    default:return tools({...ctx,listingExtras});
  }
}
