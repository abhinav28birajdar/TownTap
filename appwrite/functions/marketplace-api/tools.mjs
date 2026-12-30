import { ID, Query } from 'node-appwrite';
import { id, text, integer, requireValue, stableId, conversationPeer } from './domain.mjs';
import { weeklyHours, occupied, timeZone } from './reservations.mjs';

export function validDate(value) {
  requireValue(typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().slice(0,10) === value, 'Use a valid calendar date.');
  return value;
}
export function dayCandidates(day, service, business, busy, now = Date.now()) {
  const start = Date.parse(validDate(day) + 'T00:00:00+05:30');
  const times = [];
  for (let i = 0; i < 96; i++) {
    const at = start + i * 900000;
    if (at <= now || at > now + 90 * 86400000) continue;
    const iso = new Date(at).toISOString();
    try {
      const slots = occupied(service, business, iso, now);
      if (!slots.some(slot => busy.has(Date.parse(slot)))) times.push(iso);
    } catch (cause) { if (cause.code !== 409) throw cause; }
  }
  return times;
}
export function discount(coupon, businessId, total, now = Date.now()) {
  requireValue(coupon.businessId === businessId && coupon.enabled && Date.parse(coupon.expiresAt) > now &&
    total >= coupon.minimumMinor && coupon.discountMinor < total && coupon.discountMinor > 0, 'Coupon is not applicable.', 409);
  return integer(coupon.discountMinor, 'Discount', 1, total - 1);
}
export function cleanAddress(input) {
  const pin = { latitude: null, longitude: null };
  if (input.latitude != null || input.longitude != null) {
    requireValue(Number.isFinite(input.latitude) && Number.isFinite(input.longitude) &&
      Math.abs(input.latitude) <= 90 && Math.abs(input.longitude) <= 180, 'Check both map coordinates.');
    Object.assign(pin, { latitude: input.latitude, longitude: input.longitude });
  }
  return { ...pin, label: text(input.label, 'label', 48), address: text(input.address, 'address', 390, 4),
    landmark: text(input.landmark ?? '', 'landmark', 90, 0) };
}
export function businessPreferences(input) {
  const visit = input.visit ?? 'store';
  requireValue(['store', 'home', 'both'].includes(visit), 'Select a service location.');
  requireValue(typeof input.accepting === 'boolean' && typeof input.pickupOnly === 'boolean', 'Choose order preferences.');
  const holidays = [...new Set(text(input.holidays ?? '', 'dates', 1800, 0).split(/[\s,]+/).filter(Boolean).map(validDate))];
  requireValue(holidays.length <= 90, 'Choose at most 90 dates.');
  const hasBreak = input.breakStart != null || input.breakEnd != null;
  const breakStart = hasBreak ? integer(input.breakStart, 'Break start', 0, 1425) : null;
  const breakEnd = hasBreak ? integer(input.breakEnd, 'Break end', 15, 1440) : null;
  if (hasBreak) requireValue(breakStart < breakEnd && !(breakStart % 15) && !(breakEnd % 15), 'Use a same-day break in 15-minute increments.');
  return { visit, area: text(input.area ?? '', 'service area', 120, 0), radius: integer(input.radius, 'Radius', 1, 500),
    experience: integer(input.experience, 'Years of experience', 0, 100), businessType: text(input.businessType ?? '', 'business type', 64, 0),
    accepting: input.accepting, pickupOnly: input.pickupOnly, holidays: JSON.stringify(holidays), breakStart, breakEnd,
    hours: JSON.stringify(weeklyHours(input.hours)), timeZone };
}
export function quoteDecision(row, uid, next) {
  const allowed = row.status === 'requested' && row.ownerId === uid ? ['offered', 'declined']
    : row.status === 'offered' && row.customerId === uid ? ['accepted', 'declined'] : [];
  requireValue(allowed.includes(next), 'This quote cannot be changed.', 403);
  return next;
}
export function safeAdminRecord(kind, row) {
  const fields = {
    bookings: ['name','status','startAt','priceMinor','businessId','cashReceivedAt'],
    orders: ['name','status','paymentMethod','totalMinor','businessId','cashReceivedAt'],
    business_private: ['name','status','categoryId'], business_members: ['businessId','role'],
    refund_requests: ['amountMinor','status','kind','businessId'], support_tickets: ['subject','status'],
    push_queue: ['state','attempts','failure','nextAt'], audit_logs: ['action','recordId','reason'],
    services: ['name','priceMinor','active','businessId'], products: ['name','priceMinor','stock','active','businessId'],
    coupons: ['businessId','code','enabled','expiresAt'], reviews: ['businessId','rating','body'],
    categories: ['name','parentId'], notifications: ['read'], inventory_movements: ['businessId','delta','reason'],
  };
  requireValue(Object.hasOwn(fields,kind), 'Unsupported report.');
  return Object.fromEntries(['$id','$createdAt', ...fields[kind]].filter(k => row[k] != null).map(k => [k,row[k]]));
}

