import {useState} from 'react';
import {useQuery} from '@tanstack/react-query';
import {execute,type Membership,type Row} from './backend';
import {Query} from './sdk';
import {useRows} from './realtime';
import {Button,Card,Copy,Field,Rows,Subtitle,useAction} from './ui';
import {Choice} from './elements';
import {usePendingForm} from './changes';
import {LoadAll} from './pagination';

export function useAdvanced(enabled=true){
  const caps=useQuery({queryKey:['capabilities'],queryFn:()=>execute<{advanced?:boolean}>('capabilities'),enabled,retry:false,staleTime:300000});
  return enabled && caps.data?.advanced===true;
}

type Applicant=Row & {businessId:string;name:string;vehicle:string;status:string;shopName:string;decision?:string};
export function CourierApplication({businessId}:{businessId:string}){
  const available=useAdvanced();
  const [open,show]=useState(false);
  const a=useAction();
  const [name,set]=useState('');
  const [vehicle,change]=useState('');
  usePendingForm(!!(name||vehicle));
  if(!available)return null;
  return <>
    <Button label={open?'Hide application':'Apply to deliver here'} secondary onPress={()=>show(!open)}/>
    {open&&<Card><Subtitle>Deliver for this shop</Subtitle>
      <Copy>The owner will see your application. An accepted application creates an invitation. Review it in Business, then complete your profile and upload proof before taking requests.</Copy>
      <Field label="Name on delivery profile" value={name} onChangeText={set} maxLength={80}/>
      <Field label="Vehicle type" value={vehicle} onChangeText={change} maxLength={80}/>
      <Button label="Apply for delivery work" disabled={!name.trim()||!vehicle.trim()||a.busy} onPress={()=>void a.send('courierApplication',{businessId,name,vehicle},'Application submitted. Track it in Business.').then(ok=>{if(ok){set('');change('')}})}/>
      {a.feedback}</Card>}
  </>;
}

function Candidate({item,owner}:{item:Applicant;owner:boolean}){
  const a=useAction();
  const [note,set]=useState('');
  return <Card>
    <Subtitle>{owner?item.name:item.shopName} · {item.status}</Subtitle>
    <Copy>{item.vehicle} · {new Date(item.$createdAt).toLocaleDateString()}</Copy>
    {item.decision&&<Copy>{item.decision}</Copy>}
    {item.status==='pending'&&<>
      {owner&&<Field label="Decision note" value={note} onChangeText={set} maxLength={250}/>}
      {(owner?['invite','decline']:['withdraw']).map(choice=>
        <Button key={choice} label={choice==='invite'?'Invite applicant':owner?'Decline application':'Withdraw application'}
          disabled={a.busy||(owner&&!note.trim())} secondary={choice!=='invite'}
          onPress={()=>void a.send('courierDecision',{recordId:item.$id,choice,note,revision:item.$updatedAt})}/>)}
    </>}{a.feedback}
  </Card>;
}
export function Applications({uid,businessId}:{uid?:string;businessId?:string}){
  const enabled=useAdvanced();
  const filter=Query.equal(businessId?'businessId':'userId',businessId??uid!);
  const query=useRows<Applicant>('courier_applications',[filter],enabled,filter);
  if(!enabled)return null;
  return <><Subtitle>Courier applications</Subtitle>
    <Rows query={query} empty="No delivery applications yet." render={item=><Candidate item={item} owner={!!businessId}/>}/>
  </>;
}

const rights={catalogue:'Manage listings and inventory',sales:'Change purchases and collect cash',offers:'Manage coupons',shop:'Edit storefront and hours',dispatch:'Offer and withdraw deliveries'};
export function ManagerControls({member}:{member:Membership}){
  const active=useAdvanced();
  const a=useAction();
  const [selected,change]=useState<string[]>((member.restrictions??'').split(',').filter(Boolean));
  const [open,toggle]=useState(false);
  if(!active||member.role!=='manager')return null;
  return <>
    <Button label={open?'Hide permissions':'Manager permissions'} secondary onPress={()=>toggle(!open)}/>
    {open&&<Card><Copy>Checked permissions are allowed. Read access follows the manager role.</Copy>
      {Object.entries(rights).map(([key,label])=><Choice key={key} label={label} selected={!selected.includes(key)}
        choose={()=>change(old=>old.includes(key)?old.filter(v=>v!==key):[...old,key])}/>)}
      <Button label="Save permissions" disabled={a.busy} onPress={()=>void a.send('managerRules',{recordId:member.$id,revision:member.$updatedAt,restrictions:selected.join(',')})}/>{a.feedback}</Card>}
  </>;
}

export function StaffHistory({item}:{item:Membership}){
  const [view,open]=useState(false);
  const active=useAdvanced();
  const filter=Query.equal('actorId',item.userId);
  const events=useRows<Row&{event:string;recordId:string}>('team_events',[filter,Query.equal('businessId',item.businessId)],active&&view,filter);
  if(!active)return null;
  return <>
    <Button secondary label={view?'Hide staff activity':'Staff activity history'} onPress={()=>open(!view)}/>
    {view&&<><LoadAll query={events} label="Load full activity history"/>
      <Rows query={events} empty="No recorded activity since tracking began." render={event=>
        <Copy>{new Date(event.$createdAt).toLocaleString()} · {event.event.replaceAll('_',' ')} · {event.recordId}</Copy>}/></>}
  </>;
}
