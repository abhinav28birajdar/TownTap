import { ID, Permission, Role, Storage } from 'node-appwrite';
import { InputFile } from 'node-appwrite/file';
import { requireValue as check, locationFields, stableId, id, text } from './domain.mjs';
import { workflow } from './workflows.mjs';

const scopes = {
  catalogue: ['createOffering', 'setOfferingActive', 'restock', 'editOffering', 'removeListing'],
  sales: ['assignStaff', 'acknowledgeCash', 'changeStatus', 'reschedule', 'declineReschedule', 'assignWork', 'answerQuote', 'decideReturn', 'decideRefund', 'refundTransfer'],
  offers: ['saveCoupon', 'pauseCoupon'],
  shop: ['storePreferences', 'editBusiness', 'replyReview', 'memberSchedule', 'staffSchedule'],
  dispatch: ['offerDelivery', 'dispatchStep', 'settlement'],
};

export function authorizeManager(member, action) {
  if (member?.role !== 'manager' || !member.restrictions) return;
  for (const scope of member.restrictions.split(',')) {
    check(!scopes[scope]?.includes(action), 'Your owner has restricted this action.', 403);
  }
}

export function drivingSteps(route) {
  if (!Array.isArray(route.legs)) return [];
  const steps = [];
  for (const leg of route.legs) {
    if (!Array.isArray(leg?.steps)) continue;
    for (const step of leg.steps) {
      if (!Number.isFinite(step?.distance) || step.distance < 0) continue;
      const action = [step.maneuver?.type, step.maneuver?.modifier].filter(s => typeof s === 'string').join(' ');
      if (!action) continue;
      steps.push({action: action.slice(0, 80), road: typeof step.name === 'string' ? step.name.slice(0, 120) : '', meters: Math.round(step.distance)});
      if (steps.length >= 100) return steps;
    }
  }
  return steps;
}

// Keep original uploads private. Publishing copies only a verified draft image to a
// regular album slot, using the same capacity and collision rules as direct uploads.
async function publish(ctx) {
  const { server, uid, input, get, optional, create, remove, transaction } = ctx;
  const draft = await get('record_photos', id(input.photoId));
  const kind = new Map([['draftLogo','logo'], ['draftCover','cover'], ['draftGallery','gallery']]).get(draft.kind);
  const recordId = stableId('business', uid);
  check(kind && draft.recordId === recordId, 'Choose your own draft storefront image.', 403);
  const shop = await get('business_private', recordId);
  check(shop.ownerId === uid && shop.status === 'approved', 'Shop approval required.', 403);
  const storage = new Storage(server);
  const bucketId = process.env.TOWNTAP_BUCKET_ID || 'marketplace-media';
  const permissions = [Permission.read(Role.any())];
  let fileId;
  for (let i = 0; i < (kind === 'gallery' ? 6 : 1); i++) {
    const slot = stableId('record-photo', kind, recordId, i);
    if (!await optional('record_photos', slot)) {fileId = slot; break;}
  }
  check(fileId, 'Remove an existing photo to free a slot.', 409);
  const source = {bucketId, fileId:draft.$id};
  const bytes = await storage.getFileDownload(source);
  await storage.createFile({bucketId, fileId, file:InputFile.fromBuffer(Buffer.from(bytes),'photo.webp'), permissions});
  try {
    await transaction(async tx => {
      const current = await get('record_photos', draft.$id, tx);
      const active = await get('business_private',recordId,tx);
      check(current.$updatedAt === draft.$updatedAt && active.status === 'approved' && active.ownerId === uid, 'Application changed.',409);
      await create('record_photos', fileId, {kind,recordId}, permissions, tx);
      await remove('record_photos', draft.$id, tx);
    });
  } catch (error) {
    if (!await optional('record_photos',fileId)) await storage.deleteFile({bucketId,fileId});
    throw error;
  }
  await storage.deleteFile(source);
  return {photoId:fileId};
}

