import {ID, Permission, Query, Role} from 'node-appwrite';
import {stableId} from './domain.mjs';
import {notificationCategory, pushEnabled, pushQueueDestination} from './push.mjs';

export function notificationSender(db,databaseId) {
  return async function notification(userId,recordId,body,transactionId,kind,messageId,channel) {
    const options={databaseId,transactionId};
    const destination=pushQueueDestination(kind,recordId,messageId);
    const preference=()=>db.getRow({...options,tableId:'push_preferences',rowId:userId})
      .catch(error=>{if(error.code!==404)throw error;return null;});
    const promotion=channel==='promotions';
    if(promotion && (await preference())?.promotions!==true)return null;
    const notice=await db.createRow({...options,tableId:'notifications',rowId:ID.unique(),
      data:{userId,recordId,body,read:false,...destination},permissions:[Permission.read(Role.user(userId))]});
    if(!pushEnabled())return notice;
    const category=promotion?'promotions':body.startsWith('Security ·')?'security':undefined;
    if(!promotion && (await preference())?.[notificationCategory({kind,messageId,category})]===false)return notice;
    const devices=await db.listRows({...options,tableId:'push_devices',total:false,queries:[Query.equal('userId',userId),Query.limit(10)]});
    for (const device of devices.rows) {
      await db.createRow({...options,tableId:'push_queue',rowId:stableId(notice.$id,device.$id),permissions:[],
        data:{userId,deviceId:device.$id,...destination,...(promotion?{recordId}:{}),...(category?{category}:{}),state:'send',attempts:0,nextAt:new Date().toISOString()}});
    }
    return notice;
  };
}

// Keep each transaction bounded even if every customer has ten push devices.
// A watch is consumed in the same transaction as its notification and push jobs.
export async function sendStockBatch(db,databaseId,product,transactionId,queued=false) {
  const productId=product.$id;
  const common={databaseId,transactionId};
  const key={...common,tableId:'restock_batches',rowId:productId};
  const limit=pushEnabled()?3:20;
  const watchers=product.active && !product.removed && product.stock>0
    ?(await db.listRows({...common,tableId:'stock_watches',total:false,
      queries:[Query.equal('productId',productId),Query.orderAsc('$createdAt'),Query.limit(limit+1)]})).rows:[];
  const notify=notificationSender(db,databaseId);
  for(const watcher of watchers.slice(0,limit)){
    await notify(watcher.userId,productId,product.name+' is back in stock.',transactionId);
    await db.deleteRow({...common,tableId:'stock_watches',rowId:watcher.$id});
  }
  if(watchers.length>limit)await db.upsertRow({...key,data:{productId},permissions:[]});
  else if(queued)await db.deleteRow(key);
  return Math.min(limit,watchers.length);
}

export async function drainStock(db,databaseId) {
  const jobs=await db.listRows({databaseId,tableId:'restock_batches',total:false,queries:[Query.orderAsc('$updatedAt'),Query.limit(3)]});
  let count=0;
  for(const job of jobs.rows) {
    const { $id:transactionId }=await db.createTransaction({ttl:60});
    try {
      const item=await db.getRow({databaseId,tableId:'products',rowId:job.productId,transactionId})
        .catch(error=>{if(error.code!==404)throw error;return {$id:job.productId,active:false};});
      const alerts=await sendStockBatch(db,databaseId,item,transactionId,true);
      await db.updateTransaction({transactionId,commit:true});
      count+=alerts;
    } catch(error) {
      await db.updateTransaction({transactionId,rollback:true}).catch(()=>{});
      if(![404,409].includes(error.code))throw error;
    }
  }
  return count;
}

// Fan out each new coupon to followers who opted in. A short transaction commits
// the cursor with its notices. Deleted favorites do not invalidate the cursor.
export async function drainOffers(db,databaseId) {
  const jobs=await db.listRows({databaseId,tableId:'offer_batches',total:false,
    queries:[Query.orderAsc('$updatedAt'),Query.limit(1)]});
  if (!jobs.rows.length) return 0;
  const rowId=jobs.rows[0].$id;
  const {$id:transactionId}=await db.createTransaction({ttl:60});
  const common={databaseId,transactionId};
  const key={...common,tableId:'offer_batches',rowId};
  const notify=notificationSender(db,databaseId);
  try {
    const job=await db.getRow(key);
    const coupon=await db.getRow({...common,tableId:'coupons',rowId}).catch(err=>{
      if(err.code!==404)throw err;
      return null;
    });
    let delivered=0;
    let last;
    if(coupon?.enabled && coupon.businessId===job.businessId && Date.parse(coupon.expiresAt)>Date.now()){
      const size=pushEnabled()?3:15;
      const {rows}=await db.listRows({...common,tableId:'favorites',total:false,queries:[
        Query.equal('businessId',job.businessId),Query.orderAsc('$id'),
        ...(job.after?[Query.greaterThan('$id',job.after)]:[]),Query.limit(size+1)
      ]});
      for(const saved of rows.slice(0,size)){
        if(Date.parse(saved.$createdAt)>Date.parse(job.$createdAt))continue;
        const text='New coupon · '+saved.name+' · '+coupon.code+' · See Offers for details.';
        if(await notify(saved.userId,rowId,text.slice(0,200),transactionId,undefined,undefined,'promotions'))delivered++;
      }
      if(rows.length>size)last=rows[size-1].$id;
    }
    if(last)await db.updateRow({...key,data:{after:last}});
    else await db.deleteRow(key);
    await db.updateTransaction({transactionId,commit:true});
    return delivered;
  } catch(error) {
    await db.updateTransaction({transactionId,rollback:true}).catch(()=>{});
    if([404,409].includes(error.code))return 0;
    throw error;
  }
}
