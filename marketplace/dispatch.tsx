import {useAdvanced} from './access';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { execute, type Row, type Business, type MarketRecord, type Membership } from './backend';
import { useRow, useRows } from './realtime';
import { Query } from './sdk';
import { Button, Card, Copy, Field, price, Rows, Subtitle, useAction } from './ui';
import { Choice, Strip } from './elements';
import { Directions } from './personal';
import { Photos } from './media';
import { coordinate } from './map-model';
import PinMap from './pin-map';

export function useWorkflows(allowed=true){
  const q=useQuery({queryKey:['capabilities'],enabled:allowed,queryFn:()=>execute<{workflows?:boolean}>('capabilities'),retry:false,staleTime:300000});
  return allowed&&q.data?.workflows===true;
}

type Task=Row&{businessId:string;orderId:string;driverId:string;stage:string;feeMinor:number;name:string;reason?:string;
  settlement?:string;paidAt?:string;earnedAt?:string;cashMinor?:number};
type Feedback=Row&{rating:number;body:string;};
const steps:Record<string,[string,string]>={
  offered:['accepted','Accept delivery'],accepted:['at_shop','Arrived at shop'],at_shop:['picked_up','Confirm pickup'],
  picked_up:['en_route','Start delivery'],en_route:['arrived','Arrived at destination'],
  failed:['returning','Start return to shop'],returning:['back_at_shop','Handed back to shop']
};
function Assignment({task,owner=false}:{task:Task;owner?:boolean}){
  const [reason,write]=useState('');
  const [confirm,ask]=useState(false);
  const a=useAction();
  const ref={recordId:task.orderId,revision:task.$updatedAt};
  const stage=task.stage,step=steps[stage];
  const toShop=['accepted','at_shop','picked_up','failed','returning'].includes(stage);
  const shop=useRow<Business>('businesses',task.businessId,toShop&&!owner);
  const pin=coordinate(shop.data?.longitude,shop.data?.latitude);
  const stepTo=(stage:string)=>void a.send('dispatchStep',{...ref,stage,reason},'Delivery updated.');
  return <Card>
    <Subtitle>{task.name} · {stage.replaceAll('_',' ')}</Subtitle>
    <Copy>{task.orderId} · Courier earnings {price(task.feeMinor)}</Copy>
    {task.reason?<Copy>{task.reason}</Copy>:null}
    {!owner&&toShop&&<>
      <Copy>{shop.data?.area}</Copy>
      {pin&&<PinMap pins={[{id:'shop',point:pin,name:task.name}]} height={190}/>}
      <Subtitle>Navigate to shop</Subtitle>
      {(pin||shop.data?.area)?<Directions destination={pin?pin[1]+','+pin[0]:shop.data!.area!}/>:<Copy>Shop location unavailable.</Copy>}
    </>}
    {!owner&&step&&<Button label={step[1]} disabled={a.busy} onPress={()=>stepTo(step[0])}/>}
    {!owner&&['offered','accepted','at_shop'].includes(stage)&&<>
      <Field label="Reason for declining" value={reason} onChangeText={write} maxLength={320}/>
      <Button label="Decline delivery" secondary disabled={!reason.trim()||a.busy} onPress={()=>stepTo('declined')}/>
    </>}
    {owner&&['offered','accepted','at_shop'].includes(stage)&&<Button secondary label="Withdraw offer" onPress={()=>stepTo('withdrawn')} disabled={a.busy}/>}
    {stage==='completed'&&<>
      <Copy>{task.paidAt?'Settled · '+new Date(task.paidAt).toLocaleString():task.settlement==='submitted'?'Waiting for business confirmation':'Settlement pending'}</Copy>
      {task.cashMinor!=null&&<Copy>Cash collected by courier · {price(task.cashMinor)}</Copy>}
      {(owner?task.settlement==='submitted':!task.settlement)&&<>
        {confirm&&<Copy>Confirm that collected cash has been handed over and the courier has been paid. This records an offline exchange.</Copy>}
        <Button label={confirm?'Confirm cash exchange':owner?'Review settlement':'Record cash handover'} disabled={a.busy}
          onPress={()=>confirm?void a.send('settlement',ref):ask(true)}/>
        {confirm&&<Button secondary label="Cancel" onPress={()=>ask(false)}/>}
      </>}
    </>}
    {a.feedback}
  </Card>;
}
export function DispatchBoard({uid,businessId}:{uid?:string;businessId?:string}){
  const [view,set]=useState('Requests');
  const owner=!!businessId;
  const filter=Query.equal(owner?'businessId':'driverId',businessId??uid!);
  const assignments=useRows<Task>('dispatches',[filter],view!=='Ratings',filter);
  const ratingFilter=Query.equal('targetId',uid??'-');
  const ratings=useRows<Feedback>('item_feedback',[ratingFilter,Query.equal('kind','delivery')],!owner&&view==='Ratings',ratingFilter);
  const completed=(assignments.data?.pages??[]).flatMap(p=>p.rows).filter(t=>t.stage==='completed');
  const visible=assignments.data&&{...assignments.data,pages:assignments.data.pages.map(p=>({...p,rows:p.rows.filter(t=>
    view==='Earnings'?t.stage==='completed':!['completed','declined','withdrawn','returned'].includes(t.stage))}))};
  return <>
    <Strip>{['Requests','Earnings',...(!owner?['Ratings']:[])].map(v=><Choice key={v} label={v} selected={v===view} choose={()=>set(v)}/>)}</Strip>
    {view==='Ratings'?<Rows query={ratings} empty="No delivery ratings yet." render={r=><Card><Subtitle>{r.rating} / 5</Subtitle><Copy>{r.body}</Copy></Card>}/>:<>
      {view==='Earnings'&&<Card><Subtitle>{owner?'Courier earnings':'My earnings'} · {price(completed.reduce((s,t)=>s+t.feeMinor,0))}</Subtitle>
        <Copy>Unsettled · {price(completed.reduce((s,t)=>s+(t.paidAt?0:t.feeMinor),0))} across loaded deliveries</Copy></Card>}
      <Rows query={{...assignments,data:visible}} empty="No matching assignments." render={t=><Assignment key={t.$updatedAt} owner={owner} task={t}/>}/>
    </>}
  </>;
}
export function OfferDelivery({row}:{row:MarketRecord}){
  const a=useAction();
  const advanced=useAdvanced();
  const [driverId,choose]=useState('');
  const [fee,set]=useState(String(row.deliveryFeeMinor??0));
  const filter=Query.equal('businessId',row.businessId);
  const members=useRows<Membership>('business_members',[filter,Query.equal('role','delivery')],true,filter);
  const task=useRow<Task>('dispatches',row.$id);
  if(task.data&&!['declined','withdrawn'].includes(task.data.stage))return <Assignment owner task={task.data}/>;
  return <>
    <Subtitle>Offer a delivery</Subtitle>
    {task.data&&<Copy>{task.data.stage} · {task.data.reason}</Copy>}
    <Rows query={members} empty="Invite a delivery partner in Team." render={member=>
      member.online===false||(advanced?member.verification!=='approved':['required','pending','rejected'].includes(member.verification??''))?<Copy>{member.displayName||member.userId} · Unavailable</Copy>:
        <Choice label={member.displayName||member.userId} selected={driverId===member.userId} choose={()=>choose(member.userId)}/>}/>
    <Field label="Courier earnings in paise" value={fee} keyboardType="number-pad" onChangeText={set}/>
    <Button label="Send delivery offer" disabled={a.busy||!driverId||!/^\d+$/.test(fee)} onPress={()=>void a.send('offerDelivery',{recordId:row.$id,driverId,feeMinor:Number(fee)})}/>
    {a.feedback}
  </>;
}
export function CourierCheck({item,owner}:{item:Membership;owner:boolean}){
  const a=useAction();
  const [note,set]=useState('');
  const review=(status:string)=>void a.send('verifyCourier',{revision:item.$updatedAt,recordId:item.$id,status,note});
  const advanced=useAdvanced();
  const editable=!owner&&!['pending','approved'].includes(item.verification??'');
  return <>
    <Subtitle>Delivery verification · {item.verification??(advanced?'Proof required':'By invitation')}</Subtitle>
    <Copy>{item.displayName} · {item.vehicle} {item.vehicleNumber}</Copy>
    {!!item.decision&&<Copy>{item.decision}</Copy>}
    <Photos label="Private vehicle documents" kind="courierDoc" recordId={item.$id} change={editable}/>
    {editable&&<><Copy>Upload only required vehicle details. Hide unrelated information. The shop owner reviews the document.</Copy>
      <Button label="Submit for verification" disabled={a.busy} onPress={()=>review('pending')}/></>}
    {owner&&item.verification==='pending'&&<>
      <Field label="Decision notes" value={note} onChangeText={set} maxLength={200}/>
      <Button label="Verify delivery member" disabled={a.busy||!note.trim()} onPress={()=>review('approved')}/>
      <Button label="Ask for changes" secondary disabled={a.busy||!note.trim()} onPress={()=>review('rejected')}/>
    </>}{a.feedback}
  </>;
}
