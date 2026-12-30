import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useRows } from './realtime';
import { execute, type Row, type Offering, type Business } from './backend';
import { Button, Card, Copy, Field, price, Subtitle, useAction } from './ui';
import { Choice, Strip } from './elements';
import { FeedbackList } from './purchase';
import { useWorkflows } from './dispatch';

export function DeliveryWindows({businessId,selected,select}:{businessId:string;selected:string;select:(value:string)=>void}){
  const [day,choose]=useState('');
  const dates=Array.from({length:14},(_,i)=>new Date(Date.now()+19800000+i*86400000).toISOString().slice(0,10));
  const slots=useQuery({queryKey:['delivery-windows',businessId,day],enabled:!!day,retry:false,queryFn:()=>execute<string[]>('deliveryWindows',{businessId,day})});
  return <Card><Subtitle>Delivery schedule · IST</Subtitle>
    <Strip><Choice label="As soon as possible" selected={!day} choose={()=>{choose('');select('')}}/>
    {dates.map((d,i)=><Choice key={d} label={i?d.slice(5):'Today'} selected={day===d} choose={()=>{choose(d);select('pending')}}/>)}</Strip>
    {day&&(!slots.data?slots.isError?<Button label="Retry times" onPress={()=>void slots.refetch()}/>:<Copy>Loading times…</Copy>:
      !slots.data.length?<Copy>No free half-hour windows. Choose another day.</Copy>:
      <Strip>{slots.data.map(iso=><Choice key={iso} selected={selected===iso} choose={()=>select(iso)}
        label={new Date(Date.parse(iso)+19800000).toISOString().slice(11,16)}/>)}</Strip>)}
    {!!day&&<Copy>Reserve a 30-minute window at checkout.</Copy>}
  </Card>;
}
type Pro={key:string;name:string;bio?:string};
export function Professionals({serviceId,startAt,selected,select}:{serviceId:string;startAt:string;selected:string;select:(value:string)=>void}){
  const team=useQuery({queryKey:['professionals',serviceId,startAt],queryFn:()=>execute<Pro[]>('professionals',{serviceId,startAt}),retry:false});
  return <Card><Subtitle>Choose a professional</Subtitle>
    <Choice label="Anyone available" selected={!selected} choose={()=>select('')}/>
    {team.isError?<Button label="Refresh team" onPress={()=>void team.refetch()}/>:team.data?.map(p=><Card key={p.key}>
      <Choice label={p.name} selected={selected===p.key} choose={()=>select(p.key)}/>{!!p.bio&&<Copy>{p.bio}</Copy>}</Card>)}
    {team.data&&!team.data.length&&<Copy>No named professionals on this shift. The shop can assign your visit.</Copy>}
  </Card>;
}
export function OptionLinks({item,all,service,select,guest}:{item:Offering;all:Offering[];service:boolean;select?:(o:Offering)=>void;guest:boolean}){
  const a=useAction();
  const enabled=useWorkflows(!guest);
  const [watch,set]=useState<boolean>();
  const siblings=all.filter(x=>x.$id!==item.$id&&x.active);
  const group=siblings.filter(x=>item.groupLabel&&x.groupLabel===item.groupLabel);
  const related=siblings.filter(x=>!group.includes(x)).sort((a,b)=>Number(b.categoryLabel===item.categoryLabel)-Number(a.categoryLabel===item.categoryLabel)).slice(0,4);
  const option=(x:Offering)=><Button key={x.$id} label={(x.variant||x.name)+' · '+price(x.priceMinor)+(service?' · '+x.durationMinutes+' min':' · Add')}
    disabled={!service&&!x.stock} secondary onPress={()=>select?.(x)}/>;
  return <>
    {!!item.categoryLabel&&<Copy>{item.categoryLabel}</Copy>}
    {item.retailMinor!=null&&item.retailMinor>item.priceMinor&&<Copy>Regular price {price(item.retailMinor)} · Save {price(item.retailMinor-item.priceMinor)}</Copy>}
    {group.length>0&&<><Subtitle>{service?'Service packages':'Available variants'} · {item.groupLabel}</Subtitle>{group.map(option)}</>}
    {enabled&&<FeedbackList kind={service?'services':'products'} targetId={item.$id}/>}
    {enabled&&!service&&!guest&&!item.stock&&<>
      <Button secondary label={watch?'Cancel restock alert':'Toggle restock alert'} disabled={a.busy} onPress={()=>void a.send<{enabled:boolean}>('stockWatch',{productId:item.$id},'').then(ok=>{if(ok)set(ok.enabled)})}/>
      {watch!==undefined&&<Copy>{watch?'We’ll notify you when stock returns.':'Restock alert off.'}</Copy>}{a.feedback}
    </>}
    {!service&&related.length>0&&<><Subtitle>Similar products from this shop</Subtitle>{related.map(option)}</>}
  </>;
}
export function useOptions(item?:Offering){
  const categories=useRows<Row&{name:string;parentId?:string}>('categories');
  const names=categories.data?.pages.flatMap(p=>p.rows)??[];
  const [search,find]=useState('');
  const byId=new Map(names.map(n=>[n.$id,n]));
  const paths=names.map(node=>{
    const parts=[node.name];
    const seen=new Set([node.$id]);
    let parent=node.parentId;
    while(parent&&byId.has(parent)&&!seen.has(parent)){
      seen.add(parent);
      const next=byId.get(parent)!;
      parts.unshift(next.name);
      parent=next.parentId;
    }
    while(parts.length>1&&parts.join(' / ').length>80)parts.shift();
    return {id:node.$id,value:parts.join(' / ').slice(0,80)};
  }).filter(x=>x.value.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>a.value.localeCompare(b.value));
  const [groupLabel,group]=useState(item?.groupLabel??'');
  const [categoryLabel,category]=useState(item?.categoryLabel??'');
  const [regular,set]=useState(String(item?.retailMinor??''));
  const [low,threshold]=useState(String(item?.lowAt??5));
  const [days,select]=useState(item?.weekdays??'0123456');
  return {
    data:{groupLabel,categoryLabel,lowAt:Number(low),retailMinor:Number(regular),weekdays:days},
    reset:()=>{group('');category('');set('');threshold('5');select('0123456')},
    fields:(service:boolean)=><>
      <Field label="Find a category" value={search} onChangeText={find}/>
      {!paths.length&&!!search&&<Copy>No match in loaded categories. You can enter a custom category below.</Copy>}
      <Strip>{paths.map(({id,value})=>{
        return <Choice key={id} label={value} selected={categoryLabel===value} choose={()=>category(value)}/>;
      })}{categories.hasNextPage&&<Button label="More categories" secondary onPress={()=>void categories.fetchNextPage()}/>}</Strip>
      <Field label="Category" value={categoryLabel} onChangeText={category} maxLength={80}/>
      <Field label={service?'Package group':'Variant group'} value={groupLabel} onChangeText={group} maxLength={80}/>
      <Copy>Use the same group for related options. Each has its own price and {service?'duration.':'stock.'}</Copy>
      <Field label="Regular price before discount in paise (optional)" value={regular} keyboardType="number-pad" onChangeText={set}/>
      {service?<><Subtitle>Service days</Subtitle><Strip>{['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((day,i)=>
        <Choice key={i} label={day} selected={days.includes(String(i))} choose={()=>select(days.includes(String(i))?days.replace(String(i),''):days+i)}/>)}</Strip></>:
        <Field label="Low stock alert at" value={low} onChangeText={threshold} keyboardType="number-pad"/>}
    </>
  };
}
export function Provider({business}:{business:Business}){
  return <Card><Subtitle>Service provider · {business.name}</Subtitle>
    <Copy>{business.description}</Copy>
    <Copy>{[business.businessType,business.area,business.experience!=null?business.experience+' years of experience':null].filter(Boolean).join(' · ')}</Copy>
  </Card>;
}
