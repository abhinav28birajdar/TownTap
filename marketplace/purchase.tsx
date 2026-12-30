import {usePendingForm} from './changes';
import {useState} from 'react';
import {Platform} from 'react-native';
import {File, Paths} from 'expo-file-system';
import {billHtml} from './invoice';
import {type Business,type Row, type MarketRecord, type RecordKind} from './backend';
import {Query} from './sdk';
import {useRow,useRows} from './realtime';
import {Button,Card,Copy,Field,price,Rows,Subtitle,useAction} from './ui';
import {Choice,Strip} from './elements';
import {Photos} from './media';
import {useWorkflows} from './dispatch';

type Item={productId:string;name:string;priceMinor:number;quantity:number};
export function linesOf(row:MarketRecord):Item[]{
  if(row.items){try{const parsed=JSON.parse(row.items);return Array.isArray(parsed)?parsed:[];}catch{return [];}}
  return row.productId?[{productId:row.productId,name:row.name,priceMinor:((row.totalMinor??0)+(row.discountMinor??0)-(row.deliveryFeeMinor??0))/Math.max(1,row.quantity??1),quantity:row.quantity??1}]:[];
}

type Rating=Row & {rating:number;body:string};
export function FeedbackList({targetId,kind}:{targetId:string;kind:string}){
  const filter=Query.equal('targetId',targetId);
  const data=useRows<Rating>('item_feedback',[filter,Query.equal('kind',kind)],true,filter);
  const all=data.data?.pages.flatMap(p=>p.rows)??[];
  return <><Subtitle>Verified reviews {all.length?'· '+(all.reduce((s,r)=>s+r.rating,0)/all.length).toFixed(1)+' / 5':''}</Subtitle>
    <Rows query={data} empty="No ratings yet." render={r=><Card><Copy>{'★'.repeat(r.rating)} · {r.body}</Copy>
      <Photos label="Review images" kind="review" recordId={r.$id}/></Card>}/></>;
}
type Target='products'|'services'|'delivery';
function RatingForm({row,kind,target,targetId='',name}:{row:MarketRecord;kind:RecordKind;target:Target;targetId?:string;name:string}){
  const a=useAction();
  const [rating,rate]=useState(0);
  const [body,set]=useState('');
  const [saved,save]=useState('');
  const [open,toggle]=useState(false);
  const [stored,remember]=useState('[0,""]');
  usePendingForm(JSON.stringify([rating,body])!==stored);
  const byOrder=Query.equal('purchaseId',row.$id);
  const posted=useRows<Row&{targetId:string;kind:string}>('feedback_owners',[byOrder],open,byOrder);
  const id=saved||posted.data?.pages.flatMap(p=>p.rows).find(r=>r.kind===target&&(target==='delivery'||r.targetId===targetId))?.$id;
  return <Card>
    <Button label={open?'Close rating':'Rate '+name} secondary onPress={()=>toggle(!open)}/>
    {open&&<>
      <Subtitle>{name}</Subtitle>
      <Copy>{target==='delivery'?'Shared with the courier and business.':'Your review and any images will be public.'}</Copy>
      <Strip>{[1,2,3,4,5].map(n=><Choice key={n} selected={rating===n} label={n+' ★'} choose={()=>rate(n)}/>)}</Strip>
      <Field label="Your experience" value={body} onChangeText={set} multiline maxLength={700}/>
      <Button label={id?'Update rating':'Submit rating'} disabled={!body.trim()||!rating||a.busy}
        onPress={()=>void a.send<Rating>('rateItem',{recordId:row.$id,kind,target,targetId,body,rating},'Rating saved.').then(r=>{if(r){save(r.$id);remember(JSON.stringify([rating,body]))}})}/>
      {id&&target!=='delivery'&&<Photos label="Public review photos" kind="review" recordId={id} change/>}
      {a.feedback}
    </>}
  </Card>;
}
export function RatePurchase({row,kind}:{row:MarketRecord;kind:RecordKind}){
  return <>
    {kind==='orders'?linesOf(row).map(p=><RatingForm key={p.productId} row={row} kind={kind} name={p.name} target="products" targetId={p.productId}/>):
      <RatingForm row={row} kind={kind} name={row.name} target="services" targetId={row.serviceId}/>}
    {row.deliveryId&&<RatingForm row={row} kind={kind} name="delivery partner" target="delivery"/>}
  </>;
}

