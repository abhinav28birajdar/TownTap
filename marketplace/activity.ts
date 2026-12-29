export type Activity = {
  $id:string; $createdAt:string; status:string; startAt?:string; priceMinor?:number; totalMinor?:number;
  cashReceivedAt?:string; name:string; staffId?:string; customerId?:string;
};
export const localDay=(stamp:string|number)=>new Date((typeof stamp==='number'?stamp:Date.parse(stamp))+330*60000).toISOString().slice(0,10);
export const buckets:Record<string,string[]>={
  Pending:['pending'],Upcoming:['pending','confirmed'],Confirmed:['confirmed'],
  Active:['in_progress','preparing','ready','out_for_delivery'],Completed:['completed'],
  Cancelled:['cancelled','rejected','returned','no_show'],Exceptions:['delivery_failed','no_show','returned'],
};
export function matches(row:Activity,key:string,now=Date.now()){
  if(key==='All')return true;
  if(key==='Received')return Boolean(row.cashReceivedAt);
  if(key==='Outstanding')return row.status==='completed'&&!row.cashReceivedAt;
  if(key==='Upcoming' && row.startAt && Date.parse(row.startAt)<=now)return false;
  return Boolean(buckets[key]?.includes(row.status));
}
export function schedule<T extends Activity>(rows:T[],day:string,days:number){
  const start=Date.parse(day+'T00:00:00+05:30');
  return rows.filter(r=>r.startAt&&Date.parse(r.startAt)>=start&&Date.parse(r.startAt)<start+days*86400000)
    .sort((a,b)=>Date.parse(a.startAt!)-Date.parse(b.startAt!));
}
export function report<T extends Activity>(rows:T[],today:string,span:number) {
  const end=Date.parse(today+'T00:00:00+05:30')+86400000;
  const during=(stamp:string)=>Date.parse(stamp)>=end-span*86400000&&Date.parse(stamp)<end;
  const receipts=rows.filter(row=>row.cashReceivedAt&&during(row.cashReceivedAt));
  const requests=rows.filter(r=>during(r.$createdAt));
  const done=requests.filter(r=>r.status==='completed');
  const totals=new Map<string,number>();
  for(const row of done)totals.set(row.name,(totals.get(row.name)??0)+1);
  return {requests:requests.length,completed:done.length,receipts,amount:receipts.reduce((sum,r)=>sum+(r.totalMinor??r.priceMinor??0),0),
    popular:[...totals].sort((a,b)=>b[1]-a[1])};
}
function cell(value:string) {
  const safe=/^[\s]*[=+@-]/.test(value)?"'"+value:value;
  return '"'+safe.replace(/"/g,'""')+'"';
}
export function csv(rows:Activity[]){
  return ['Record,Listing,Received,Paise',...rows.map(r=>[r.$id,r.name,r.cashReceivedAt??'',String(r.totalMinor??r.priceMinor??0)].map(cell).join(','))].join('\r\n');
}
export type RefundEntry = {$id:string;recordId:string;amountMinor:number;repaidAt?:string;receivedAt?:string;status:string};
export type CourierEntry = {$id:string;orderId:string;feeMinor:number;paidAt?:string;stage:string};
export function ledger(rows:Activity[],refunds:RefundEntry[],couriers:CourierEntry[],today:string,span:number){
  const end=Date.parse(today+'T00:00:00+05:30')+86400000;
  const during=(at?:string)=>!!at&&Date.parse(at)>=end-span*86400000&&Date.parse(at)<end;
  const distinct=<T extends {$id:string}>(data:T[])=>[...new Map(data.map(r=>[r.$id,r])).values()];
  const sales=distinct(rows).filter(r=>during(r.cashReceivedAt)).map(r=>({id:r.$id,kind:'Receipt',at:r.cashReceivedAt!,amount:r.totalMinor??r.priceMinor??0}));
  const returned=distinct(refunds).filter(r=>r.status==='approved'&&during(r.receivedAt)).map(r=>({id:r.recordId,kind:'Cash refund',at:r.receivedAt!,amount:-r.amountMinor}));
  const paid=distinct(couriers).filter(r=>r.stage==='completed'&&during(r.paidAt)).map(r=>({id:r.orderId,kind:'Courier payout',at:r.paidAt!,amount:-r.feeMinor}));
  const events=[...sales,...returned,...paid].sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
  const total=(data:typeof events)=>data.reduce((sum,item)=>sum+item.amount,0);
  return {events,net:total(events),gross:total(sales),refunded:Math.abs(total(returned)),fees:Math.abs(total(paid)),
    pending:distinct(refunds).filter(r=>r.status==='approved'&&!r.receivedAt).reduce((sum,r)=>sum+r.amountMinor,0)};
}
export function ledgerCSV(events:ReturnType<typeof ledger>['events']){
  return ['Record,Event,Time UTC,Signed paise',...events.map(e=>[cell(e.id),cell(e.kind),cell(new Date(e.at).toISOString()),String(e.amount)].join(','))].join('\r\n');
}
export function balanceMovements(stock:number,changes:{$id:string;delta:number}[]){
  const delta=[...new Map(changes.map(c=>[c.$id,c.delta])).values()].reduce((a,b)=>a+b,0);
  return {delta,unexplained:stock-delta};
}
