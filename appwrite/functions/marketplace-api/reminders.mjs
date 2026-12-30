import {Query} from 'node-appwrite';
import {notificationSender} from './notices.mjs';

const tableId='booking_reminders';
export async function scheduleReminder(db,databaseId,booking,transactionId,now=Date.now()){
  const ref={databaseId,tableId,rowId:booking.$id,transactionId};
  const start=Date.parse(booking.startAt);
  if(booking.status==='confirmed'&&start>now+10*60000){
    const dueAt=new Date(Math.max(now+60000,start-3600000)).toISOString();
    await db.upsertRow({...ref,data:{startAt:booking.startAt,dueAt},permissions:[]});
  }else{
    const existing=await db.getRow(ref).catch(e=>{if(e.code!==404)throw e;return null});
    if(existing)await db.deleteRow(ref);
  }
}

export async function drainReminders(db,databaseId,now=Date.now()){
  const notify=notificationSender(db,databaseId);
  const rows=await db.listRows({databaseId,tableId,total:false,queries:[
    Query.lessThanEqual('dueAt',new Date(now).toISOString()),Query.orderAsc('dueAt'),Query.limit(10),
  ]});
  for(const item of rows.rows){
    const {$id:transactionId}=await db.createTransaction({ttl:30});
    const ref={databaseId,tableId,rowId:item.$id,transactionId};
    try{
      const fresh=await db.getRow(ref);
      if(Date.parse(fresh.dueAt)<=now){
        const booking=await db.getRow({...ref,tableId:'bookings'}).catch(e=>{if(e.code!==404)throw e;return null});
        if(booking?.status==='confirmed'&&Date.parse(booking.startAt)===Date.parse(fresh.startAt)&&Date.parse(fresh.startAt)>now){
          for(const user of new Set([booking.customerId,booking.staffId||booking.ownerId])){
            await notify(user,item.$id,'Upcoming appointment. Check the time and location.',transactionId,'bookings');
          }
        }
        await db.deleteRow(ref);
      }
      await db.updateTransaction({transactionId,commit:true});
    }catch(e){
      await db.updateTransaction({transactionId,rollback:true}).catch(()=>{});
      if(![404,409].includes(e.code))throw e;
    }
  }
}
