import { useState } from 'react';
import { Share, View } from 'react-native';
import { type Business, type MarketRecord, type Membership, type RecordKind, type Row } from './backend';
import { Choice, Line, Strip } from './elements';
import { useManagedRecords, useRows } from './realtime';
import { Query } from './sdk';
import { Button, Card, Copy, Field, price, Rows, styles, Subtitle, Title, useAction } from './ui';
import { clockTime as clock, parseHours, parseHolidays } from './catalog';
import { csv, localDay, matches, report, schedule } from './activity';

const days=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
function minutes(s:string) {
  if(!/^([01]\d|2[0-3]):(00|15|30|45)$/.test(s))throw new Error('Use HH:MM in 15-minute increments.');
  return Number(s.slice(0,2))*60+Number(s.slice(3));
}
export function Availability({business:b}:{business:Business}) {
  const [hours,setHours]=useState<(number[]|null)[]>(()=>parseHours(b.hours)??days.map(()=>null));
  const [start,setStart]=useState('');
  const [end,setEnd]=useState('');
  const [from,setFrom]=useState(b.breakStart!=null?clock(b.breakStart):'');
  const [to,setTo]=useState(b.breakEnd!=null?clock(b.breakEnd):'');
  const [area,setArea]=useState(b.area??'');
  const [fee,deliveryFee]=useState(String(b.deliveryFeeMinor??0));
  const [radius,setRadius]=useState(String(b.radius??10));
  const [years,setYears]=useState(String(b.experience??0));
  const [type,setType]=useState(b.businessType??'');
  const [visit,setVisit]=useState(b.visit??'store');
  const [pickup,setPickup]=useState(b.pickupOnly??false);
  const [online,setOnline]=useState(b.accepting!==false);
  const [holidays,setHolidays]=useState(()=>parseHolidays(b.holidays)?.join(', ')??b.holidays??'');
  const a=useAction();
  const save=async()=>{
    const details=await a.run(async()=>{
      if(!parseHours(JSON.stringify(hours)))throw new Error('Set at least one working day with different opening and closing times.');
      const values:Record<string,number>={};
      if (from||to) { values.breakStart=minutes(from); values.breakEnd=minutes(to); }
      return values;
    });
    if(details)await a.send('storePreferences',{businessId:b.$id,area,businessType:type,experience:Number(years),visit,radius:Number(radius),deliveryFeeMinor:Number(fee),
      hours:JSON.stringify(hours),holidays,accepting:online,pickupOnly:pickup,...details},'Business settings saved.');
  };
  return <><Card><Title>Availability</Title><Choice selected={online} choose={()=>setOnline(!online)} label={online?'Accepting requests':'New requests paused'}/>
    {!!b.hours&&!parseHours(b.hours)&&<Copy>The saved hours could not be read. Enter the weekly hours again.</Copy>}
    <Subtitle>Working hours · IST</Subtitle><Copy>Set a range, then tap a day to apply it. Tap a scheduled day to close it first.</Copy>
    <Field label="Open (HH:MM)" value={start} onChangeText={setStart}/><Field label="Close (HH:MM)" value={end} onChangeText={setEnd}/>
    <View style={styles.row}>{days.map((d,i)=><Choice key={d} label={d+' · '+(hours[i]?.map(clock).join('–')??'Closed')} selected={Boolean(hours[i])} choose={()=>void a.run(async()=>{
      const range=hours[i]?null:[minutes(start),minutes(end)];
      if(range&&range[0]===range[1])throw new Error('Opening and closing times must be different.');
      setHours(hours.map((h,j)=>j===i?range:h));
    })}/>)}</View>
    <Field label="Break start (HH:MM)" value={from} onChangeText={setFrom}/><Field label="Break end (HH:MM)" value={to} onChangeText={setTo}/>
    <Field label="Holidays and time off (YYYY-MM-DD, comma separated)" multiline value={holidays} onChangeText={setHolidays}/>
  </Card><Card><Subtitle>Service coverage</Subtitle>
    <Field label="Business type" value={type} onChangeText={setType} maxLength={64}/>
    <Field label="Years of experience" value={years} onChangeText={setYears} keyboardType="number-pad"/>
    <Field label="City and service area" maxLength={120} value={area} onChangeText={setArea}/>
    {!pickup&&<Field label="Delivery fee in paise" value={fee} keyboardType="number-pad" onChangeText={deliveryFee}/>}
    <Field label="Coverage in km" value={radius} onChangeText={setRadius} keyboardType="number-pad"/>
    <Strip>{['store','home','both'].map(v=><Choice key={v} selected={visit===v} label={v==='home'?'Home visits':v==='store'?'In store':'Both'} choose={()=>setVisit(v)}/>)}</Strip>
    <Choice selected={pickup} label={pickup?'Pickup only':'Pickup and delivery'} choose={()=>setPickup(!pickup)}/>
    <Copy>Offline collection only. Existing confirmed visits are unchanged.</Copy>
    <Button label="Save business settings" disabled={a.busy||!hours.some(Boolean)||!radius.trim()} onPress={()=>void save()}/>{a.feedback}
  </Card></>;
}

