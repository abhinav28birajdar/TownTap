import {useSavedForm,usePendingForm} from './changes';
import {OptionLinks,useOptions} from './options';
import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { execute, type Offering, type Review, type Row } from './backend';
import { useRows } from './realtime';
import { Query } from './sdk';
import { Choice, Strip } from './elements';
import { Button, Card, Copy, Field, price, Rows, styles, Subtitle, Title, useAction } from './ui';
import { Stars } from './storefront';
import { Photos } from './media';
import { Report } from './personal';

type Quote = Row & { name:string; description:string; amountMinor?:number; note?:string; status:string };
function QuoteCard({quote,owner}:{quote:Quote;owner:boolean}) {
  const [amount,setAmount]=useState('');
  const [note,setNote]=useState('');
  const a=useAction();
  usePendingForm(owner&&quote.status==='requested'&&!!(amount||note));
  const respond=(status:string)=>void a.send('answerQuote',{recordId:quote.$id,status,note,amountMinor:Number(amount)});
  return <Card><Subtitle>{quote.name}</Subtitle><Copy>{quote.status} · {quote.description}</Copy>
    {quote.amountMinor!=null && <><Subtitle>{price(quote.amountMinor)}</Subtitle><Copy>{quote.note}</Copy></>}
    {owner && quote.status==='requested' && <><Field label="Quote in paise" value={amount} onChangeText={setAmount} keyboardType="number-pad"/>
      <Field label="Terms" value={note} onChangeText={setNote} maxLength={600} multiline/>
      <Button label="Send quote" disabled={a.busy||!note.trim()||!amount.trim()} onPress={()=>respond('offered')}/></>}
    {!owner && quote.status==='offered' && <><Copy>Accepting records your decision. Scheduling and payment are separate.</Copy>
      <Button label="Accept quote" disabled={a.busy} onPress={()=>respond('accepted')}/></>}
    {(owner?quote.status==='requested':quote.status==='offered') && <Button secondary label="Decline" disabled={a.busy} onPress={()=>respond('declined')}/>}{a.feedback}</Card>;
}
export function Quotes({id,owner=false}:{id:string;owner?:boolean}) {
  const filter=Query.equal(owner?'businessId':'customerId',id);
  const rows=useRows<Quote>('quotes',[filter],true,filter);
  const [history,set]=useState(false);
  const data=rows.data && {...rows.data,pages:rows.data.pages.map(page=>({...page,rows:page.rows.filter(row=>['accepted','declined'].includes(row.status)===history)}))};
  return <><Title>{owner?'Quote requests':'My quotes'}</Title>
    <Strip><Choice label="Open" selected={!history} choose={()=>set(false)}/><Choice label="History" selected={history} choose={()=>set(true)}/></Strip>
    <Rows query={{...rows,data}} empty="No matching quotes." render={quote=><QuoteCard quote={quote} owner={owner}/>}/></>;
}
export function ListingDetails({item,service,guest,all,select}:{all:Offering[];select:(o:Offering)=>void;item:Offering;service?:boolean;guest:boolean}) {
  const [show,set]=useState(false);
  const [description,change]=useState('');
  usePendingForm(!!description);
  const a=useAction();
  return <>
    {item.variant ? <Subtitle>{item.variant}</Subtitle> : null}
    <Button secondary label={show?'Hide details':service?'Service details':'Product details'} onPress={()=>set(!show)}/>
    {show && <>
      <Photos label={service?'Service photos':'Product photos'} kind={service?'services':'products'} recordId={item.$id}/>
      <OptionLinks item={item} all={all} service={!!service} select={select} guest={guest}/>
      {item.description ? <Copy>{item.description}</Copy> : null}
      <Copy>{service?'Preparation '+(item.beforeMinutes??0)+' min · Cleanup '+(item.afterMinutes??0)+' min':item.stock?'Available to order':'Sold out'}</Copy>
      {!guest && <Button secondary label={service?'Save service':'Save product'} disabled={a.busy} onPress={()=>void a.send('saveItem',{kind:service?'services':'products',itemId:item.$id})}/>}
      {!guest && service && <><Field label="Describe your custom request" value={description} onChangeText={change} maxLength={600} multiline/>
        <Button label="Request quote" disabled={a.busy||!description.trim()} onPress={()=>void a.send('requestQuote',{serviceId:item.$id,description},'Quote requested. Check My quotes.').then(ok=>{if(ok)change('');})}/></>}
      {a.feedback}
    </>}
  </>;
}
export function EditListing({item,kind}:{item:Offering;kind:string}) {
  const options=useOptions(item);
  const [editing,edit]=useState(false);
  const [name,setName]=useState(item.name);
  const [description,setDescription]=useState(item.description??'');
  const [variant,setVariant]=useState(item.variant??'');
  const [amount,setAmount]=useState(String(item.priceMinor));
  const [duration,setDuration]=useState(String(item.durationMinutes??15));
  const [before,setBefore]=useState(String(item.beforeMinutes??0));
  const [after,setAfter]=useState(String(item.afterMinutes??0));
  const a=useAction();
  const markSaved=useSavedForm({name,description,variant,amount,duration,before,after,extra:options.data});
  if(!editing)return <Button secondary label="Edit listing" onPress={()=>edit(true)}/>;
  return <><Field label="Name" value={name} onChangeText={setName} maxLength={120}/>
    <Field label={kind==='services'?'Package name':'Variant name'} value={variant} onChangeText={setVariant} maxLength={100}/>
    {options.fields(kind==='services')}
    <Field label="Description" multiline value={description} onChangeText={setDescription} maxLength={1200}/>
    <Field label="Price in paise" value={amount} onChangeText={setAmount} keyboardType="number-pad"/>
    {kind==='services'&&<>
      <Field label="Minutes" value={duration} onChangeText={setDuration} keyboardType="number-pad"/>
      <Field label="Preparation" value={before} onChangeText={setBefore} keyboardType="number-pad"/>
      <Field label="Cleanup" value={after} onChangeText={setAfter} keyboardType="number-pad"/></>}
    <Button label="Save changes" disabled={a.busy||!name.trim()||!/^\d+$/.test(amount)} onPress={()=>void a.send('editOffering',{kind,itemId:item.$id,revision:item.$updatedAt,
      ...options.data,name,description,variant,priceMinor:Number(amount),durationMinutes:Number(duration),beforeMinutes:Number(before),afterMinutes:Number(after)}).then(ok=>{if(ok){markSaved();edit(false)}})}/>
    <Button label="Close and keep edits" secondary onPress={()=>edit(false)}/>{a.feedback}</>;
}
export type Coupon = Row & {code:string;enabled:boolean;businessId:string;minimumMinor:number;discountMinor:number;expiresAt:string};
export function Coupons({businessId,manage,choose}:{businessId?:string;manage?:boolean;choose?:(coupon:Coupon)=>void}) {
  const [code,setCode]=useState('');
  const [min,setMin]=useState('');
  const [discount,setDiscount]=useState('');
  const [expires,setExpiry]=useState('');
  usePendingForm(!!(code||min||discount||expires));
  const filter=businessId?Query.equal('businessId',businessId):undefined;
  const rows=useRows<Coupon>('coupons',[...(filter?[filter]:[]),Query.equal('enabled',true)],true,filter);
  const a=useAction();
  const data=rows.data && {...rows.data,pages:rows.data.pages.map(page=>({...page,rows:page.rows.filter(c=>Date.parse(c.expiresAt)>Date.now())}))};
  return <><Subtitle>{manage?'Coupon manager':'Offers and deals'}</Subtitle>
    {manage && businessId && <Card><Field label="Code" autoCapitalize="characters" value={code} onChangeText={setCode} maxLength={24}/>
      <Field label="Minimum order in paise" value={min} onChangeText={setMin} keyboardType="number-pad"/>
      <Field label="Discount in paise" value={discount} onChangeText={setDiscount} keyboardType="number-pad"/>
      <Field label="Expiry date (YYYY-MM-DD)" value={expires} onChangeText={setExpiry}/>
      <Button label="Publish coupon" disabled={a.busy||!code||!expires||!min||!discount} onPress={()=>void a.send('saveCoupon',
        {businessId,code,expires,minimumMinor:Number(min),discountMinor:Number(discount)}).then(ok=>{if(ok){setCode('');setMin('');setDiscount('');setExpiry('');}})}/></Card>}
    <Rows query={{...rows,data}} empty="No current offers." render={row=><Card><Subtitle>{row.code}</Subtitle>
      <Copy>{price(row.discountMinor)} off product orders of {price(row.minimumMinor)} or more. One use per customer.</Copy>
      <Copy>Ends {new Date(row.expiresAt).toLocaleDateString('en-IN',{timeZone:'Asia/Kolkata'})} · IST</Copy>
      {choose && <Button label="Apply coupon" onPress={()=>choose(row)}/>}
      {manage && <Button secondary label="End promotion" disabled={a.busy} onPress={()=>void a.send('pauseCoupon',{recordId:row.$id})}/>}</Card>}/>{a.feedback}</>;
}
export function ReviewItem({review,manager=false,guest=false}:{review:Review;manager?:boolean;guest?:boolean}) {
  const a=useAction();
  const [reply,set]=useState(review.reply??'');
  usePendingForm(manager&&reply!==(review.reply??''));
  return <Card><View style={styles.row}><Stars value={review.rating}/><Copy>Verified purchase</Copy></View><Copy>{review.body}</Copy>
    {review.reply && <Copy>Provider · {review.reply}</Copy>}
    {manager && <><Field label="Public reply" value={reply} onChangeText={set} maxLength={1000} multiline/>
      <Button label="Publish reply" disabled={!reply.trim()||a.busy} onPress={()=>void a.send('replyReview',{recordId:review.$id,body:reply})}/>{a.feedback}</>}
    {!guest && <Report subject={'Review '+review.$id}/>}</Card>;
}
export function Reputation({businessId}:{businessId:string}){
  const filter=Query.equal('businessId',businessId);
  const reviews=useRows<Review>('reviews',[filter],true,filter);
  return <><Title>Customer reviews</Title><Ratings partial={reviews.hasNextPage} rows={reviews.data?.pages.flatMap(p=>p.rows)??[]}/>
    <Rows query={reviews} empty="No reviews yet." render={row=><ReviewItem review={row} manager/>}/></>;
}
export function Ratings({rows,partial}:{rows:Review[];partial?:boolean}) {
  if(!rows.length)return null;
  const average=rows.reduce((sum,r)=>sum+r.rating,0)/rows.length;
  return <Card><View style={styles.row}><Title>{average.toFixed(1)}</Title><Stars value={average}/>
    <Copy>{rows.length} {partial?'recent ':''}{rows.length===1?'review':'reviews'}</Copy></View>
    {[5,4,3,2,1].map(n=>{
      const count=rows.filter(r=>r.rating===n).length;
      return <View key={n} style={styles.row}><Copy>{n} ★</Copy><View style={{flex:1,height:7,borderRadius:5,backgroundColor:'#88A3CE45'}}>
        <View style={{height:7,width:(100*count/rows.length+'%') as `${number}%`,borderRadius:5,backgroundColor:'#5185DD'}}/></View><Copy>{count}</Copy></View>;
    })}</Card>;
}
export function Slots({serviceId,day,version,choose,time}:{serviceId:string;day:string;version?:string;choose:(v:string)=>void;time:string}) {
  const slots=useQuery({queryKey:['slots',serviceId,day,version],enabled:/^\d{4}-\d\d-\d\d$/.test(day),
    queryFn:()=>execute<string[]>('daySlots',{serviceId,day}),retry:false});
  if(!day)return null;
  if(slots.isError)return <><Copy>Could not load time choices. You can enter a time manually.</Copy><Button label="Retry loading times" secondary onPress={()=>void slots.refetch()}/></>;
  return <><Subtitle>Available times · IST</Subtitle>
    {slots.data?.length ? <Strip>{slots.data.map(iso=>{
      const local=new Date(Date.parse(iso)+330*60000).toISOString().slice(11,16);
      return <Choice key={iso} label={local} selected={local===time} choose={()=>choose(local)}/>;
    })}</Strip> : <Copy>{slots.isFetching?'Checking the calendar…':'No times available on this date.'}</Copy>}</>;
}
