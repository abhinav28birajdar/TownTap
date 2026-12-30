import { Platform, Share } from 'react-native';
import { account, execute, databaseId, tables } from './backend';
import { Query } from './sdk';

const sections = [
  ['push_preferences','userId',['messages','purchases','support','business']],
  ['addresses', 'userId', ['label','address','landmark','latitude','longitude']],
  ['account_blocks', 'userId', ['peerId','threadId']],
  ['conversation_settings', 'userId', ['threadId','archived']],
  ['saved_items', 'userId', ['kind','name','businessId','itemId']],
  ['ticket_replies', 'authorId', ['ticketId','body']],
  ['shift_records', 'userId', ['businessId','startAt','endAt']],
  ['quotes', 'customerId', ['businessId','serviceId','description','amountMinor','status']],
  ['coupon_claims', 'userId', ['couponId','orderId']],
  ['bookings', 'customerId', ['businessId', 'name', 'startAt', 'durationMinutes', 'status', 'priceMinor', 'paymentMethod','visit','address','instructions']],
  ['orders', 'customerId', ['businessId', 'name', 'quantity', 'items', 'totalMinor', 'status', 'deliveryAddress', 'paymentMethod','discountMinor','coupon']],
  ['support_tickets', 'userId', ['subject', 'detail', 'status', 'response']],
  ['refund_requests', 'customerId', ['recordId', 'kind', 'businessId', 'amountMinor', 'reason', 'status', 'decisionNote']],
  ['favorites', 'userId', ['businessId', 'name']],
  ['notifications', 'userId', ['recordId', 'body', 'read']],
  ['messages', 'senderId', ['threadId', 'body']],
  ['business_members', 'userId', ['businessId', 'role']],
  ['business_private', 'ownerId', ['name','contact','acceptedAt', 'description', 'categoryId', 'status', 'decisionReason', 'hours']],
  ['business_drafts', 'ownerId', ['name', 'description', 'categoryId', 'hours']],
  ['booking_holds', 'customerId', ['businessId', 'serviceId', 'status', 'startAt', 'expiresAt']],
] as const;

const workflowSections=[
  ['dispatches','driverId',['businessId','ownerId','orderId','stage','feeMinor','reason','name','version','settlement','paidAt','cashMinor','earnedAt']],
  ['feedback_owners','userId',['businessId','purchaseId','targetId','kind']],
  ['returns','customerId',['orderId','ownerId','businessId','reason','decision','stage','version']],
  ['stock_watches','userId',['productId','name']],
  ['team_notes','senderId',['recipientId','threadId','body','businessId','topic','recordId']],
  ['staff_tasks','staffId',['businessId','ownerId','description','dueAt','status','version']],
  ['privacy_requests','userId',['requestedAt','kind','status']],
  ['session_events','userId',['device','provider','started']],
  ['delivery_messages','senderId',['orderId','deliveryId','body']]
] as const;