export async function release(ctx) {
  const { uid,input,get,optional,transaction,create,update,remove,notification,businessAccess,guardRecord,read,permissions } = ctx;
  const current = async (row,tx) => {
    check(row.$updatedAt === input.revision && typeof input.revision === 'string','Refresh to see the latest change.',409);
    await guardRecord({$id:row.$id,version:row.$updatedAt},tx);
  };
  switch (input.action) {
    case 'applicationTarget': return {recordId: stableId('business',uid)};
    case 'publishShopImage': return publish(ctx);
    case 'courierApplication': return transaction(async tx => {
      const {business,role} = await businessAccess(id(input.businessId),tx);
      check(business.status === 'approved' && !role,'This shop cannot accept your application.',403);
      const businessId = business.$id;
      const key = stableId('applicant', businessId, uid);
      const old = await optional('courier_applications',key,tx);
      check(old?.status !== 'pending' && !await optional('business_invites', stableId(businessId,uid),tx),'An application or invitation is already open.',409);
      const data = {businessId,userId:uid,ownerId:business.ownerId,shopName:business.name,
        name:text(input.name,'Name',80),vehicle:text(input.vehicle,'Vehicle',80),status:'pending',decision:''};
      await notification(business.ownerId,key,'New delivery application.',tx);
      const acl = read(uid,business.ownerId);
      return old ? update('courier_applications',key,data,tx,acl) : create('courier_applications',key,data,acl,tx);
    });
    case 'courierDecision': return transaction(async tx => {
      const row = await get('courier_applications',id(input.recordId),tx);
      const withdraw = input.choice === 'withdraw';
      check(withdraw ? row.userId === uid : row.ownerId === uid && ['invite','decline'].includes(input.choice),'Application access denied.',403);
      check(row.status === 'pending','Application already reviewed.',409);
      await current(row,tx);
      const {userId,businessId} = row;
      const decision = withdraw ? '' : text(input.note,'Decision',250);
      if (!withdraw) {
        const {business,role} = await businessAccess(businessId,tx);
        check(role === 'owner' && business.status === 'approved','Owner access required.',403);
        if (input.choice === 'invite') {
          const key = stableId(businessId,userId);
          check(!await optional('business_members',key,tx),'Already a team member.',409);
          await create('business_invites',key,{userId,businessId,businessName:business.name,role:'delivery',
            expiresAt:new Date(Date.now()+604800000).toISOString()},permissions(uid,userId),tx);
        }
      }
      const status = withdraw ? 'withdrawn' : input.choice === 'invite' ? 'invited' : 'declined';
      await notification(withdraw ? row.ownerId : userId,row.$id,'Delivery application '+status+'.',tx);
      return update('courier_applications',row.$id,{status,decision},tx);
    });
    case 'managerRules': return transaction(async tx => {
      const member = await get('business_members',id(input.recordId),tx);
      const {role} = await businessAccess(member.businessId,tx);
      check(role === 'owner' && member.role === 'manager','Owner and manager membership required.',403);
      check(typeof input.restrictions === 'string','Select permissions.');
      const restricted = [...new Set(input.restrictions.split(',').filter(Boolean))];
      check(restricted.every(key => Object.hasOwn(scopes,key)),'Invalid manager permission.');
      await current(member,tx);
      await notification(member.userId,member.businessId,'Your manager permissions changed.',tx);
      return update('business_members',member.$id,{restrictions:restricted.sort().join(',')},tx);
    });
    case 'visitStop':
    case 'visitUpdate':
    case 'visitPosition': return transaction(async tx => {
      const key = id(input.recordId);
      const visit = await get('bookings',key,tx);
      const previous = await optional('visit_positions',key,tx);
      if (input.action === 'visitStop') {
        check(previous ? previous.staffId === uid : visit.staffId === uid,'Only the sharing professional can stop.',403);
        if (previous) await remove('visit_positions',key,tx);
        return true;
      }
      check(visit.visit === 'home' && visit.staffId && ['confirmed','in_progress'].includes(visit.status),'Active home appointment required.',409);
      const shop = await get('business_private',visit.businessId,tx);
      const member = await optional('business_members',stableId(visit.businessId,visit.staffId),tx);
      check(shop.status === 'approved' && member?.role === 'staff' && member.userId === visit.staffId,'Active assignment required.',403);
      if (input.action === 'visitPosition') {
        check(visit.customerId === uid,'Only the customer can view this trip.',403);
        if (previous?.staffId !== visit.staffId || !(Date.now()-Date.parse(previous.at)<90000)) return null;
        const {latitude,longitude,at} = previous;
        return {latitude,longitude,at};
      }
      check(visit.staffId === uid && uid !== visit.customerId,'Assigned staff required.',403);
      const point = locationFields(input.latitude,input.longitude);
      check(point.latitude !== null && Number.isFinite(input.capturedAt) && input.capturedAt <= Date.now()+5000 &&
        input.capturedAt > Date.now()-90000,'A current GPS position is required.');
      check(!previous || previous.staffId !== uid || input.capturedAt > Date.parse(previous.at),'A newer position is already available.',409);
      const data = {...point,staffId:uid,at:new Date(Math.min(Date.now(),input.capturedAt)).toISOString()};
      if (previous) await update('visit_positions',key,data,tx);
      else await create('visit_positions',key,data,[],tx);
      return true;
    });
    case 'privacyStatus':
    case 'withdrawPrivacy': return transaction(async tx => {
      const shop = input.businessId === undefined ? undefined : id(input.businessId);
      if (shop) check((await businessAccess(shop,tx)).role === 'owner','Owner access required.',403);
      const key = stableId('privacy',uid,shop ?? 'account');
      const row = await optional('privacy_requests',key,tx);
      if (!row && input.action === 'privacyStatus') return null;
      check(row?.userId === uid,'No matching request.',403);
      const {status,kind,requestedAt,ticketId} = row;
      if (input.action === 'privacyStatus') return {status,kind,requestedAt,ticketId,revision:row.$updatedAt};
      check(status === 'requested' && kind === (shop ? 'close_shop' : 'delete'),'Contact support about this request.',409);
      await current(row,tx);
      if (ticketId) {
        const ticket = await get('support_tickets',ticketId,tx);
        check(ticket.userId === uid && ticket.status === 'open','Support has already reviewed the request.',409);
        await guardRecord(ticket,tx);
        await update('support_tickets',ticketId,{status:'resolved',response:'Withdrawn by the requester.'},tx);
      } else {
        await create('support_tickets',ID.unique(),{userId:uid,subject:'Withdrawal of '+kind,detail:'Withdraw request '+key+' submitted '+requestedAt,status:'open'},permissions(uid),tx);
      }
      await notification(uid,key,'Your request has been withdrawn.',tx);
      return update('privacy_requests',key,{status:'withdrawn'},tx);
    });
    default: return workflow(ctx);
  }
}
