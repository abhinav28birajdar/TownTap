import {useSavedForm,usePendingForm} from './changes';
import { StaffHistory } from './access';
import { CourierCheck,useWorkflows } from './dispatch';
import { Query } from './sdk';
import { useRows } from './realtime';
import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { execute, type Row, type Membership, type MarketRecord } from './backend';
import { Choice, Strip } from './elements';
import { Button, Card, Copy, Field, Rows, Subtitle, price, useAction } from './ui';

export function MemberProfile({item,owner=false}:{item:Membership;owner?:boolean}){
  const a=useAction();
  const [edit,show]=useState(false);
  const [leave,ask]=useState(false);
  const [availability,set]=useState(item.availability??'');
  const [displayName,name]=useState(item.displayName??'');
  const [workSchedule,schedule]=useState(item.workSchedule??'');
  const [vehicle,drive]=useState(item.vehicle??'');
  const enhanced=useWorkflows();
  const [bio,about]=useState(item.bio??'');
  const [vehicleNumber,plate]=useState(item.vehicleNumber??'');
  const [days,setDays]=useState(item.workDays??'12345');
  const [start,startAt]=useState(clock(item.startMinute??540));
  const [end,endAt]=useState(clock(item.endMinute??1080));
  const [online,toggle]=useState(item.online!==false);
  const markSaved=useSavedForm({availability,displayName,workSchedule,vehicle,bio,vehicleNumber,days,start,end,online});
  const ref={recordId:item.$id,revision:item.$updatedAt};
  return <>
    <StaffHistory item={item}/>
    {item.displayName&&<Subtitle>{item.displayName}</Subtitle>}
    <Copy>{item.online===false?'Unavailable':'Available'}{item.vehicle?' · '+item.vehicle:''}</Copy>
    <Copy>Availability · {item.availability||'Not provided'}</Copy>
    <Copy>Schedule · {item.workSchedule||'Not assigned'}</Copy>
    {item.workDays&&<Copy>{[...item.workDays].map(d=>week[Number(d)]).join(', ')} · {clock(item.startMinute??0)} to {clock(item.endMinute??1440)} IST</Copy>}
    {enhanced&&item.role==='delivery'&&<CourierCheck item={item} owner={owner}/>}
    {enhanced&&item.role==='staff'&&<Tasks member={item} owner={owner}/>}
    <Button secondary label={edit?'Hide editor':owner?'Plan work schedule':'My team profile'} onPress={()=>show(!edit)}/>
    {edit&&<>
      {owner?<>{enhanced&&<>
        <Field label="Team display name" value={displayName} maxLength={80} onChangeText={name}/>
        <Strip>{week.map((d,i)=><Choice key={d} label={d} selected={days.includes(String(i))} choose={()=>setDays(days.includes(String(i))?days.replace(String(i),''):days+i)}/>)}</Strip>
        <Field label="Shift start (HH:MM)" value={start} onChangeText={startAt}/>
        <Field label="Shift end (HH:MM)" value={end} onChangeText={endAt}/>
      </>}<Field label="Work schedule" placeholder="Days and shift times" maxLength={320} multiline value={workSchedule} onChangeText={schedule}/></>:<>
        {item.role==='delivery'&&<Copy>Customers see this name and vehicle during assigned deliveries.</Copy>}
        <Field label="Team display name" value={displayName} maxLength={80} onChangeText={name}/>
        {item.role==='delivery'?<Field label="Vehicle registration" value={vehicleNumber} onChangeText={plate} maxLength={30}/>:<Field label="Professional biography" value={bio} onChangeText={about} maxLength={320} multiline/>}
        <Field label="My availability" value={availability} onChangeText={set} maxLength={320} multiline/>
        {item.role==='delivery'&&<Field label="Vehicle" placeholder="Bicycle, scooter or van" value={vehicle} onChangeText={drive} maxLength={80}/>}
        <Choice label={online?'Available for new work':'Unavailable for new work'} selected={online} choose={()=>toggle(!online)}/>
      </>}
      <Button disabled={a.busy||(!owner&&!displayName.trim())} label="Save changes"
        onPress={()=>void a.send(owner?enhanced?'staffSchedule':'memberSchedule':'memberProfile',{...ref,workSchedule,availability,displayName,online,vehicle,bio,vehicleNumber,workDays:days,startMinute:minutes(start),endMinute:minutes(end)}).then(ok=>{if(ok){markSaved();show(false)}})}/>
      {!owner&&<>
        {leave&&<Copy>End your shift and complete outstanding assignments first. You will need a new invitation to return.</Copy>}
        <Button secondary disabled={a.busy} label={leave?'Confirm leaving this business':'Leave business'} onPress={()=>leave?void a.send('leaveBusiness',{...ref,role:'remove'}):ask(true)}/>
        {leave&&<Button secondary label="Keep membership" onPress={()=>ask(false)}/>}
      </>}
    </>}
    {a.feedback}
  </>;
}