const extraSections=[
  ['courier_applications','userId',['businessId','shopName','name','vehicle','decision','status']],
  ['team_events','actorId',['businessId','recordId','event']],
  ['inventory_movements','actorId',['businessId','delta','productId','reason','reference']],
  ['business_invites','userId',['businessId','role','businessName','expiresAt']],
] as const;
const attributes:Record<string,string[]>={
  messages:['readAt','photoId'],
  notifications:['kind','messageId'],
  privacy_requests:['ticketId'],
  push_preferences:['security','promotions'],
  business_members:['availability','workSchedule','vehicle','displayName','online','bio','workDays','startMinute','endMinute','vehicleNumber','verification','decision','restrictions'],
  bookings:['serviceId','cashReceivedAt','timeZone','policy','proposedAt','staffName','visitLatitude','visitLongitude'],
  orders:['productId','instructions','deliveryLatitude','deliveryLongitude','deliveryFeeMinor','deliverAt','deliveryStage','cashReceivedAt','policy'],
  refund_requests:['repaidAt','receivedAt'],
  business_private:['area','accepting','holidays','visit','experience','latitude','longitude','breakStart','breakEnd','radius','businessType','pickupOnly','deliveryFeeMinor'],
};
export async function exportAccountData() {
  const user = await account.get();
  const createdAt = new Date().toISOString();
  const records: Record<string, Record<string, unknown>[]> = {};
  const capabilities=await execute<{workflows?:boolean;advanced?:boolean;paymentHistory?:boolean}>('capabilities');
  const paymentSection=[['booking_payments','customerId',['businessId','amountMinor','status','paidAt','refundedMinor','reason']]] as const;
  for (const [tableId, owner, keys] of [...sections,...(capabilities.paymentHistory?paymentSection:[]),...(capabilities.workflows?workflowSections:[]),...(capabilities.advanced?extraSections:[])]) {
    const columns=[...keys,...(capabilities.advanced?attributes[tableId]??[]:[])];
    const rows: Record<string, unknown>[] = [];
    let cursor = '';
    for (;;) {
      const page = await tables.listRows({ databaseId, tableId, total: false, queries: [
        Query.equal(owner, user.$id), Query.lessThanEqual('$createdAt', createdAt),
        Query.select(['$id', '$createdAt', '$updatedAt', ...columns]), Query.orderAsc('$id'),
        Query.limit(100), ...(cursor ? [Query.cursorAfter(cursor)] : []),
      ] });
      for (const row of page.rows) {
        rows.push(Object.fromEntries(['$id', '$createdAt', '$updatedAt', ...columns].map(key => [key, row[key]])));
      }
      if (page.rows.length < 100) break;
      cursor = page.rows[page.rows.length - 1].$id;
    }
    records[tableId] = rows;
  }
  const identities=await account.listIdentities();
  records.identities=identities.identities.map(({provider,providerEmail,$createdAt})=>({provider,providerEmail,$createdAt}));
  async function related(tableId:string,ids:unknown[],keys:string[],column='$id'){
    const rows:Record<string,unknown>[]=[];
    for(let i=0;i<ids.length;i+=50){
      const batch=ids.slice(i,i+50).map(String);
      let cursor='';
      for(;;){
        const page=await tables.listRows({databaseId,tableId,total:false,queries:[
          Query.equal(column,batch),Query.orderAsc('$id'),Query.select(['$id','$createdAt',...keys]),Query.limit(100),
          ...(cursor?[Query.cursorAfter(cursor)]:[]),
        ]});
        for(const row of page.rows)rows.push(Object.fromEntries(['$id','$createdAt',...keys].map(k=>[k,row[k]])));
        if(page.rows.length<100)break;
        cursor=page.rows[page.rows.length-1].$id;
      }
    }
    records[tableId]=rows;
  }
  await related('reviews',[...records.orders,...records.bookings].map(r=>r.$id),['businessId','rating','body','reply']);
  if(capabilities.workflows){
    const ids=records.feedback_owners.map(r=>r.$id);
    await related('item_feedback',ids,['targetId','kind','rating','body','reply']);
    await related('record_photos',ids,['kind','recordId'],'recordId');
    records.record_photos=records.record_photos.filter(r=>r.kind==='review');
  }
  if((await account.get()).$id!==user.$id)throw new Error('Account changed during export. Please try again.');
  const content = JSON.stringify({ exportedAt: createdAt, profile: {
    id: user.$id, name: user.name, email: user.email, createdAt: user.$createdAt,
  }, records }, null, 2);
  const name = `TownTap-${createdAt.replace(/[:.]/g, '-')}.json`;
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return;
  }
  const fs = await import('expo-file-system/legacy');
  if (Platform.OS === 'android') {
    const directory = await fs.StorageAccessFramework.requestDirectoryPermissionsAsync();
    if (!directory.granted) return;
    const file = await fs.StorageAccessFramework.createFileAsync(directory.directoryUri, name, 'application/json');
    await fs.writeAsStringAsync(file, content);
    return;
  }
  if (!fs.cacheDirectory) throw new Error('Local file storage is unavailable.');
  const file = fs.cacheDirectory + name;
  try {
    await fs.writeAsStringAsync(file, content);
    await Share.share({ url: file });
  } finally {
    await fs.deleteAsync(file, { idempotent: true });
  }
}
