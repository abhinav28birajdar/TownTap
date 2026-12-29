import {useState} from 'react';
import {Query} from './sdk';
import type {MarketRecord,RecordKind,Row} from './backend';
import {useRows} from './realtime';
import {LoadAll} from './pagination';
import {Card,Copy,Rows,Subtitle,Title,price,Button} from './ui';
import {Choice,Line,Strip} from './elements';
import {Coupons} from './commerce';

export function OffersInbox({uid,enabled}:{uid:string;enabled:boolean}){
  const filter=Query.equal('userId',uid);
  const shops=useRows<Row & {businessId:string;name:string}>('favorites',[filter],enabled,filter);
  const [id,pick]=useState('');
  if(!enabled)return <Copy>Enable promotions below to see coupons from your saved businesses.</Copy>;
  return <Card><Subtitle>Offers from saved shops</Subtitle>
    <Rows query={shops} empty="Save a shop to follow its offers." render={row=><>
      <Button secondary label={row.name} onPress={()=>pick(id===row.$id?'':row.$id)}/>
      {row.$id===id&&<Coupons businessId={row.businessId}/>}</>}/>
  </Card>;
}

export function ActivityFeed({uid,open}:{uid:string;open:(row:MarketRecord,kind:RecordKind)=>void}){
  const personal=Query.equal('customerId',uid);
  const mine=Query.equal('userId',uid);
  const orders=useRows<MarketRecord>('orders',[personal],true,personal);
  const visits=useRows<MarketRecord>('bookings',[personal],true,personal);
  const tickets=useRows<Row&{subject:string;status:string}>('support_tickets',[mine],true,mine);
  const refunds=useRows<Row&{status:string;amountMinor:number;receivedAt?:string}>('refund_requests',[personal],true,personal);
  const [view,choose]=useState('All');
  const purchases=(kind:RecordKind,rows?:MarketRecord[])=>rows?.map(row=>({
    key:kind+row.$id,at:row.$updatedAt,title:row.name,group:kind==='orders'?'Orders':'Bookings',detail:row.status,visit:()=>open(row,kind)
  }))??[];
  const items=[...purchases('orders',orders.data?.pages.flatMap(p=>p.rows)),...purchases('bookings',visits.data?.pages.flatMap(p=>p.rows)),
    ...(tickets.data?.pages.flatMap(p=>p.rows).map(row=>({key:'ticket'+row.$id,at:row.$updatedAt,title:row.subject,group:'Support',detail:row.status,visit:undefined}))??[]),
    ...(refunds.data?.pages.flatMap(p=>p.rows).map(row=>({key:'refund'+row.$id,at:row.$updatedAt,title:'Refund · '+price(row.amountMinor),group:'Refunds',detail:row.receivedAt?'Received':row.status,visit:undefined}))??[])
  ].filter(item=>view==='All'||item.group===view).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
  const sources=[orders,visits,tickets,refunds];
  return <><Title>My activity</Title>
    <Strip>{['All','Orders','Bookings','Refunds','Support'].map(group=><Choice key={group} label={group} selected={view===group} choose={()=>choose(group)}/>)}</Strip>
    {sources.map((query,i)=><LoadAll key={i} query={query} label={'Load all '+['orders','bookings','tickets','refunds'][i]}/>)}
    {sources.some(s=>s.isError)?<Button label="Retry missing records" onPress={()=>sources.forEach(s=>{if(s.isError)void s.refetch()})}/>:
      sources.some(s=>s.isPending)?<Copy>Loading activity…</Copy>:!items.length&&<Copy>No activity in this view.</Copy>}
    {items.map(item=><Card key={item.key}><Copy>{item.group} · {new Date(item.at).toLocaleString()}</Copy>
      {item.visit?<Line label={item.title} hint={item.detail} icon="receipt-outline" onPress={item.visit}/>:<Subtitle>{item.title} · {item.detail}</Subtitle>}
    </Card>)}
  </>;
}
