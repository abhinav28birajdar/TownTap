import { createHash } from 'node:crypto';

export class RequestError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

export const stableId = (...parts) => createHash('sha256')
  .update(JSON.stringify(parts)).digest('hex').slice(0, 36);

export function requireValue(condition, message, code = 400) {
  if (!condition) throw new RequestError(code, message);
}

export function text(value, label, max, min = 1) {
  requireValue(typeof value === 'string', `Enter ${label}.`);
  const clean = value.trim();
  requireValue(clean.length >= min && clean.length <= max, `${label} must be between ${min} and ${max} characters.`);
  return clean;
}

export function integer(value, label, min, max) {
  requireValue(Number.isSafeInteger(value) && value >= min && value <= max, `${label} must be an integer between ${min} and ${max}.`);
  return value;
}

export function id(value) {
  requireValue(typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/.test(value), 'Invalid record ID.');
  return value;
}

// Resolve the record from the authenticated grant. No client-supplied audience or file ACL.
export async function photoAudience(get,kind,recordId,uid) {
  id(recordId);
  if(recordId===stableId('business',uid)){
    if(kind==='document')return {users:[uid],operator:true};
    if(['draftLogo','draftCover','draftGallery'].includes(kind))return {users:[uid]};
  }
  if(['logo','cover','gallery','services','products','document'].includes(kind)){
    const shopId=['services','products'].includes(kind)?(await get(kind,recordId)).businessId:recordId;
    const shop=await get('business_private',shopId);
    requireValue(shop.ownerId===uid,'Only the owner can change shop photos.',403);
    if(kind==='document')return {users:[uid],operator:true};
    requireValue(shop.status==='approved','Shop approval required.',403);
    return {published:true};
  }
  if(kind==='review'){
    const record=await get('feedback_owners',recordId);
    requireValue(record.userId===uid&&record.kind!=='delivery','Only the reviewer can add public photos.',403);
    return {published:true};
  }
  if(kind==='courierDoc'){
    const member=await get('business_members',recordId);
    requireValue(member.role==='delivery'&&member.userId===uid&&!['pending','approved'].includes(member.verification),'Courier document locked.',403);
    const shop=await get('business_private',member.businessId);
    return {users:[uid,shop.ownerId]};
  }
  if(kind==='ticket'){
    const ticket=await get('support_tickets',recordId);
    requireValue(ticket.userId===uid&&ticket.status==='open','Open support ticket required.',403);
    return {users:[uid],operator:true};
  }
  if(kind==='reference'||kind==='proof'){
    const data=await get(kind==='proof'?'orders':'bookings',recordId);
    const allowed=kind==='proof'?data.deliveryId===uid&&data.status==='out_for_delivery':
      data.customerId===uid&&['pending','confirmed'].includes(data.status);
    requireValue(allowed,'This assignment is unavailable.',403);
    return {users:[data.customerId,data.ownerId]};
  }
  throw new RequestError(400,'Unsupported photo category.');
}

export function locationFields(latitude, longitude) {
  if (latitude == null && longitude == null) return { latitude: null, longitude: null };
  requireValue(Number.isFinite(latitude) && Number.isFinite(longitude) &&
    Math.abs(latitude) <= 85.05112878 && Math.abs(longitude) <= 180, 'Choose a valid map pin.');
  return { latitude, longitude };
}

export function storefrontFields(input) {
  return {
    ...locationFields(input.latitude, input.longitude),
    area: text(input.area ?? '', 'Business address', 120, 0),
    radius: input.radius == null ? null : integer(input.radius, 'Coverage in km', 1, 500),
    pickupOnly: input.pickupOnly === true,
  };
}

export function deliveryFields(input, business, shop) {
  if (input.paymentMethod !== 'cash_on_delivery') return {};
  const {latitude,longitude}=locationFields(input.deliveryLatitude,input.deliveryLongitude);
  if (business.radius) {
    requireValue(Number.isFinite(shop?.latitude) && Number.isFinite(shop?.longitude),
      'This shop needs a map pin to verify delivery coverage. Choose pickup.', 409);
    requireValue(latitude != null, 'Pin your delivery address to check coverage.');
    const rad = Math.PI/180;
    const chord = Math.sin((shop.latitude-latitude)*rad/2)**2 +
      Math.cos(latitude*rad)*Math.cos(shop.latitude*rad)*Math.sin((shop.longitude-longitude)*rad/2)**2;
    requireValue(12742*Math.asin(Math.sqrt(Math.min(1,chord)))<=business.radius,'Outside delivery coverage. Choose pickup or another address.',409);
  }
  return {deliveryLatitude:latitude, deliveryLongitude:longitude};
}