export async function tools(ctx) {
  const { input, uid, db, databaseId, admin, idempotent, transaction, get, optional, create, update, remove,
    keyFor, read, permissions, businessAccess, manage, guardRecord, notification, notifyBusiness, touchAvailability } = ctx;
  const put = (table, key, data, grants, tx) => db.upsertRow({ ...keyFor(table,key,tx), data, permissions: grants });
  const owns = row => requireValue(row.userId === uid, 'Private record.', 403);
  const audit = (recordId, tx, reason) => create('audit_logs',ID.unique(),{recordId, actorId:uid, action:input.action, reason},permissions(),tx);
  const recordKind = () => { requireValue(['bookings','orders'].includes(input.kind),'Invalid purchase.'); return input.kind; };
  switch (input.action) {
    case 'saveAddress': {
      const data = { userId: uid, ...cleanAddress(input) };
      if (!input.addressId) return idempotent(input.action,'addresses',(key,tx)=>create('addresses', key, data, read(uid), tx));
      return transaction(async tx => {
        const row = await get('addresses',id(input.addressId),tx);
        owns(row);
        return update('addresses',row.$id,data,tx);
      });
    }
    case 'removePrivate': return transaction(async tx => {
      requireValue(['addresses','saved_items','account_blocks','conversation_settings'].includes(input.kind),'Invalid list.');
      const row = await get(input.kind,id(input.recordId),tx);
      owns(row);
      await remove(input.kind,row.$id,tx);
      return true;
    });
    case 'saveItem': {
      requireValue(['services','products'].includes(input.kind),'Select a listing.');
      const row = await get(input.kind,id(input.itemId));
      requireValue(row.active,'Listing unavailable.',409);
      return put('saved_items',stableId(uid,input.kind,row.$id),{userId:uid,businessId:row.businessId,kind:input.kind,itemId:row.$id,name:row.name},read(uid));
    }
    case 'archiveThread':
    case 'blockPeer': {
      const row = await get(recordKind(),id(input.recordId));
      const peer = conversationPeer(row,uid);
      const data = { userId:uid,threadId:row.$id };
      if (input.action === 'blockPeer') return put('account_blocks',stableId(uid,peer),{...data,peerId:peer},read(uid));
      requireValue(typeof input.archived === 'boolean','Choose an archive setting.');
      return put('conversation_settings',stableId(uid,row.$id),{...data,archived:input.archived},read(uid));
    }
    case 'ticketReply': return idempotent(input.action,'ticket_replies',async (key,tx) => {
      const row = await get('support_tickets',id(input.ticketId),tx);
      requireValue((admin || row.userId === uid) && row.status === 'open','This ticket is unavailable.',403);
      const operator = admin && uid !== row.userId;
      if (operator) await notification(row.userId,row.$id,'Support replied to your ticket.',tx,'support_tickets','support_tickets');
      return create('ticket_replies',key,{ticketId:row.$id,authorId:uid,operator,body:text(input.body,'reply',1500)},permissions(row.userId),tx);
    });
    case 'requestQuote': return idempotent(input.action,'quotes',async (key,tx) => {
      const service = await get('services',id(input.serviceId),tx);
      const business = await get('business_private',service.businessId,tx);
      requireValue(service.active && business.status === 'approved' && business.accepting !== false && business.ownerId !== uid,'Service unavailable.',409);
      await notification(business.ownerId,key,'New quote request.',tx);
      return create('quotes',key,{businessId:business.$id,name:service.name,serviceId:service.$id,customerId:uid,ownerId:business.ownerId,
        description:text(input.description,'requirements',600),status:'requested'},read(uid,business.ownerId),tx);
    });
    case 'answerQuote': return transaction(async tx => {
      const row = await get('quotes',id(input.recordId),tx);
      const status = quoteDecision(row,uid,input.status);
      const offer = status === 'offered' ? {amountMinor:integer(input.amountMinor,'Price',1,10000000),note:text(input.note,'terms',600)} : {};
      await guardRecord(row,tx);
      await notification(row.ownerId === uid ? row.customerId : row.ownerId,row.$id,'Quote ' + status + '.',tx);
      return update('quotes',row.$id,{status,...offer,version:ID.unique()},tx);
    });
    case 'deleteReview':
    case 'editReview':
    case 'replyReview': return transaction(async tx => {
      const row = await get('reviews',id(input.recordId),tx);
      if (input.action === 'replyReview') {
        manage(await businessAccess(row.businessId,tx));
        return update('reviews',row.$id,{reply:text(input.body,'reply',1000)},tx);
      }
      const source = await get(recordKind(),row.$id,tx);
      requireValue(source.customerId === uid && source.status === 'completed' && source.businessId === row.businessId,'Review access denied.',403);
      if(input.action==='deleteReview'){
        requireValue(row.$updatedAt===input.revision,'Review has changed. Refresh and try again.',409);
        await remove('reviews',row.$id,tx);
        return true;
      }
      return update('reviews',row.$id,{body:text(input.body,'review',1000),rating:integer(input.rating,'Stars',1,5)},tx);
    });
    case 'editOffering': return transaction(async tx => {
      requireValue(['services','products'].includes(input.kind),'Invalid listing type.');
      const row = await get(input.kind,id(input.itemId),tx);
      manage(await businessAccess(row.businessId,tx));
      requireValue(input.revision === row.$updatedAt,'Listing changed. Reload before editing.',409);
      const data = {name:text(input.name,'name',120), priceMinor:integer(input.priceMinor,'Price',0,10000000),
        variant:text(input.variant ?? '', 'option',100,0),description:text(input.description ?? '', 'description',1200,0)};
      if (input.kind === 'services') {
        data.durationMinutes=integer(input.durationMinutes,'Duration',15,720);
        requireValue(data.durationMinutes%15===0,'Use 15-minute increments.');
        data.beforeMinutes=integer(input.beforeMinutes,'Preparation',0,90);
        data.afterMinutes=integer(input.afterMinutes,'Cleanup',0,90);
        await touchAvailability(row.businessId,tx);
      }
      if(input.groupLabel!==undefined)Object.assign(data,ctx.listingExtras(input));
      requireValue(!row.removed,'Listing removed.',409);
      return update(input.kind,row.$id,data,tx);
    });
    case 'storePreferences': return transaction(async tx => {
      const access = await businessAccess(input.businessId,tx);
      manage(access);
      const data=businessPreferences(input);
      if(input.deliveryFeeMinor!==undefined)data.deliveryFeeMinor=integer(input.deliveryFeeMinor,'Delivery fee',0,1000000);
      const key=access.business.$id;
      await update('business_private',key,{...data,...(input.contact!==undefined?{contact:text(input.contact,'contact',120,0)}:{})},tx);
      await touchAvailability(key,tx);
      return update('businesses',key,data,tx);
    });
    case 'memberProfile':
    case 'memberSchedule':return transaction(async tx=>{
      const row=await get('business_members',id(input.recordId),tx);
      const access=await businessAccess(row.businessId,tx);
      requireValue(access.business.status==='approved'&&input.revision===row.$updatedAt,'Membership changed. Refresh first.',409);
      if(input.action==='memberSchedule'){
        requireValue(access.role==='owner','Only the owner can schedule shifts.',403);
        const workSchedule=text(input.workSchedule,'Schedule',320,0);
        await notification(row.userId,row.businessId,'Your work schedule has changed.',tx);
        return update('business_members',row.$id,{workSchedule},tx);
      }
      owns(row);
      const data={displayName:text(input.displayName,'Team name',80),availability:text(input.availability,'Availability',320,0),
        online:input.online===true,bio:text(input.bio??'','Profile',320,0),
        vehicleNumber:row.role==='delivery'?text(input.vehicleNumber??'','Vehicle registration',30,0):null,vehicle:row.role==='delivery'?text(input.vehicle,'Vehicle',80,0):null};
      if(row.role==='delivery'&&['approved','pending'].includes(row.verification)){
        const changed=['vehicle','vehicleNumber','displayName'].some(field=>(data[field]??'')!==(row[field]??''));
        if(changed){
          requireValue(row.verification!=='pending','Wait for the document decision before changing your identity.',409);
          data.verification='pending';
          data.decision='';
          await notification(access.business.ownerId,row.businessId,'Courier identity changed. Review the new details.',tx);
        }
      }
      await ctx.teamEvent(row.businessId,access.business.ownerId,'profile_updated',row.$id,tx);
      return update('business_members',row.$id,data,tx);
    });
    case 'leaveBusiness':
    case 'changeMembership':
    case 'withdrawInvite':return transaction(async tx=>{
      const invite=input.action==='withdrawInvite';
      const table=invite?'business_invites':'business_members';
      const row=await get(table,id(input.recordId),tx);
      const access=await businessAccess(row.businessId,tx);
      const leaving=input.action==='leaveBusiness';
      if(leaving){
        requireValue(row.userId===uid&&input.role==='remove'&&access.role===row.role,'You may only leave your own membership.',403);
      }else{
        manage(access);
        requireValue(access.role==='owner'&&row.userId!==uid&&access.business.$id===row.businessId,'Owner access required.',403);
      }
      requireValue(input.revision===row.$updatedAt,'Membership changed. Refresh first.',409);
      if(invite){
        await remove(table,row.$id,tx);
        return true;
      }
      requireValue(['staff','delivery','manager','remove'].includes(input.role)&&input.role!==row.role,'Choose a new role.');
      const shift=await optional('active_shifts',stableId('shift',row.userId),tx);
      requireValue(shift?.businessId!==row.businessId,'End the active shift before changing roles.',409);
      for(const [kind,field,statuses] of [
        ['bookings','staffId',['pending','confirmed','in_progress']],
        ['orders','staffId',['confirmed','preparing','ready']],
        ['orders','deliveryId',['out_for_delivery']]
      ]){
        const active=await db.listRows({databaseId,tableId:kind,transactionId:tx,total:false,
          queries:[Query.equal('businessId',row.businessId),Query.equal(field,row.userId),Query.equal('status',statuses),Query.limit(1),Query.select(['$id'])]});
        requireValue(!active.rows.length,'Finish or reassign active work first.',409);
      }
      if(row.role==='staff'){
        const active=await db.listRows({databaseId,tableId:'staff_tasks',transactionId:tx,total:false,queries:[
          Query.equal('staffId',row.userId),Query.equal('businessId',row.businessId),
          Query.equal('status',['assigned','started']),Query.limit(1)]});
        requireValue(!active.rows.length,'Finish assigned tasks before changing roles.',409);
      }
      if(row.role==='delivery'){
        const pending=await db.listRows({databaseId,tableId:'dispatches',transactionId:tx,total:false,queries:[
          Query.equal('driverId',row.userId),Query.equal('businessId',row.businessId),
          Query.equal('stage',['offered','accepted','at_shop','picked_up','en_route','arrived','failed','returning']),Query.limit(1)]});
        requireValue(!pending.rows.length,'Finish active deliveries before changing roles.',409);
      }
      if(leaving)await ctx.teamEvent(row.businessId,access.business.ownerId,'left_team',row.$id,tx);
      await audit(row.$id,tx,row.role+' to '+input.role);
      await notification(leaving?access.business.ownerId:row.userId,row.businessId,leaving?'A team member left your business.':'Your access to '+access.business.name+' has changed.',tx);
      if(input.role==='remove')await remove(table,row.$id,tx);
      else await update(table,row.$id,{role:input.role,restrictions:null,verification:input.role==='delivery'?'required':null,decision:null},tx);
      return true;
    });
    case 'startShift':
    case 'endShift': return transaction(async tx => {
      const {business,role}=await businessAccess(input.businessId,tx);
      requireValue(['staff','manager','delivery'].includes(role) && business.status==='approved','Active membership required.',403);
      const key=stableId('shift',uid);
      const data={businessId:business.$id,userId:uid};
      if(input.action==='startShift'){
        const shiftId=ID.unique();
        await ctx.teamEvent(business.$id,business.ownerId,'shift_started',shiftId,tx);
        await create('active_shifts',key,{...data,shiftId},read(uid,business.ownerId),tx);
        return create('shift_records',shiftId,{...data,startAt:new Date().toISOString()},read(uid,business.ownerId),tx);
      }
      const active=await get('active_shifts',key,tx);
      requireValue(active.userId===uid && active.businessId===business.$id,'End the current shift first.',409);
      await ctx.teamEvent(business.$id,business.ownerId,'shift_ended',active.shiftId,tx);
      await remove('active_shifts',key,tx);
      return update('shift_records',active.shiftId,{endAt:new Date().toISOString()},tx);
    });
    case 'saveCoupon': return transaction(async tx => {
      const access=await businessAccess(input.businessId,tx);
      manage(access);
      const code=text(input.code,'code',24,3).toUpperCase();
      requireValue(/^[A-Z0-9-]+$/.test(code),'Use letters, numbers and hyphens.');
      const expiresAt=validDate(input.expires)+'T23:59:59+05:30';
      requireValue(Date.parse(expiresAt)>Date.now(),'Choose a future expiry.');
      const minimumMinor=integer(input.minimumMinor,'Minimum spend',2,10000000);
      const discountMinor=integer(input.discountMinor,'Discount',1,minimumMinor-1);
      const businessId=access.business.$id;
      const key=stableId(businessId,code);
      const coupon=await create('coupons',key,{businessId,code,expiresAt,discountMinor,minimumMinor,enabled:true},[],tx);
      await create('offer_batches',key,{businessId},[],tx);
      return coupon;
    });
    case 'pauseCoupon': return transaction(async tx => {
      const row=await get('coupons',id(input.recordId),tx);
      manage(await businessAccess(row.businessId,tx));
      return update('coupons',row.$id,{enabled:false},tx);
    });
    case 'myPurchases': {
      const kind=recordKind();
      const row=await get(kind,id(input.recordId));
      requireValue([row.ownerId,row.customerId].includes(uid),'Purchase unavailable.',403);
      return row;
    }
    case 'adminReport': {
      requireValue(admin,'Administrator access required.',403);
      const tableId=input.kind;
      safeAdminRecord(tableId,{});
      const queries=[Query.limit(25),Query.orderDesc('$createdAt')];
      if(input.cursor)queries.push(Query.cursorAfter(id(input.cursor)));
      const result=await db.listRows({databaseId,tableId,queries,total:true});
      return {total:result.total,rows:result.rows.map(row=>safeAdminRecord(tableId,row))};
    }
    case 'editCategory': return transaction(async tx => {
      requireValue(admin,'Administrator access required.',403);
      const name=text(input.name,'category',100);
      const key=input.recordId ? id(input.recordId) : stableId('category',name.toLowerCase());
      const parentId=input.parentId ? id(input.parentId) : null;
      if(parentId){
        const parent=await get('categories',parentId,tx);
        requireValue(parentId!==key && !parent.parentId,'Choose a root category.');
        const children=await db.listRows({databaseId,tableId:'categories',queries:[Query.equal('parentId',key),Query.limit(1)],total:false,transactionId:tx});
        requireValue(!children.rows.length,'Move the child categories first.');
      }
      await audit(key,tx,text(input.reason,'reason',500,5));
      return input.recordId ? update('categories',key,{name,parentId},tx) : create('categories',key,{name,parentId},[],tx);
    });
    case 'platformSettings': return transaction(async tx => {
      requireValue(admin,'Administrator access required.',403);
      const minimumBuild=integer(input.minimumBuild,'Minimum version',1,10000000);
      const latestBuild=integer(input.latestBuild,'Latest version',minimumBuild,10000000);
      requireValue(typeof input.maintenance==='boolean','Choose a maintenance state.');
      await audit('mobile',tx,text(input.reason,'reason',500,5));
      return put('marketplace_settings','mobile',{maintenance:input.maintenance,minimumBuild,latestBuild,
        notice:text(input.notice,'notice',360),banner:text(input.banner ?? '','banner',180,0)},[],tx);
    });
    default: requireValue(false,'Unknown marketplace action.');
  }
}
