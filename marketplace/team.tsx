import { useState } from 'react';
import { useInfiniteQuery } from '@tanstack/react-query';
import { execute, type Membership, type MarketRecord } from './backend';
import { Choice } from './elements';
import { Button, Card, Copy, Field, Rows, Subtitle, price, useAction } from './ui';

export function MemberProfile({item,owner=false}:{item:Membership;owner?:boolean}){
  const a=useAction();
  const [edit,show]=useState(false);
  const [leave,ask]=useState(false);
  const [availability,set]=useState(item.availability??'');
  const [displayName,name]=useState(item.displayName??'');
  const [workSchedule,schedule]=useState(item.workSchedule??'');
  const [vehicle,drive]=useState(item.vehicle??'');
  const [online,toggle]=useState(item.online!==false);
  const ref={recordId:item.$id,revision:item.$updatedAt};
  return <>
    {item.displayName&&<Subtitle>{item.displayName}</Subtitle>}
    <Copy>{item.online===false?'Unavailable':'Available'}{item.vehicle?' · '+item.vehicle:''}</Copy>
    <Copy>Availability · {item.availability||'Not provided'}</Copy>
    <Copy>Schedule · {item.workSchedule||'Not assigned'}</Copy>
    <Button secondary label={edit?'Cancel changes':owner?'Plan work schedule':'My team profile'} onPress={()=>show(!edit)}/>
    {edit&&<>
      {owner?<Field label="Work schedule" placeholder="Days and shift times" maxLength={320} multiline value={workSchedule} onChangeText={schedule}/>:<>
        {item.role==='delivery'&&<Copy>Customers see this name and vehicle during assigned deliveries.</Copy>}
        <Field label="Team display name" value={displayName} maxLength={80} onChangeText={name}/>
        <Field label="My availability" value={availability} onChangeText={set} maxLength={320} multiline/>
        {item.role==='delivery'&&<Field label="Vehicle" placeholder="Bicycle, scooter or van" value={vehicle} onChangeText={drive} maxLength={80}/>}
        <Choice label={online?'Available for new work':'Unavailable for new work'} selected={online} choose={()=>toggle(!online)}/>
      </>}
      <Button disabled={a.busy||(!owner&&!displayName.trim())} label="Save changes"
        onPress={()=>void a.send(owner?'memberSchedule':'memberProfile',{...ref,workSchedule,availability,displayName,online,vehicle}).then(ok=>{if(ok)show(false);})}/>
      {!owner&&<>
        {leave&&<Copy>End your shift and complete outstanding assignments first. You will need a new invitation to return.</Copy>}
        <Button secondary disabled={a.busy} label={leave?'Confirm leaving this business':'Leave business'} onPress={()=>leave?void a.send('leaveBusiness',{...ref,role:'remove'}):ask(true)}/>
        {leave&&<Button secondary label="Keep membership" onPress={()=>ask(false)}/>}
      </>}
    </>}
    {a.feedback}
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