export function orderLines(input) {
  let lines = [{ productId: input.productId, quantity: input.quantity }];
  if (input.items != null) {
    try { lines = JSON.parse(input.items); } catch { throw new RequestError(400, 'Invalid cart.'); }
  }
  requireValue(Array.isArray(lines) && lines.length > 0 && lines.length <= 12, 'Select up to 12 different products.');
  const seen = new Set();
  return lines.map(line => {
    const productId = id(line?.productId);
    requireValue(!seen.has(productId), 'Duplicate product in cart.');
    seen.add(productId);
    return { productId, quantity: integer(line.quantity, 'Quantity', 1, 100) };
  });
}

export const slotMillis = 15 * 60 * 1000;

export function segmentTimes(start, duration) {
  return Array.from({ length: duration / 15 }, (_, i) => new Date(start + i * slotMillis).toISOString());
}

export function slotTimes(startAt, duration, now = Date.now()) {
  requireValue(typeof startAt === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(startAt), 'Select a valid appointment time.');
  const start = Date.parse(startAt);
  requireValue(Number.isFinite(start) && new Date(start).toISOString() === startAt && start % slotMillis === 0, 'Select a 15-minute boundary.');
  requireValue(start > now && start <= now + 90 * 24 * 60 * 60 * 1000, 'Select a future appointment within 90 days.');
  integer(duration, 'Duration', 15, 720);
  requireValue(duration % 15 === 0, 'Duration must be in 15-minute increments.');
  return segmentTimes(start, duration);
}

export function slotId(businessId, time) {
  return stableId('slot', businessId, time);
}

export function conversationPeer(row, uid) {
  requireValue(uid === row.customerId || uid === row.ownerId, 'This conversation is private.', 403);
  return uid === row.customerId ? row.ownerId : row.customerId;
}

export function canReadMessage(row, message, uid, revision) {
  const peer = conversationPeer(row, uid);
  requireValue(message.threadId === row.$id && message.senderId === peer && uid !== peer, 'Only the recipient can acknowledge a message.', 403);
  if (message.readAt) return false;
  requireValue(revision === message.$updatedAt, 'The message changed. Refresh before marking it read.', 409);
  return true;
}

export function refundAmount(row, uid) {
  requireValue(row.customerId === uid, 'Only the purchaser can request a refund.', 403);
  requireValue(row.cashReceivedAt && row.status === 'completed', 'A confirmed cash receipt is required.', 409);
  return integer(row.totalMinor ?? row.priceMinor, 'Refund amount', 1, 2147483647);
}

export function refundDecision(status, next) {
  requireValue(['approved', 'declined'].includes(next), 'Choose a refund decision.');
  requireValue(status === 'requested' || status === next, 'The request already has a decision.', 409);
  return next;
}

export function canAcknowledgeCash(row, role, uid) {
  if (row.status !== 'completed' || uid === row.customerId) return false;
  if (!['cash_on_service', 'pay_at_store', 'cash_on_delivery'].includes(row.paymentMethod)) return false;
  return ['owner', 'manager', 'staff'].includes(role) ||
    (role === 'delivery' && row.paymentMethod === 'cash_on_delivery' && row.deliveryId === uid);
}

export function canTransition(kind, current, next, actor, deliveryRequired = false) {
  if (actor === 'customer') return next === 'cancelled' && (current === 'pending' || (kind === 'bookings' && current === 'confirmed'));
  if (actor === 'delivery') return kind === 'orders' && current === 'out_for_delivery' && ['completed', 'delivery_failed'].includes(next);
  if (actor !== 'business') return false;
  if (current === 'pending') return ['confirmed', 'rejected', 'cancelled'].includes(next);
  if (kind === 'bookings') {
    if (current === 'confirmed') return ['in_progress', 'no_show', 'cancelled'].includes(next);
    return current === 'in_progress' && next === 'completed';
  }
  if (kind !== 'orders') return false;
  if (current === 'confirmed') return ['preparing', 'cancelled'].includes(next);
  if (current === 'preparing') return next === 'ready';
  if (current === 'delivery_failed') return next === 'returned';
  return current === 'ready' && next === (deliveryRequired ? 'out_for_delivery' : 'completed');
}

// Least-privilege responses for workers without continuing row-level access.
// Never echo the Appwrite ACL, buyer identity, contact details or address after handoff.
export function assignmentSummary(record, role) {
  if (role !== 'staff' && role !== 'delivery') return record;
  const fields = ['$id', '$createdAt', '$updatedAt', 'businessId', 'status', 'name', 'version',
    'paymentMethod', 'handoffRequired', 'quantity', 'priceMinor', 'totalMinor', 'startAt', 'cashReceivedAt'];
  if (role === 'staff') fields.push('staffId', 'durationMinutes', 'items', 'timeZone');
  return Object.fromEntries(fields.filter(key => Object.hasOwn(record, key)).map(key => [key, record[key]]));
}
