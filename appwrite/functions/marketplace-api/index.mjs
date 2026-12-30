import {checkout,paymentMode} from './payments.mjs';
import {scheduleReminder} from './reminders.mjs';
import {release,authorizeManager,drivingSteps} from './release.mjs';
import {bookingDetails,listingExtras,deliveryTerms,staffAvailable} from './workflows.mjs';
import { dayCandidates, discount, validDate } from './tools.mjs';
import { pushEnabled } from './push.mjs';
import { notificationSender, sendStockBatch } from './notices.mjs';
import { assertHold, budget, changes, closeHold, expireHolds, holdLife, interval, occupied, policy, timeZone, weeklyHours } from './reservations.mjs';
import { createHash, randomInt, randomBytes } from 'node:crypto';
import { Account, Client, ID, Permission, Query, Role, Storage, TablesDB, Users } from 'node-appwrite';
import { photoAudience, storefrontFields, locationFields, deliveryFields, assignmentSummary, canAcknowledgeCash, canReadMessage, canTransition, conversationPeer, id, integer, orderLines, refundAmount, refundDecision, RequestError, requireValue, slotId, stableId, text } from './domain.mjs';
import { removeAvatar } from './avatar.mjs';

export default async function marketplace({ req, res, error }) {
  try {
    requireValue(req.method === 'POST', 'Use POST.', 405);
    const jwt = req.headers['x-appwrite-user-jwt'];
    requireValue(jwt, 'Sign in to continue.', 401);
    const endpoint = process.env.APPWRITE_FUNCTION_API_ENDPOINT;
    const project = process.env.APPWRITE_FUNCTION_PROJECT_ID;
    const databaseId = process.env.TOWNTAP_DATABASE_ID || 'marketplace';
    const client = () => new Client().setEndpoint(endpoint).setProject(project);
    const user = await new Account(client().setJWT(jwt)).get();
    requireValue(user.status, 'This account is unavailable.', 403);
    requireValue(user.emailVerification, 'Verify your email to continue.', 403);
    const key = req.headers['x-appwrite-key'];
    if (!key) throw new Error('Missing dynamic Appwrite key');
    const server = client().setKey(key);
    const db = new TablesDB(server);
    const users = new Users(server);
    requireValue(typeof req.bodyText === 'string' && Buffer.byteLength(req.bodyText) <= 16000, 'Request is too large.', 413);
    let input;
    try {
      input = JSON.parse(req.bodyText);
    } catch {
      throw new RequestError(400, 'Invalid JSON request.');
    }
    requireValue(input && typeof input === 'object' && !Array.isArray(input), 'Invalid request.');

    const uid = user.$id;
    const admin = user.labels.includes('towntapadmin') && user.mfa === true;
    const read = (...ids) => [...new Set(ids.filter(Boolean))].map(userId => Permission.read(Role.user(userId)));
    const permissions = (...ids) => [...read(...ids), Permission.read(Role.label('towntapadmin'))];
    const keyFor = (tableId, rowId, transactionId) => ({ databaseId, tableId, rowId, transactionId });
    const get = (table, row, tx) => db.getRow(keyFor(table, row, tx));
    const create = (table, row, data, acl, tx) => db.createRow({ ...keyFor(table, row, tx), data, permissions: acl });
    const update = (table, row, data, tx, acl) => db.updateRow({ ...keyFor(table, row, tx), data, permissions: acl });
    const remove = (table, row, tx) => db.deleteRow(keyFor(table, row, tx));
    const optional = async (table, row, tx) => {
      try {
        return await get(table, row, tx);
      } catch (cause) {
        if (cause.code !== 404) throw cause;
        return null;
      }
    };
    async function transaction(work) {
      const { $id: transactionId } = await db.createTransaction({ ttl: 60 });
      try {
        const result = await work(transactionId);
        await db.updateTransaction({ transactionId, commit: true });
        return result;
      } catch (cause) {
        await db.updateTransaction({ transactionId, rollback: true }).catch(() => {});
        throw cause;
      }
    }
    async function businessAccess(businessId, tx) {
      const business = await get('business_private', id(businessId), tx);
      const membership = business.ownerId === uid ? null : await optional('business_members', stableId(businessId, uid), tx);
      authorizeManager(membership,input.action);
      return { business, role: business.ownerId === uid ? 'owner' : membership?.role };
    }
    function manage(access) {
      requireValue(['owner', 'manager'].includes(access.role) && access.business.status === 'approved', 'Business management access required.', 403);
    }
    async function once(action, table, work, targetRowId) {
      const replayId = stableId(uid, action, id(input.requestId));
      const recordId = targetRowId ?? replayId;
      const requestHash = createHash('sha256').update(JSON.stringify(input, Object.keys(input).sort())).digest('hex');
      async function replay(prior) {
        requireValue(prior.requestHash === requestHash, 'This request ID has already been used.', 409);
        return get(table, prior.recordId);
      }
      const prior = await optional('idempotency_keys', replayId);
      if (prior) return replay(prior);
      try {
        return await transaction(async tx => {
          await create('idempotency_keys', replayId, { userId: uid, requestHash, recordId }, [], tx);
          return work(recordId, tx);
        });
      } catch (cause) {
        const committed = await optional('idempotency_keys', replayId);
        if (committed) return replay(committed);
        throw cause;
      }
    }
    const notification=notificationSender(db,databaseId);
    function recordTable() {
      requireValue(['bookings', 'orders'].includes(input.kind), 'Invalid record type.');
      return input.kind;
    }
    async function teamEvent(businessId,ownerId,event,recordId,tx) {
      await create('team_events',ID.unique(),{businessId,actorId:uid,event,recordId},read(uid,ownerId),tx);
    }
    async function history(kind, row, event, tx, note) {
      if (uid===row.staffId || uid===row.deliveryId) await teamEvent(row.businessId,row.ownerId,event,row.$id,tx);
      await create('record_events', ID.unique(), { recordId: row.$id, kind, actorId: uid, event, note },
        read(row.ownerId, row.customerId), tx);
    }
    async function movement(product, delta, reference, reason, tx) {
      await create('inventory_movements', ID.unique(), { productId: product.$id, businessId: product.businessId,
        actorId: uid, delta, reference, reason }, read((await get('business_private', product.businessId, tx)).ownerId), tx);
    }
    async function lockSlots(bookingId, businessId, times, tx) {
      budget(times.length + 20);
      for (const start of times) {
        await create('slot_locks', slotId(businessId, start), { bookingId, businessId, startAt: start }, [], tx);
      }
    }
    async function unlockSlots(booking, tx) {
      for (const time of interval(booking)) {
        const lock = await optional('slot_locks', slotId(booking.businessId, time), tx);
        if (lock?.bookingId === booking.$id) await remove('slot_locks', lock.$id, tx);
      }
    }
    const guardRecord = (row, tx) => create('state_transitions', stableId(row.$id, row.version ?? 'initial'), { recordId: row.$id }, [], tx);
    const touchAvailability = (businessId, tx) => db.upsertRow({
      ...keyFor('availability', businessId, tx), data: { version: ID.unique() }, permissions: [],
    });
    async function notifyBusiness(businessId, tx) {
      const { rows } = await db.listRows({ databaseId, tableId: 'business_members', total: false, queries: [
        Query.equal('businessId', businessId), Query.equal('role', ['manager', 'staff']), Query.limit(100),
      ] });
      if (rows.length) await create('business_updates', ID.unique(), { businessId }, read(...rows.map(row => row.userId)), tx);
    }

    async function limitRequests(prefix = "rate", max = 45) {
      const minute = Math.floor(Date.now() / 60000);
      const windowId = stableId(prefix, uid, minute);
      try {
        await db.incrementRowColumn({ ...keyFor('rate_windows', windowId), column: 'count', value: 1, max });
      } catch (cause) {
        if (cause.code !== 404) {
          if ([400, 409, 429].includes(cause.code)) throw new RequestError(429, 'Too many requests. Try again in a minute.');
          throw cause;
        }
        try {
          await create('rate_windows', windowId, { count: 1, expiresAt: new Date((minute + 60) * 60000).toISOString() }, []);
        } catch (conflict) {
          if (conflict.code !== 409) throw conflict;
          try {
            await db.incrementRowColumn({ ...keyFor('rate_windows', windowId), column: 'count', value: 1, max });
          } catch (cause) {
            if (![400, 409, 429].includes(cause.code)) throw cause;
            throw new RequestError(429, 'Too many requests. Try again in a minute.');
          }
        }
      }
    }

    async function allowMessage(peer, tx) {
      const blocked = await optional('account_blocks',stableId(uid,peer),tx) || await optional('account_blocks',stableId(peer,uid),tx);
      requireValue(!blocked,'Messaging is unavailable for this conversation.',403);
    }
    await limitRequests();
    if (['holdBooking','book','order','submitBusiness','requestQuote'].includes(input.action)) {
      const config = await optional('marketplace_settings','mobile');
      requireValue(!config?.maintenance,'New requests are paused for maintenance. Please try later.',503);
    }
    const pause=await optional('privacy_requests',stableId('privacy',uid,'account'));
    if(pause?.status==='paused'&&!['accessState','capabilities','disableAllPush','removePush'].includes(input.action)){
      requireValue(input.action==='accountRequest'&&input.kind==='restore','Restore your profile before continuing.',403);
    }
    let result;
    switch (input.action) {
      case 'accessState': {
        result={paused:pause?.status==='paused'};
        break;
      }
      case 'recordLogin': {
        const session=await new Account(client().setJWT(jwt)).getSession({sessionId:'current'});
        requireValue(session.userId===uid,'Session unavailable.',403);
        const key=stableId('login',uid,session.$id);
        if(!await optional('session_events',key)){
          const device=[session.deviceName,session.osName,session.clientName].filter(Boolean).join(' · ').slice(0,150)||'Device';
          try{
            await transaction(async tx=>{
              await create('session_events',key,{userId:uid,device,provider:session.provider||'Appwrite',started:session.$createdAt},read(uid),tx);
              await notification(uid,key,'Security · Sign-in from '+device,tx);
            });
          }catch(err){if(err.code!==409)throw err;}
        }
        result=true;
        break;
      }
      case 'health': {
        await db.listRows({ databaseId, tableId: 'categories', queries: [Query.limit(1)], total: false });
        result = { ready: true };
        break;
      }
      case 'startPayment':
      case 'paymentRefresh':
      case 'cancelPayment':
      case 'requestCardRefund':
      case 'issueCardRefund':
        await limitRequests('card-checkout',16);
        result=await checkout({db,databaseId,input,uid});
        break;
      case 'capabilities':
        result = { contract: 2, payments:paymentMode(), paymentHistory:true, advanced:true, workflows: true, handoff: true, mapPins: true, deliveryRoutes: Boolean(process.env.TOWNTAP_ROUTING_ORIGIN), push: pushEnabled(), addressSearch: Boolean(process.env.GEOAPIFY_API_KEY) };
        break;
      case 'mediaTicket': {
        await limitRequests('media-rate', 12);
        const purpose = input.purpose;
        requireValue(['avatar-read','avatar-write','chat-read','chat-write','record-write'].includes(purpose),'Invalid photo operation.');
        const origin = process.env.TOWNTAP_MEDIA_ORIGIN;
        requireValue(/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.appwrite\.run$/.test(origin??''),'Photo service unavailable.',503);
        const ticket = randomBytes(32).toString('hex');
        const data = {userId:uid,purpose,expiresAt:new Date(Date.now()+60000).toISOString()};
        if(purpose==='record-write'){
          await photoAudience(get,input.kind,input.recordId,uid);
          Object.assign(data,{kind:input.kind,recordId:input.recordId});
        }
        if(purpose.startsWith('chat-')){
          const kind=recordTable();
          const row=await get(kind,id(input.recordId));
          const peer=conversationPeer(row,uid);
          await allowMessage(peer);
          Object.assign(data,{kind,recordId:row.$id});
          if(purpose==='chat-read'){
            const message=await get('messages',id(input.messageId));
            requireValue(message.threadId===row.$id && message.photoId,'Photo unavailable.',403);
            data.messageId=message.$id;
          }
        }
        await create('media_grants',stableId('media',ticket),data,[]);
        result={origin,ticket};
        break;
      }
      case 'removeRecordPhoto': {
        const row=await get('record_photos',id(input.photoId));
        const audience=await photoAudience(get,row.kind,row.recordId,uid);
        requireValue(row.kind!=='proof','Contact support to correct delivery evidence.',403);
        requireValue(audience.published || audience.users?.includes(uid),'Access denied.',403);
        try{await new Storage(server).deleteFile({bucketId:process.env.TOWNTAP_BUCKET_ID||'marketplace-media',fileId:row.$id});}
        catch(cause){if(cause.code!==404)throw cause;}
        await remove('record_photos',row.$id);
        result=true;
        break;
      }
      case 'removeAvatar': {
        await limitRequests('media-rate',12);
        result=await removeAvatar({db,databaseId,storage:new Storage(server),bucketId:process.env.TOWNTAP_BUCKET_ID||'marketplace-media',
          userId:uid,profileRowId:stableId('avatar-profile',uid),lockRowId:stableId('avatar-lock',uid),token:ID.unique(),permissions:read(uid)});
        break;
      }
      case 'setFavorite': {
        const businessId = id(input.businessId);
        requireValue(typeof input.saved === 'boolean', 'Choose a saved state.');
        const favoriteId = stableId(uid, businessId);
        result = await transaction(async tx => {
          const favorite = await optional('favorites', favoriteId, tx);
          if (input.saved && !favorite) {
            const business = await get('businesses', businessId, tx);
            await create('favorites', favoriteId, { userId: uid, businessId, name: business.name }, read(uid), tx);
          } else if (!input.saved && favorite) await remove('favorites', favoriteId, tx);
          return input.saved;
        });
        break;
      }
      case 'editBusiness': {
        result = await transaction(async tx => {
          const access = await businessAccess(input.businessId, tx);
          manage(access);
          const details = { name: text(input.name, 'business name', 120), description: text(input.description, 'description', 1200) };
          if (input.latitude !== undefined || input.longitude !== undefined) {
            Object.assign(details, locationFields(input.latitude, input.longitude));
          } else if (input.removeLocation === true) Object.assign(details, { latitude: null, longitude: null });
          await update('business_private', access.business.$id, details, tx);
          return update('businesses', access.business.$id, details, tx);
        });
        break;
      }
      case 'businessSummary': {
        const access = await businessAccess(input.businessId);
        manage(access);
        const since = new Date(Date.now() - 30 * 86400000).toISOString();
        const count = async (tableId, status) => {
          const filters = [Query.equal('businessId', access.business.$id), Query.greaterThanEqual('$createdAt', since)];
          if (status) filters.push(Query.equal('status', status));
          const page = await db.listRows({ databaseId, tableId, queries: [...filters, Query.limit(1), Query.select(['$id'])], total: true });
          return page.total;
        };
        const [bookings, orders, completedBookings, completedOrders] = await Promise.all([
          count('bookings'), count('orders'), count('bookings', 'completed'), count('orders', 'completed'),
        ]);
        result = { bookings, orders, completedBookings, completedOrders };
        break;
      }
      case 'chatActivity': {
        const row = await get(recordTable(), id(input.recordId));
        const peer = conversationPeer(row, uid);
        await allowMessage(peer);
        requireValue(typeof input.typing === 'boolean', 'Invalid typing status.');
        await db.upsertRow({
          ...keyFor('chat_activity', stableId('chat', row.$id, uid)),
          data: { threadId: row.$id, userId: uid, typing: input.typing },
          permissions: read(uid, peer),
        });
        result = true;
        break;
      }
      case 'readMessage': {
        result = await transaction(async tx => {
          const row = await get(recordTable(), id(input.recordId), tx);
          const message = await get('messages', id(input.messageId), tx);
          if (!canReadMessage(row, message, uid, input.revision)) return message;
          await guardRecord({ $id: message.$id, version: message.$updatedAt }, tx);
          return update('messages', message.$id, { readAt: new Date().toISOString() }, tx);
        });
        break;
      }
      case 'editMessage':
      case 'deleteMessage': {
        result = await transaction(async tx => {
          const message = await get('messages', id(input.messageId), tx);
          requireValue(message.senderId === uid, 'Only the sender can change this message.', 403);
          if (input.action === 'editMessage') {
            const thread = await optional('bookings',message.threadId,tx) ?? await get('orders',message.threadId,tx);
            await allowMessage(conversationPeer(thread,uid),tx);
          }
          await guardRecord({ $id: message.$id, version: message.$updatedAt }, tx);
          if (input.action === 'editMessage') return update('messages', message.$id, {
            body: text(input.body, 'message', 2000), readAt: null,
          }, tx);
          if (message.photoId) await update('chat_photos',message.photoId,{expiresAt:new Date().toISOString()},tx);
          await remove('messages', message.$id, tx);
          return true;
        });
        break;
      }
      case 'registerPush':
      case 'removePush': {
        requireValue(input.action === 'removePush' || pushEnabled(), 'Push delivery is disabled. Your inbox is still available.', 503);
        const token = text(input.token, 'push token', 256);
        requireValue(/^(?:Exponent|Expo)PushToken\[[a-zA-Z0-9_-]+\]$/.test(token), 'Invalid push token.');
        const deviceId = stableId('push', token);
        result = await transaction(async tx => {
          const existing = await optional('push_devices', deviceId, tx);
          if (input.action === 'removePush') {
            if (existing?.userId === uid) await remove('push_devices', deviceId, tx);
          } else if (existing?.userId !== uid) {
            const devices = await db.listRows({ databaseId, tableId: 'push_devices', transactionId: tx,
              queries: [Query.equal('userId', uid), Query.limit(10)], total: false });
            requireValue(devices.rows.length < 10, 'Device limit reached.', 409);
            if (existing) await update('push_devices', deviceId, { userId: uid }, tx);
            else await create('push_devices', deviceId, { userId: uid, token }, [], tx);
          }
          return true;
        });
        break;
      }
      case 'disableAllPush': {
        result = await transaction(async tx => {
          const devices = await db.listRows({ databaseId, tableId: 'push_devices', transactionId: tx,
            queries: [Query.equal('userId', uid), Query.limit(100)], total: false });
          for (const device of devices.rows) await remove('push_devices', device.$id, tx);
          return true;
        });
        break;
      }
      case 'saveBusinessDraft': {
        const draft = { ...storefrontFields(input), ownerId: uid,contact:text(input.contact??'','contact',120,0), name: text(input.name, 'name', 120, 0),
          description: text(input.description, 'description', 1200, 0), categoryId: input.categoryId ? id(input.categoryId) : null,
          hours: input.hours ? JSON.stringify(weeklyHours(input.hours)) : null };
        result = await db.upsertRow({ ...keyFor('business_drafts', stableId('draft', uid)), data: draft, permissions: read(uid) });
        break;
      }
      case 'submitBusiness': {
        requireValue(input.accepted===true,'Review the application and confirm your authority to list the business.');
        const categoryId = id(input.categoryId);
        await get('categories', categoryId);
        const businessId = stableId('business', uid);
        const data = { ...storefrontFields(input), ownerId: uid, categoryId, contact:text(input.contact,'contact',120),acceptedAt:new Date().toISOString(),name: text(input.name, 'Name', 120),
          description: text(input.description, 'Description', 1200), status: 'pending', decisionReason: null,
          hours: JSON.stringify(weeklyHours(input.hours)), timeZone };
        result = await transaction(async tx => {
          const existing = await optional('business_private', businessId, tx);
          if (existing) {
            requireValue(existing.ownerId === uid && existing.status === 'rejected', 'Application already submitted.', 409);
            await guardRecord({ $id: businessId, version: existing.$updatedAt }, tx);
          }
          const draft = await optional('business_drafts', stableId('draft', uid), tx);
          if (draft) await remove('business_drafts', draft.$id, tx);
          return existing ? update('business_private', businessId, data, tx) : create('business_private', businessId, data, permissions(uid), tx);
        });
        break;
      }
      case 'decideBusiness': {
        requireValue(admin, 'Administrator access required.', 403);
        const decisionReason = text(input.reason, 'decision reason', 500, 5);
        requireValue(['approved', 'rejected'].includes(input.status), 'Invalid application decision.');
        result = await transaction(async tx => {
          const row = await get('business_private', id(input.businessId), tx);
          requireValue(row.status === 'pending', 'This application was already reviewed.', 409);
          await create('state_transitions', stableId(row.$id, row.$updatedAt), { recordId: row.$id }, [], tx);
          if (input.status === 'approved') {
            const { name, description, categoryId } = row;
            await create('businesses', row.$id, { ...storefrontFields(row), name, description, categoryId, hours: row.hours, timeZone: row.timeZone ?? timeZone }, [], tx);
          }
          await notification(row.ownerId, row.$id, `Business application ${input.status}.`, tx);
          await create('audit_logs', ID.unique(), { actorId: uid, recordId: row.$id, reason: decisionReason, action: `business_${input.status}` }, [Permission.read(Role.label('towntapadmin'))], tx);
          return update('business_private', row.$id, { status: input.status, decisionReason }, tx);
        });
        break;
      }
      case 'addMember': {
        const access = await businessAccess(input.businessId);
        requireValue(access.role === 'owner', 'Business owner access required.', 403);
        manage(access);
        const userId = id(input.userId);
        requireValue(userId !== uid && ['manager', 'staff', 'delivery'].includes(input.role), 'Invalid membership.');
        const member = await users.get({ userId });
        requireValue(member.emailVerification && member.status, 'The member must have an active verified account.');
        requireValue(!await optional('business_members', stableId(access.business.$id, userId)), 'This account is already a member.', 409);
        result = await create('business_invites', stableId(access.business.$id, userId), {
          businessId: access.business.$id, userId, role: input.role, businessName: access.business.name, expiresAt: new Date(Date.now() + 7 * 86400000).toISOString(),
        }, permissions(uid, userId));
        break;
      }
      case 'resolveInvite': {
        requireValue(typeof input.accept === 'boolean', 'Choose an invitation response.');
        result = await transaction(async tx => {
          const invite = await get('business_invites', id(input.inviteId), tx);
          requireValue(invite.userId === uid, 'Invitation access denied.', 403);
          const business = await get('business_private', invite.businessId, tx);
          requireValue(business.status === 'approved', 'Business unavailable.', 409);
          if (input.accept) {
            requireValue(Date.parse(invite.expiresAt ?? invite.$createdAt) > Date.now(), 'Invitation expired. Decline it and request a new one.', 409);
            await create('business_members', invite.$id, { businessId: invite.businessId, userId: uid, role: invite.role, ...(invite.role==='delivery'?{verification:'required'}:{}) }, permissions(uid, business.ownerId), tx);
          }
          await remove('business_invites', invite.$id, tx);
          return { accepted: input.accept };
        });
        break;
      }
      case 'addressSearch': {
        const apiKey = process.env.GEOAPIFY_API_KEY;
        requireValue(apiKey, 'Address suggestions are unavailable. Enter the delivery address manually.', 503);
        const params = new URLSearchParams({
          text: text(input.query, 'Address', 180, 4), format: 'json', limit: '5', apiKey,
        });
        const response = await fetch(`https://api.geoapify.com/v1/geocode/autocomplete?${params}`, { signal: AbortSignal.timeout(5000) });
        requireValue(response.ok, 'The address service could not complete the search.', 503);
        const payload = await response.json();
        requireValue(Array.isArray(payload.results), 'The address service returned an invalid response.', 503);
        result = payload.results.slice(0, 5).flatMap(place =>
          typeof place.formatted === 'string' && place.formatted.length <= 500 ? [place.formatted] : []);
        break;
      }
      case 'createOffering': {
        const access = await businessAccess(input.businessId);
        manage(access);
        requireValue(['services', 'products'].includes(input.kind), 'Invalid listing type.');
        const data = {
          businessId: access.business.$id, name: text(input.name, 'Name', 120),
          priceMinor: integer(input.priceMinor, 'Price in paise', 0, 10000000), active: true,
        };
        Object.assign(data,listingExtras(input),{variant:text(input.variant??'','Option',100,0),description:text(input.description??'','Details',1200,0)});
        if (input.kind === 'services') {
          data.beforeMinutes = integer(input.beforeMinutes ?? 0, 'Preparation', 0, 90);
          data.afterMinutes = integer(input.afterMinutes ?? 0, 'Cleanup', 0, 90);
          data.durationMinutes = integer(input.durationMinutes, 'Duration', 15, 720);
          requireValue(data.durationMinutes % 15 === 0, 'Duration must be in 15-minute increments.');
        } else {
          data.stock = integer(input.stock, 'Stock', 0, 1000000);
        }
        result = await once(input.action, input.kind, async (rowId, tx) => {
          const item = await create(input.kind, rowId, data, [], tx);
          if (input.kind === 'products') await movement(item, data.stock, rowId, 'Opening stock', tx);
          return item;
        });
        break;
      }
      case 'setOfferingActive':
      case 'restock': {
        const table = input.action === 'restock' ? 'products' : input.kind;
        requireValue(['services', 'products'].includes(table), 'Invalid listing type.');
        const item = await get(table, id(input.offeringId));
        manage(await businessAccess(item.businessId));
        requireValue(!item.removed,'Listing removed.',409);
        if (input.action === 'restock') {
          const quantity = integer(input.quantity, 'Quantity', 1, 1000000);
          const reason = text(input.reason, 'stock reason', 160);
          result = await once(input.action, table, async (rowId, tx) => {
            await movement(item, quantity, input.requestId, reason, tx);
            const changed=await db.incrementRowColumn({ ...keyFor(table, rowId, tx), column: 'stock', value: quantity, max: 1000000 });
            await sendStockBatch(db,databaseId,{...item,stock:changed.stock},tx);
            return changed;
          }, item.$id);
        } else {
          requireValue(typeof input.active === 'boolean', 'Invalid listing status.');
          result = await update(table, item.$id, { active: input.active });
        }
        break;
      }
      case 'daySlots':
      case 'availability':
      case 'holdBooking':
      case 'book': {
        const serviceId = id(input.serviceId);
        const listed = await get('services', serviceId);
        const businessId = listed.businessId;
        const businessFilter = Query.equal('businessId', businessId);
        await expireHolds(db, databaseId, [businessFilter], 2);
        if (input.action === 'daySlots') {
          const business = await get('business_private',businessId);
          requireValue(listed.active && business.status === 'approved','Service unavailable.',409);
          const start = Date.parse(validDate(input.day) + 'T00:00:00+05:30');
          const busy = new Set();
          let cursor;
          for(let i=0;i<3;i++) {
            const page = await db.listRows({ databaseId, tableId:'slot_locks', total:false, queries:[businessFilter,
              Query.between('startAt',new Date(start-90*60000).toISOString(),new Date(start+39*3600000).toISOString()),
              Query.orderAsc('$id'),Query.limit(100),...(cursor?[Query.cursorAfter(cursor)]:[])] });
            for(const lock of page.rows) busy.add(Date.parse(lock.startAt));
            if(page.rows.length<100) break;
            requireValue(i<2,'Calendar changed. Retry.',409);
            cursor=page.rows.at(-1).$id;
          }
          result=dayCandidates(input.day,listed,business,busy);
          break;
        }
        if (input.action === 'availability') {
          const business = await get('business_private', businessId);
          requireValue(listed.active && business.status === 'approved', 'This service is unavailable.', 409);
          const times = occupied(listed, business, input.startAt);
          const keys = times.map(time => slotId(businessId, time));
          const page = await db.listRows({ databaseId, tableId: 'slot_locks', total: false,
            queries: [Query.equal('$id', keys), Query.limit(1), Query.select(['$id'])] });
          result = { available: page.rows.length === 0 };
          break;
        }
        const reserve = input.action === 'holdBooking';
        const holdId = reserve ? undefined : id(input.holdId);
        result = await once(input.action, reserve ? 'booking_holds' : 'bookings', async (rowId, tx) => {
          const service = await get('services', serviceId, tx);
          const business = await get('business_private', businessId, tx);
          requireValue(service.active && service.businessId === businessId && business.status === 'approved',
            'This business or service is unavailable.', 409);
          requireValue(business.ownerId !== uid, 'You cannot book your own listing.', 403);
          requireValue(input.expectedPrice === service.priceMinor && input.expectedDuration === service.durationMinutes,
            'The service changed. Check the price and duration.', 409);
          const times = occupied(service, business, input.startAt);
          const terms = { businessId, customerId: uid, serviceId, startAt: input.startAt, durationMinutes: service.durationMinutes,
            priceMinor: service.priceMinor, beforeMinutes: service.beforeMinutes ?? 0, afterMinutes: service.afterMinutes ?? 0 };
          if (holdId) {
            const held = await get('booking_holds', holdId, tx);
            assertHold(held, uid);
            requireValue(Object.entries(terms).every(([field, value]) => field === 'startAt'
              ? Date.parse(held.startAt) === Date.parse(value) : held[field] === value), 'Reservation terms changed.', 409);
            await closeHold(db, databaseId, held, 'confirmed', tx);
          } else await lockSlots(rowId, businessId, times, tx);
          await touchAvailability(businessId, tx);
          if (reserve) {
            const expiresAt = new Date(Math.min(Date.now() + holdLife, Date.parse(times[0]))).toISOString();
            return create('booking_holds', rowId, { ...terms, expiresAt, status: 'held' }, read(uid), tx);
          }
          const visit = input.visit ?? 'store';
          requireValue(['home','store'].includes(visit) && (business.visit === 'both' || (business.visit ?? 'store') === visit),
            'Visit type is unavailable.',409);
          const address = visit === 'home' ? text(input.address,'visit address',500,4) : null;
          const selected=await bookingDetails(input,business,service,get,tx);
          requireValue(!selected.staffId||selected.staffId!==uid,'Choose another professional.',403);
          const row = await create('bookings', rowId, { ...terms,...selected, ownerId: business.ownerId, visit, address,
            instructions:text(input.instructions ?? '','instructions',320,0),
            name: service.name, timeZone: business.timeZone ?? timeZone, policy, status: 'pending', paymentMethod: 'cash_on_service',
          }, permissions(uid, business.ownerId), tx);
          await history('bookings', row, 'requested', tx, input.startAt);
          await notifyBusiness(businessId, tx);
          await notification(business.ownerId, rowId, 'New booking request.', tx, 'bookings');
          return row;
        }, holdId);
        break;
      }
      case 'releaseHold': {
        result = await transaction(async tx => {
          const hold = await get('booking_holds', id(input.holdId), tx);
          requireValue(hold.customerId === uid, 'Hold access denied.', 403);
          if (hold.status === 'held') await closeHold(db, databaseId, hold, 'released', tx);
          return true;
        });
        break;
      }
      case 'order': {
        result = await once(input.action, 'orders', async (rowId, tx) => {
          const lines = [];
          let businessId;
          for (const { productId, quantity } of orderLines(input)) {
            const product = await get('products', productId, tx);
            businessId ??= product.businessId;
            requireValue(product.businessId === businessId, 'Check out one business at a time.');
            requireValue(product.active && product.stock >= quantity, 'Stock is unavailable.', 409);
            await db.decrementRowColumn({ ...keyFor('products', productId, tx), column: 'stock', value: quantity, min: 0 });
            await movement(product, -quantity, rowId, 'Order placed', tx);
            lines.push({ productId, quantity, name: product.name, priceMinor: product.priceMinor });
          }
          const business = await get('business_private', businessId, tx);
          requireValue(business.status === 'approved', 'This business is unavailable.', 409);
          requireValue(business.ownerId !== uid, 'You cannot order your own products.', 403);
          requireValue(['pay_at_store', 'cash_on_delivery'].includes(input.paymentMethod), 'Invalid payment method.');
          const deliveryAddress = input.paymentMethod === 'cash_on_delivery' ? text(input.deliveryAddress, 'Delivery address', 500) : null;
          requireValue(business.accepting !== false && (!business.pickupOnly || !deliveryAddress),'Fulfillment method unavailable.',409);
          const terms=deliveryTerms(input,business);
          if(terms.deliverAt)await create('delivery_slots',stableId('delivery',businessId,terms.deliverAt),{orderId:rowId,businessId,deliverAt:terms.deliverAt},[],tx);
          const destination = deliveryAddress ? deliveryFields(input,business,await get('businesses',businessId,tx)) : {};
          let totalMinor = lines.reduce((sum, line) => sum + line.priceMinor * line.quantity, 0);
          requireValue(totalMinor <= 2147483647, 'Order exceeds the supported total.');
          const coupon = input.coupon ? text(input.coupon,'coupon',24,3).toUpperCase() : null;
          let discountMinor = 0;
          if (coupon) {
            const couponId = stableId(businessId,coupon);
            const offer = await get('coupons',couponId,tx);
            discountMinor = discount(offer,businessId,totalMinor);
            await create('coupon_claims',stableId(couponId,uid),{couponId,userId:uid,orderId:rowId},read(uid),tx);
            totalMinor -= discountMinor;
          }
          totalMinor+=terms.deliveryFeeMinor??0;
          requireValue(totalMinor<=2147483647,'Order exceeds the supported total.');
          requireValue(input.expectedTotal === totalMinor, 'Prices changed. Refresh the cart before ordering.', 409);
          const row = await create('orders', rowId, {
            businessId: business.$id, customerId: uid, ownerId: business.ownerId,
            productId: lines[0].productId, name: lines.length === 1 ? lines[0].name : business.name,
            quantity: lines.reduce((sum, line) => sum + line.quantity, 0), items: JSON.stringify(lines), totalMinor, coupon, discountMinor,
            status: 'pending', paymentMethod: input.paymentMethod, deliveryAddress, ...destination, ...terms,requiresOffer:!!deliveryAddress&&input.workflows===true,
            handoffRequired: input.workflows === true || input.verifyHandoff === true,
            policy: 'Cancel for no charge before acceptance. Contact the business after acceptance.',
            instructions: text(input.instructions ?? '', 'order instructions', 320, 0),
          }, permissions(uid, business.ownerId), tx);
          for(const line of lines){
            const product=await get('products',line.productId,tx);
            if(product.stock<=(product.lowAt??5))await notification(business.ownerId,rowId,line.name+' · low stock',tx,'orders');
          }
          if(row.handoffRequired)await create('handoff_codes',rowId,{code:String(randomInt(100000,1000000))},read(uid),tx);
          await history('orders', row, 'placed', tx);
          await notification(business.ownerId, rowId, 'New product order.', tx, 'orders');
          await notifyBusiness(business.$id, tx);
          return row;
        });
        break;
      }
      case 'openSupportTicket': {
        const subject = text(input.subject, 'subject', 100);
        const detail = text(input.detail, 'issue details', 1500);
        result = await once('openSupportTicket', 'support_tickets', (ticketId, tx) =>
          create('support_tickets', ticketId, { userId: uid, subject, detail, status: 'open' }, permissions(uid), tx));
        break;
      }
      case 'resolveSupportTicket': {
        requireValue(admin, 'Administrator access required.', 403);
        const response = text(input.response, 'response', 1500);
        result = await transaction(async tx => {
          const ticket = await get('support_tickets', id(input.ticketId), tx);
          if (ticket.status === 'resolved') {
            requireValue(ticket.response === response && ticket.resolvedBy === uid, 'Ticket already resolved.', 409);
            return ticket;
          }
          await guardRecord(ticket, tx);
          await notification(ticket.userId, ticket.$id, 'Support responded to your ticket.', tx, 'support_tickets');
          await create('audit_logs', ID.unique(), { actorId: uid, recordId: ticket.$id, action: 'support_resolved' }, permissions(), tx);
          return update('support_tickets', ticket.$id, { response, status: 'resolved', resolvedBy: uid }, tx);
        });
        break;
      }
      case 'requestRefund': {
        const kind = recordTable();
        const recordId = id(input.recordId);
        const reason = text(input.reason, 'refund reason', 500);
        const refundId = stableId('refund', kind, recordId);
        result = await transaction(async tx => {
          const row = await get(kind, recordId, tx);
          const amountMinor = refundAmount(row, uid);
          const existing = await optional('refund_requests', refundId, tx);
          if (existing) {
            requireValue(existing.reason === reason, 'This purchase already has a refund request.', 409);
            return existing;
          }
          const refund = await create('refund_requests', refundId, {
            recordId, kind, businessId: row.businessId, customerId: uid, amountMinor, reason, status: 'requested',
          }, permissions(uid, row.ownerId), tx);
          await notification(row.ownerId, recordId, 'A customer requested a cash refund.', tx, kind);
          await create('audit_logs', ID.unique(), { actorId: uid, recordId: refundId, action: 'refund_requested' }, permissions(), tx);
          return refund;
        });
        break;
      }
      case 'decideRefund': {
        result = await transaction(async tx => {
          const refund = await get('refund_requests', id(input.refundId), tx);
          const { business, role } = await businessAccess(refund.businessId, tx);
          requireValue(business.status === 'approved' && role === 'owner' && uid !== refund.customerId,
            'Only the responsible business owner may decide this request.', 403);
          const status = refundDecision(refund.status, input.status);
          const decisionNote = text(input.note, 'decision note', 500);
          if (refund.status === status) {
            requireValue(refund.decisionNote === decisionNote, 'A decision has already been recorded.', 409);
            return refund;
          }
          await guardRecord(refund, tx);
          await notification(refund.customerId, refund.recordId, `Your cash refund request was ${status}.`, tx, refund.kind);
          await create('audit_logs', ID.unique(), { actorId: uid, recordId: refund.$id, action: `refund_${status}` }, permissions(), tx);
          return update('refund_requests', refund.$id, { status, decisionNote, decidedBy: uid }, tx);
        });
        break;
      }
      case 'acknowledgeCash': {
        const table = recordTable();
        result = await transaction(async tx => {
          const row = await get(table, id(input.recordId), tx);
          const { role, business } = await businessAccess(row.businessId, tx);
          requireValue(row.paymentMethod!=='stripe' && business.status === 'approved' && (role !== 'staff' || row.staffId === uid) && canAcknowledgeCash(row, role, uid),
            'Cash acknowledgment requires an authorized collector and completed purchase.', 403);
          if (row.cashReceivedAt) return assignmentSummary(row, role);
          await guardRecord(row, tx);
          const receipt = { cashReceivedAt: new Date().toISOString(), cashReceivedBy: uid, version: ID.unique() };
          await history(table, row, 'cash_received', tx, String(row.totalMinor ?? row.priceMinor) + ' paise');
          await notification(row.customerId, row.$id, 'Cash payment acknowledged.', tx, table);
          await notifyBusiness(row.businessId, tx);
          return assignmentSummary(await update(table, row.$id, receipt, tx), role);
        });
        break;
      }
      case 'assignStaff': {
        const table = recordTable();
        result = await transaction(async tx => {
          const row = await get(table, id(input.recordId), tx);
          manage(await businessAccess(row.businessId, tx));
          requireValue(row.status === 'confirmed', 'Assign work after acceptance, before preparation.', 409);
          const staffId = id(input.staffId);
          const member = await get('business_members', stableId(row.businessId, staffId), tx);
          requireValue(staffId !== row.customerId && member.role === 'staff' && member.online!==false, 'Choose an available team member in this business.', 403);
          if (row.staffId === staffId) return row;
          if(table==='bookings')requireValue(staffAvailable(member,row.startAt,row.durationMinutes),'This staff member is not available for the appointment.',409);
          await guardRecord(row, tx);
          if(table==='bookings'&&await optional('visit_positions',row.$id,tx))await remove('visit_positions',row.$id,tx);
          await history(table, row, 'staff_assigned', tx);
          await notifyBusiness(row.businessId, tx);
          await notification(staffId, row.$id, 'New work assigned.', tx, table);
          return update(table, row.$id, { staffId, ...(table==='bookings'?{staffName:member.displayName||'Team member'}:{}), version: ID.unique() }, tx);
        });
        break;
      }
      case 'updateInstructions': {
        result=await transaction(async tx=>{
          const row=await get('orders',id(input.recordId),tx);
          requireValue(row.customerId===uid,'Customer access required.',403);
          requireValue(row.status==='pending'&&row.$updatedAt===input.revision,'The order has changed. Refresh before editing.',409);
          await guardRecord(row,tx);
          await history('orders',row,'instructions_updated',tx);
          return update('orders',row.$id,{instructions:text(input.instructions,'instructions',320,0),version:ID.unique()},tx);
        });
        break;
      }
      case 'changeStatus': {
        const table = recordTable();
        if(table==='orders'&&input.status==='completed')await limitRequests('handoff-'+id(input.recordId),5);
        result = await transaction(async tx => {
          const row = await get(table, id(input.recordId), tx);
          const { role, business } = await businessAccess(row.businessId, tx);
          requireValue(business.status === 'approved', 'Business unavailable.', 409);
          const staff = role === 'staff' && row.staffId === uid;
          const actor = uid === row.customerId ? 'customer' : ['owner', 'manager'].includes(role) || staff ? 'business'
            : uid === row.deliveryId && role === 'delivery' && row.status === 'out_for_delivery' ? 'delivery'
            : undefined;
          if (staff) requireValue(['in_progress', 'completed', 'preparing', 'ready'].includes(input.status), 'Manager action required.', 403);
          if (['no_show', 'in_progress'].includes(input.status)) {
            requireValue(Date.parse(row.startAt) <= Date.now(), 'The appointment has not started.', 409);
          }
          requireValue(row.paymentMethod!=='stripe'||row.status!=='pending','Resolve card checkout first.',409);
          const needsDelivery = table === 'orders' && row.paymentMethod === 'cash_on_delivery';
          requireValue(canTransition(table, row.status, input.status, actor, needsDelivery), 'This status change is unavailable.', 403);
          if(table==='orders'&&row.deliverAt&&['cancelled','rejected'].includes(input.status)){
            await remove('delivery_slots',stableId('delivery',row.businessId,new Date(row.deliverAt).toISOString()),tx);
          }
          if(table==='orders'&&row.requiresOffer){
            requireValue(input.status!=='out_for_delivery','Send an offer to the courier first.',409);
            if(['completed','delivery_failed','returned'].includes(input.status)){
              const task=await get('dispatches',row.$id,tx);
              const valid=input.status==='completed'?task.stage==='arrived':input.status==='returned'?task.stage==='back_at_shop':['en_route','arrived'].includes(task.stage);
              requireValue(valid && task.driverId===row.deliveryId,'Finish the delivery checkpoints first.',409);
              await guardRecord(task,tx);
              await update('dispatches',row.$id,{stage:input.status==='delivery_failed'?'failed':input.status,
                ...(input.status==='completed'?{earnedAt:new Date().toISOString()}:{}),version:ID.unique()},tx);
            }
          }
          if(table==='orders'&&row.handoffRequired){
            if(input.status==='completed'){
              const proof=await get('handoff_codes',row.$id,tx);
              requireValue(typeof input.code==='string' && input.code===proof.code,'Check the six-digit customer handoff code.',403);
            }
            if(['completed','cancelled','rejected','delivery_failed'].includes(input.status))await remove('handoff_codes',row.$id,tx);
          }
          if (actor === 'customer' && row.status === 'confirmed') {
            requireValue(Date.parse(row.startAt) > Date.now(), 'Visit has already started.', 409);
          }
          const deliveryId = input.status === 'out_for_delivery' ? id(input.deliveryId) : row.deliveryId;
          if (input.status === 'out_for_delivery') {
            const assignment = await optional('business_members', stableId(row.businessId, deliveryId), tx);
            requireValue(deliveryId !== row.customerId && assignment?.role === 'delivery' && assignment.online!==false && assignment.verification==='approved', 'Choose an available delivery member for this business.');
          }
          await guardRecord(row, tx);
          const note = ['rejected', 'delivery_failed', 'no_show'].includes(input.status) || (input.status === 'cancelled' && input.reason) ? text(input.reason, 'reason', 500) : undefined;
          await history(table, row, input.status, tx, note);
          if (['cancelled', 'rejected', 'returned'].includes(input.status)) {
            if (table === 'bookings') {
              await unlockSlots(row, tx);
              await touchAvailability(row.businessId, tx);
            }
            else {
              for (const line of orderLines(row)) {
                await movement({ $id: line.productId, businessId: row.businessId }, line.quantity, row.$id, input.status, tx);
                await db.incrementRowColumn({ ...keyFor('products', line.productId, tx), column: 'stock', value: line.quantity });
              }
            }
          }
          if (['completed', 'delivery_failed'].includes(input.status) && needsDelivery && await optional('live_locations', row.$id, tx)) {
            await remove('live_locations', row.$id, tx);
          }
          if(table==='bookings'&&!['confirmed','in_progress'].includes(input.status)&&await optional('visit_positions',row.$id,tx)){
            await remove('visit_positions',row.$id,tx);
          }
          if(input.status==='completed'){
            const shop=await optional('businesses',row.businessId,tx);
            if(shop && shop.completedCount==null)await update('businesses',shop.$id,{completedCount:1},tx);
            else if(shop)await db.incrementRowColumn({...keyFor('businesses',shop.$id,tx),column:'completedCount',value:1});
          }
          if(table==='bookings')await scheduleReminder(db,databaseId,{...row,status:input.status},tx);
          const next = { status: input.status, version: ID.unique() };
          const finalStage = row.requiresOffer && ['completed','delivery_failed','returned'].includes(input.status)
            ? {deliveryStage:input.status==='delivery_failed'?'failed':input.status} : {};
          const data = table === 'orders' ? { ...next, deliveryId, ...finalStage } : next;
          await notification(actor === 'customer' ? row.ownerId : row.customerId, row.$id, `Status updated to ${input.status.replaceAll('_', ' ')}.`, tx, table);
          if (input.status === 'out_for_delivery') await notification(deliveryId, row.$id, 'New delivery assignment.', tx, table);
          await notifyBusiness(row.businessId, tx);
          const changed = await update(table, row.$id, data, tx, permissions(row.ownerId, row.customerId,
            input.status === 'out_for_delivery' ? deliveryId : undefined));
          return staff || actor === 'delivery' ? assignmentSummary(changed, role) : changed;
        });
        break;
      }
      case 'declineReschedule':
      case 'reschedule': {
        result = await transaction(async tx => {
          const row = await get('bookings', id(input.recordId), tx);
          const { role } = await businessAccess(row.businessId, tx);
          requireValue(row.paymentMethod!=='stripe'||row.status!=='pending','Resolve card checkout first.',409);
          const isBusiness = row.customerId !== uid && ['owner', 'manager'].includes(role);
          requireValue(isBusiness || row.customerId === uid, 'Booking access required.', 403);
          requireValue(['pending', 'confirmed'].includes(row.status) && Date.parse(row.startAt) > Date.now(), 'This appointment can no longer be rescheduled.', 409);
          if (input.action === 'declineReschedule') {
            requireValue(row.customerId === uid && row.proposedAt, 'No proposed change to decline.', 409);
            await guardRecord(row, tx);
            await history('bookings', row, 'proposal_declined', tx);
            await notification(row.ownerId, row.$id, 'Time change declined. Original appointment retained.', tx, 'bookings');
            return update('bookings', row.$id, { proposedAt: null, version: ID.unique() }, tx);
          }
          const business = await get('business_private', row.businessId, tx);
          const newSlots = occupied(row, business, input.startAt);
          if(row.staffId){
            const member=await optional('business_members',stableId(row.businessId,row.staffId),tx);
            requireValue(staffAvailable(member,input.startAt,row.durationMinutes),'This staff member is not available.',409);
          }
          const diff = changes(interval(row), newSlots);
          if (!diff.add.length && !diff.remove.length) return row;
          await guardRecord(row, tx);
          if (isBusiness) {
            await history('bookings', row, 'time_proposed', tx, input.startAt);
            await notification(row.customerId, row.$id, 'New time proposed. Review the appointment.', tx, 'bookings');
            return update('bookings', row.$id, { proposedAt: input.startAt, version: ID.unique() }, tx);
          }
          const accepted = Date.parse(row.proposedAt) === Date.parse(input.startAt);
          requireValue(accepted||row.paymentMethod!=='stripe','For a prepaid booking, ask the business to propose a new time.',409);
          const status = accepted ? row.status : 'pending';
          for (const startAt of diff.remove) {
            const lock = await get('slot_locks', slotId(row.businessId, startAt), tx);
            requireValue(lock.bookingId === row.$id, 'Appointment ownership changed.', 409);
            await remove('slot_locks', lock.$id, tx);
          }
          await lockSlots(row.$id, row.businessId, diff.add, tx);
          await scheduleReminder(db,databaseId,{...row,status,startAt:input.startAt},tx);
          await history('bookings', row, 'rescheduled', tx, input.startAt);
          await notification(row.ownerId, row.$id, 'Appointment rescheduled.', tx, 'bookings');
          await touchAvailability(row.businessId, tx);
          await notifyBusiness(row.businessId, tx);
          return update('bookings', row.$id, { startAt: input.startAt, status, proposedAt: null, version: ID.unique() }, tx);
        });
        break;
      }
      case 'deliveryHistory': {
        const queries=[Query.equal('deliveryId',uid),Query.equal('status',['completed','returned','delivery_failed']),Query.orderDesc('$updatedAt'),Query.limit(25)];
        if(input.cursor)queries.push(Query.cursorAfter(id(input.cursor)));
        const page=await db.listRows({databaseId,tableId:'orders',total:false,queries});
        result={rows:page.rows.map(row=>({...assignmentSummary(row,'delivery'),collected:row.cashReceivedBy===uid}))};
        break;
      }
      case 'listBusinessRecords': {
        const { business, role } = await businessAccess(input.businessId);
        requireValue(business.status === 'approved' && ['owner', 'manager', 'staff'].includes(role), 'Business access required.', 403);
        const queries = [Query.equal('businessId', business.$id), Query.limit(25), Query.orderDesc('$createdAt')];
        if (role === 'staff') queries.push(Query.equal('staffId', uid), Query.equal('status', ['confirmed', 'preparing', 'ready', 'in_progress','completed']));
        if (input.cursor) queries.push(Query.cursorAfter(id(input.cursor)));
        const page = await db.listRows({ databaseId, tableId: recordTable(), queries, total: false });
        result = { ...page, rows: page.rows.map(row => assignmentSummary(row, role)) };
        break;
      }
      case 'getBusinessRecord': {
        const row = await get(recordTable(), id(input.recordId));
        const { role, business } = await businessAccess(row.businessId);
        requireValue(business.status === 'approved' && (['owner', 'manager'].includes(role) ||
          (role === 'staff' && row.staffId === uid && ['confirmed', 'preparing', 'ready', 'in_progress','completed'].includes(row.status))),
          'This assignment is unavailable.', 403);
        result = assignmentSummary(row, role);
        break;
      }
      case 'message': {
        const table = recordTable();
        result = await once(input.action, 'messages', async (rowId, tx) => {
          const row = await get(table, id(input.recordId), tx);
          const peer = conversationPeer(row, uid);
          await allowMessage(peer, tx);
          let photoId;
          if (input.photoId) {
            photoId=id(input.photoId);
            const photo=await get('chat_photos',photoId,tx);
            requireValue(photo.userId===uid && photo.recordId===row.$id && photo.kind===table &&
              !photo.messageId && Date.parse(photo.expiresAt)>Date.now(),'Photo expired or already used.',409);
            await update('chat_photos',photoId,{messageId:rowId,expiresAt:null},tx);
          }
          const message = await create('messages', rowId, { threadId: row.$id, senderId: uid, body: text(input.body, 'Message', 2000), ...(photoId?{photoId}:{}) },
            read(row.customerId, row.ownerId), tx);
          await notification(peer, row.$id, 'New conversation message.', tx, table, rowId);
          return message;
        });
        break;
      }
      case 'deliveryContact':
      case 'deliveryMessage': {
        const recordId=id(input.recordId);
        const assigned=async tx=>{
          const order=await get('orders',recordId,tx);
          requireValue(order.status==='out_for_delivery' && (order.deliveryId===uid||order.customerId===uid),'Active delivery required.',403);
          const member=await get('business_members',stableId(order.businessId,order.deliveryId),tx);
          requireValue(member.role==='delivery','Delivery access required.',403);
          return {order,member};
        };
        if(input.action==='deliveryContact'){
          const {member}=await assigned();
          result={name:member.displayName||'Delivery partner',vehicle:member.vehicle};
        }else{
          result=await once(input.action,'delivery_messages',async(rowId,tx)=>{
            const {order}=await assigned(tx);
            requireValue(order.deliveryId===input.deliveryId,'Assignment changed.',409);
            const peer=uid===order.deliveryId?order.customerId:order.deliveryId;
            await allowMessage(peer,tx);
            const data={orderId:recordId,deliveryId:order.deliveryId,senderId:uid,body:text(input.body,'Message',500)};
            await notification(peer,recordId,'New delivery message.',tx,'orders');
            return create('delivery_messages',rowId,data,read(uid,peer),tx);
          });
        }
        break;
      }
      case 'deliveryRoute': {
        const row = await get('orders', id(input.recordId));
        requireValue(row.status === 'out_for_delivery' && [row.ownerId,row.customerId,row.deliveryId].includes(uid), 'Active delivery required.',403);
        const current = await optional('live_locations', row.$id);
        requireValue(current, 'Waiting for a current courier position.', 409);
        const origin = process.env.TOWNTAP_ROUTING_ORIGIN;
        requireValue(/^https:\/\/[a-z0-9.-]+$/.test(origin ?? ''), 'Routing is unavailable.',503);
        requireValue(Date.now()-Date.parse(current.recordedAt)<90000 &&
          [current.longitude,current.latitude,row.deliveryLongitude,row.deliveryLatitude].every(Number.isFinite), 'Waiting for current coordinates.',409);
        await limitRequests('routing',4);
        // The deployment operator supplies a trusted OSRM instance. Never accept arbitrary destinations or hosts.
        const points = [current.longitude,current.latitude].join(',')+';'+[row.deliveryLongitude,row.deliveryLatitude].join(',');
        const response = await fetch(origin+'/route/v1/driving/'+points+'?overview=simplified&geometries=geojson&steps=true',{redirect:'error',signal:AbortSignal.timeout(6000)});
        requireValue(response.ok,'No route available.',503);
        const route=(await response.json()).routes?.[0];
        const path = route?.geometry?.coordinates;
        requireValue(Number.isFinite(route?.distance) && route.distance >= 0 && Number.isFinite(route?.duration) && route.duration >= 0 &&
          Array.isArray(path) && path.length >= 2 && path.length <= 1800 && path.every(point =>
            Array.isArray(point) && point.length === 2 && point.every(Number.isFinite) &&
            Math.abs(point[0]) <= 180 && Math.abs(point[1]) <= 85.05112878), 'No route available.', 503);
        result={...(uid===row.deliveryId?{steps:drivingSteps(route)}:{}),points:route.geometry.coordinates, distance:route.distance, seconds:route.duration, recordedAt:current.recordedAt};
        break;
      }
      case 'stopLocation':
      case 'sendLocation': {
        if (input.action === 'stopLocation') {
          result = await transaction(async tx => {
            const row = await get('orders', id(input.recordId), tx);
            requireValue(row.deliveryId === uid && row.status === 'out_for_delivery', 'Active assignment required.', 403);
            await guardRecord(row, tx);
            await update('orders', row.$id, { version: ID.unique(), stoppedAt: new Date().toISOString() }, tx);
            if (await optional('live_locations', row.$id, tx)) await remove('live_locations', row.$id, tx);
            return true;
          });
          break;
        }
        const captured = integer(Math.floor(input.capturedAt), 'GPS timestamp', Date.now() - 90000, Date.now() + 5000);
        requireValue(typeof input.latitude === 'number' && Math.abs(input.latitude) <= 90 && typeof input.longitude === 'number' && Math.abs(input.longitude) <= 180, 'Invalid coordinates.');
        result = await transaction(async tx => {
          const row = await get('orders', id(input.recordId), tx);
          requireValue(row.status === 'out_for_delivery' && row.deliveryId === uid, 'Active delivery assignment required.', 403);
          const { role } = await businessAccess(row.businessId, tx);
          requireValue(role === 'delivery', 'Delivery access required.', 403);
          const last = await optional('live_locations', row.$id, tx);
          requireValue((!row.stoppedAt || captured > Date.parse(row.stoppedAt)) &&
            (!last?.capturedAt || captured > Date.parse(last.capturedAt)), 'Stale position.', 409);
          requireValue(!last || Date.now() - Date.parse(last.recordedAt) >= 10000, 'Wait before sending another location.', 429);
          const data = { orderId: row.$id, capturedAt: new Date(captured).toISOString(),
            accuracy: Number.isFinite(input.accuracy) && input.accuracy >= 0 ? input.accuracy : null, latitude: input.latitude, longitude: input.longitude, recordedAt: new Date().toISOString() };
          await guardRecord(row, tx);
          await update('orders', row.$id, { version: ID.unique() }, tx);
          return db.upsertRow({ ...keyFor('live_locations', row.$id, tx), data, permissions: read(row.customerId, row.ownerId, uid) });
        });
        break;
      }
      case 'readAllNotifications': {
        result=await transaction(async tx=>{
          const unread=[Query.equal('userId',uid),Query.equal('read',false),Query.orderAsc('$id'),Query.limit(41)];
          const page=await db.listRows({databaseId,tableId:'notifications',queries:unread,total:false,transactionId:tx});
          for(const row of page.rows.slice(0,40))await update('notifications',row.$id,{read:true},tx);
          return {more:page.rows.length>40};
        });
        break;
      }
      case 'savePushPreferences': {
        const data={userId:uid};
        for(const key of ['messages','purchases','support','business']){
          requireValue(typeof input[key]==='boolean','Choose notification categories.');
          data[key]=input[key];
        }
        for(const key of ['security','promotions']){
          if(input[key]===undefined)continue;
          requireValue(typeof input[key]==='boolean','Choose notification categories.');
          data[key]=input[key];
        }
        result=await db.upsertRow({...keyFor('push_preferences',uid),permissions:read(uid),data});
        break;
      }
      case 'readNotification': {
        const row = await get('notifications', id(input.recordId));
        requireValue(row.userId === uid, 'Notification access denied.', 403);
        result = await update('notifications', row.$id, { read: true });
        break;
      }
      case 'review': {
        const table = recordTable();
        const row = await get(table, id(input.recordId));
        requireValue(row.customerId === uid && row.ownerId !== uid && row.status === 'completed', 'Complete a purchase to leave a review.', 403);
        result=await transaction(async tx=>{
          const review=await create('reviews', row.$id, { businessId: row.businessId, rating: integer(input.rating, 'Rating', 1, 5), body: text(input.body, 'Review', 1000) }, [],tx);
          await notification(row.ownerId,row.$id,'New verified business review.',tx,table);
          return review;
        });
        break;
      }
      default:
        result = await release({ server, teamEvent, history, allowMessage, input, uid, db, databaseId, admin, idempotent:once, transaction, get, optional,
          create, update, remove, keyFor, read, permissions, businessAccess, manage, guardRecord, notification, notifyBusiness, touchAvailability });
    }
    return res.json({ data: result });
  } catch (cause) {
    if (cause instanceof RequestError) return res.json({ error: cause.message }, cause.code);
    if (cause.code === 401) return res.json({ error: 'Sign in to continue.' }, 401);
    if (cause.code === 404) return res.json({ error: 'Record unavailable.' }, 404);
    if (cause.code === 409) return res.json({ error: 'A conflicting change was made. Refresh and try again.' }, 409);
    error(`Marketplace request failed (${cause.type || cause.name || 'unknown'}).`);
    return res.json({ error: 'TownTap could not complete the request.' }, 500);
  }
}