export function Shift({member}:{member:Membership}){
  const filter=Query.equal('userId',member.userId);
  const active=useRows<Row & {businessId:string}>('active_shifts',[filter],true,filter);
  const rows=useRows<Row & {startAt:string;endAt?:string}>('shift_records',[filter,Query.equal('businessId',member.businessId)],true,filter);
  const current=active.data?.pages[0]?.rows[0];
  const [history,set]=useState(false);
  const a=useAction();
  return <><Subtitle>{member.role} · {member.businessId}</Subtitle>
    {current&&current.businessId!==member.businessId?<Copy>End the shift at your other business first.</Copy>:
      <Button label={current?'End shift':'Start shift'} disabled={a.busy||!active.isSuccess} onPress={()=>void a.send(current?'endShift':'startShift',{businessId:member.businessId})}/>}
    {active.isError&&<Button secondary label="Retry shift status" onPress={()=>void active.refetch()}/>}
    <Button secondary label={history?'Hide shifts':'Shift history'} onPress={()=>set(!history)}/>
    {history&&<Rows query={rows} empty="No recorded shifts." render={r=><Copy>{new Date(r.startAt).toLocaleString()} · {r.endAt?new Date(r.endAt).toLocaleString():'On shift'}</Copy>}/>}
    {a.feedback}</>;
}
type Open=(row:MarketRecord,kind:RecordKind,managed:boolean)=>void;
export function BusinessReport({businessId,mode,open}:{businessId:string;mode:string;open:Open}){
  const appointments=useManagedRecords(businessId,'bookings');
  const orders=useManagedRecords(businessId,'orders');
  const [day,setDay]=useState(localDay(Date.now()));
  const [span,setSpan]=useState(7);
  const [query,setQuery]=useState('');
  const a=useAction();
  const bookings=appointments.data?.pages.flatMap(p=>p.rows)??[];
  const all=[...bookings,...(orders.data?.pages.flatMap(p=>p.rows)??[])];
  const info=report(all,localDay(Date.now()),span);
  const workers=[...new Set(all.map(r=>r.staffId).filter(Boolean))];
  const filter=mode==='Schedule'?schedule(bookings,day,span):mode==='Customers'?all.filter(r=>r.customerId?.toLowerCase().includes(query.trim().toLowerCase())):info.receipts;
  return <><Title>{mode}</Title>
    {appointments.isError||orders.isError?<Button label="Retry report" onPress={()=>{void appointments.refetch();void orders.refetch();}}/>:
      appointments.isPending||orders.isPending?<Copy>Loading records…</Copy>:<>
      {mode==='Schedule'&&<Field label="Starting date (YYYY-MM-DD)" value={day} onChangeText={setDay}/>}
      {mode==='Customers'?<Field label="Search by customer account ID" value={query} onChangeText={setQuery}/>:<Strip>{[1,7,30].map((n,i)=>
        <Choice key={n} label={['Day','Week','30 days'][i]} selected={n===span} choose={()=>setSpan(n)}/>)}</Strip>}
      {(appointments.hasNextPage||orders.hasNextPage)&&<Copy>Figures cover loaded records only. Load all pages before exporting.</Copy>}
      {mode==='Earnings'&&<Card>
        <Subtitle>Cash received · {price(info.amount)}</Subtitle><Copy>Gross recorded receipts in the last {span} days, before cash refunds.</Copy>
        <Copy>{info.completed} completed of {info.requests} requests created in the period</Copy>
        <Subtitle>Popular offerings</Subtitle>{info.popular.map(([name,n])=><Copy key={name}>{name} · {n} completed</Copy>)}
        {workers.length>0&&<Subtitle>Team completions · all loaded records</Subtitle>}
        {workers.map(id=><Copy key={id}>{id} · {all.filter(row=>row.staffId===id&&matches(row,'Completed')).length}</Copy>)}
        <Button label="Share receipts CSV" disabled={!info.receipts.length||appointments.hasNextPage||orders.hasNextPage} onPress={()=>void a.run(()=>Share.share({message:csv(info.receipts)}))}/>{a.feedback}</Card>}
      {!filter.length && <Copy>No matching records.</Copy>}
      {filter.map(r=><Line key={r.$id} label={r.name} icon={r.startAt?'calendar-outline':'bag-outline'}
        hint={[mode==='Customers'?r.customerId:undefined,r.startAt?new Date(r.startAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST':undefined,r.status,price(r.totalMinor??r.priceMinor??0)].filter(Boolean).join(' · ')}
        onPress={()=>open(r,r.startAt?'bookings':'orders',true)}/>)}
      {appointments.hasNextPage&&<Button label="More bookings" onPress={()=>void appointments.fetchNextPage()}/>}
      {orders.hasNextPage&&<Button label="More orders" onPress={()=>void orders.fetchNextPage()}/>}
    </>}</>;
}