const week=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
const clock=(v:number)=>String(Math.floor(v/60)).padStart(2,'0')+':'+String(v%60).padStart(2,'0');
const minutes=(v:string)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)?Number(v.slice(0,2))*60+Number(v.slice(3)):v==='24:00'?1440:-1;
type Task=Row&{description:string;dueAt:string;status:string};
function Tasks({member,owner}:{member:Membership;owner:boolean}){
  const [open,toggle]=useState(false);
  const [description,write]=useState('');
  const [due,set]=useState('');
  usePendingForm(!!(description||due));
  const a=useAction();
  const filter=Query.equal('staffId',member.userId);
  const tasks=useRows<Task>('staff_tasks',[filter,Query.equal('businessId',member.businessId)],open,filter);
  return <>
    <Button secondary label={open?'Hide tasks':owner?'Assign tasks & activity':'My assigned tasks'} onPress={()=>toggle(!open)}/>
    {open&&<>
      {owner&&<>
        <Field label="Task description" value={description} onChangeText={write} maxLength={500}/>
        <Field label="Due date and time (IST)" placeholder="YYYY-MM-DD HH:MM" value={due} onChangeText={set}/>
        <Button label="Assign task" disabled={a.busy||!description.trim()} onPress={()=>void a.send('assignWork',{recordId:member.$id,description,dueAt:due.trim().replace(' ','T')+':00+05:30'}).then(ok=>{if(ok){write('');set('')}})}/>
      </>}
      <Rows query={tasks} empty="No tasks." render={t=><>
        <Subtitle>{t.description}</Subtitle>
        <Copy>Due {new Date(t.dueAt).toLocaleString()} · {t.status} · Updated {new Date(t.$updatedAt).toLocaleString()}</Copy>
        {!owner&&t.status!=='completed'&&<Button label={t.status==='assigned'?'Start task':'Complete task'} disabled={a.busy} onPress={()=>void a.send('finishWork',{recordId:t.$id,revision:t.$updatedAt})}/>}
      </>}/>{a.feedback}
    </>}
  </>;
}

type Receipt=MarketRecord & {collected:boolean};
export function DeliveryHistory(){
  const history=useInfiniteQuery({queryKey:['delivery-history'],initialPageParam:'',
    queryFn:({pageParam})=>execute<{rows:Receipt[]}>('deliveryHistory',{cursor:pageParam}),
    getNextPageParam:page=>page.rows.length===25?page.rows.at(-1)?.$id:undefined});
  const collected=(history.data?.pages??[]).flatMap(p=>p.rows).filter(row=>row.collected);
  return <>
    <Card><Subtitle>Cash collected · {price(collected.reduce((sum,row)=>sum+(row.totalMinor??0),0))}</Subtitle>
      <Copy>Receipts recorded by you in loaded deliveries. Business settlements are handled separately.</Copy></Card>
    <Rows query={history} empty="No previous deliveries." render={row=><Card>
      <Subtitle>{row.name}</Subtitle><Copy>{row.status.replaceAll('_',' ')} · {price(row.totalMinor??0)}</Copy>
      <Copy>{row.collected?'Cash recorded by you':row.cashReceivedAt?'Cash recorded by the shop':'No receipt'}</Copy>
      <Copy>{new Date(row.$updatedAt).toLocaleDateString()} · {row.$id}</Copy>
    </Card>}/>
  </>;
}