type Return=Row & {orderId:string;reason:string;stage:string;decision?:string};
function ReturnPanel({orderId,customer,data}:{orderId:string;customer:boolean;data?:Return|null}){
  const [text,set]=useState('');
  const a=useAction();
  usePendingForm(!!text);
  const next=data?.stage==='requested'?['approved','declined']:data?.stage==='approved'?['received']:[];
  if(!customer&&!data)return null;
  return <Card>
    <Subtitle>Return · {data?.stage??'Request'}</Subtitle>
    <Copy>{orderId}</Copy>
    {data?<><Copy>{data.reason}</Copy>{data.decision&&<Copy>{data.decision}</Copy>}
      {customer&&data.stage==='received'&&<Copy>Use Cash refund to request repayment if you have paid.</Copy>}</>:
      <Copy>Describe the item and its condition. Wait for approval before returning it.</Copy>}
    {(!data||(!customer&&next.length>0))&&<>
      <Field label={customer?'Return reason':'Response and instructions'} value={text} onChangeText={set} multiline maxLength={500}/>
      {customer?<Button label="Request return" disabled={!text.trim()||a.busy} onPress={()=>void a.send('requestReturn',{recordId:orderId,reason:text}).then(ok=>{if(ok)set('')})}/>:
        next.map(stage=><Button key={stage} label={stage==='received'?'Confirm goods received':stage==='approved'?'Approve return':'Decline return'}
          secondary={stage==='declined'} disabled={!text.trim()||a.busy} onPress={()=>void a.send('decideReturn',{recordId:orderId,revision:data!.$updatedAt,stage,note:text}).then(ok=>{if(ok)set('')})}/>)}
    </>}{a.feedback}
  </Card>;
}
export function ReturnOrder({row,customer}:{row:MarketRecord;customer:boolean}){
  const request=useRow<Return>('returns',row.$id);
  if(request.isError)return <Button label="Retry return status" onPress={()=>void request.refetch()}/>;
  return request.isPending?null:<ReturnPanel orderId={row.$id} data={request.data} customer={customer}/>;
}
export function ShopReturns({businessId}:{businessId:string}){
  const filter=Query.equal('businessId',businessId);
  const items=useRows<Return>('returns',[filter],true,filter);
  return <Rows query={items} empty="No returns." render={r=><ReturnPanel key={r.$updatedAt} data={r} orderId={r.orderId} customer={false}/>}/>;
}
export function Receipt({row,card}:{row:MarketRecord;card?:{paidAt?:string;refundedMinor:number}}){
  const a=useAction();
  const [path,set]=useState('');
  const shop=useRow<Business>('businesses',row.businessId);
  const print=async()=>{
    const html=billHtml({...row,cardPaidAt:card?.paidAt,refundedMinor:card?.refundedMinor},linesOf(row),shop.data?.name??'Seller '+row.businessId);
    if(Platform.OS==='web'){
      const url=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
      const a=document.createElement('a');a.href=url;a.download='TownTap-'+row.$id+'.html';a.click();setTimeout(()=>URL.revokeObjectURL(url),20000);return;
    }
    const printing=await import('expo-print');
    const share=await import('expo-sharing');
    if(!await share.isAvailableAsync())return printing.printAsync({html});
    const pdf=await printing.printToFileAsync({html});
    try{await share.shareAsync(pdf.uri,{mimeType:'application/pdf',dialogTitle:'Save invoice'})}
    finally{const temp=new File(pdf.uri);if(temp.exists)temp.delete()}
  };
  const save=async()=>{
    const name='TownTap-'+row.$id+'.txt';
    const data=['TownTap · Cash receipt',row.$id,new Date(row.cashReceivedAt!).toLocaleString(),
      row.name,...linesOf(row).map(p=>p.quantity+' × '+p.name+' · '+price(p.priceMinor*p.quantity)),
      'Discount '+price(row.discountMinor??0),'Delivery '+price(row.deliveryFeeMinor??0),
      'Received '+price(row.totalMinor??row.priceMinor??0),row.paymentMethod.replaceAll('_',' ')].join('\n');
    if(Platform.OS==='web'){
      const url=URL.createObjectURL(new Blob([data],{type:'text/plain;charset=utf-8'}));
      const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }else{
      const file=new File(Paths.cache,name);
      file.create({overwrite:true});file.write(data);
      const sharing=await import('expo-sharing');
      if(!(await sharing.isAvailableAsync()))throw new Error('File sharing is unavailable on this device.');
      await sharing.shareAsync(file.uri,{mimeType:'text/plain',dialogTitle:'Save cash receipt'});
    }
    set('Receipt prepared.');
  };
  return <><Button label={row.cashReceivedAt||card?.paidAt?(Platform.OS==='web'?'Download printable invoice':'Save PDF invoice'):'Save itemized statement'} secondary disabled={a.busy} onPress={()=>void a.run(print)}/>{!!row.cashReceivedAt&&<Button label="Download receipt" disabled={a.busy} secondary onPress={()=>void a.run(save)}/>}{path&&<Copy>{path}</Copy>}{a.feedback}</>;
}
type Note=Row&{body:string;threadId:string;senderId:string;recipientId:string;topic:string};
export function DirectMessage({businessId,recordId,kind,replyId,label}:{businessId?:string;recordId?:string;kind?:RecordKind;replyId?:string;label:string}){
  const enabled=useWorkflows();
  const [open,toggle]=useState(false);
  const [body,set]=useState('');
  usePendingForm(!!body);
  const a=useAction();
  if(!enabled)return null;
  return <>
    <Button secondary label={open?'Close message':label} onPress={()=>toggle(!open)}/>
    {open&&<><Field label="Message" value={body} onChangeText={set} maxLength={1000} multiline/>
      <Button label="Send message" disabled={!body.trim()||a.busy} onPress={()=>void a.send('teamNote',{body,...(replyId?{replyId}:recordId?{recordId,kind:kind!}:{businessId:businessId!})},'Sent. View replies in Inbox.').then(ok=>{if(ok)set('')})}/>{a.feedback}</>}
  </>;
}
export function DirectInbox({uid}:{uid:string}){
  const enabled=useWorkflows();
  const [search,find]=useState('');
  const [thread,open]=useState('');
  const [inbound,choose]=useState(true);
  const filter=thread?Query.equal('threadId',thread):Query.equal(inbound?'recipientId':'senderId',uid);
  const notes=useRows<Note>('team_notes',[filter],enabled,filter);
  const seen=new Set<string>();
  const shown=notes.data&&{...notes.data,pages:notes.data.pages.map(p=>({...p,rows:p.rows.filter(row=>{
    if(!(row.topic+' '+row.body).toLowerCase().includes(search.toLowerCase()))return false;
    if(!thread&&seen.has(row.threadId))return false;
    seen.add(row.threadId);return true;
  })}))};
  if(!enabled)return null;
  return <Card><Subtitle>Direct messages</Subtitle>
    {thread?<Button secondary label="All conversations" onPress={()=>{open('');find('')}}/>:
    <Strip>{['Received','Sent'].map((label,i)=><Choice key={label} label={label} selected={inbound===!i} choose={()=>choose(!i)}/>)}</Strip>}
    <Field label="Search loaded messages" value={search} onChangeText={find}/>
    {thread&&shown?.pages[0]?.rows[0]&&<DirectMessage label="Reply" replyId={shown.pages[0].rows[0].$id}/>}
    <Rows query={{...notes,data:shown}} empty="No matching messages." render={n=><Card><Subtitle>{n.topic}</Subtitle>
      <Copy>{n.senderId===uid?'You · ':''}{new Date(n.$createdAt).toLocaleString()}</Copy><Copy>{n.body}</Copy>
      {!thread&&<Button label="View conversation" onPress={()=>{open(n.threadId);find('')}}/>}
    </Card>}/>
  </Card>;
}
