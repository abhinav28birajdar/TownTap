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
