import {useState} from 'react';
import {Platform} from 'react-native';
import {useQuery} from '@tanstack/react-query';
import {execute,type MarketRecord,type Row} from './backend';
import {usePendingForm} from './changes';
import {useRow} from './realtime';
import {Button,Copy,Field,price,Subtitle,useAction} from './ui';
import {Receipt} from './purchase';

type Payment=Row&{status:string;amountMinor:number;refundedMinor:number;paidAt?:string;revision:string;reason?:string;refundMinor?:number};
const key=process.env.EXPO_PUBLIC_STRIPE_PUBLISHABLE_KEY;
export function BookingPayment({row,customer}:{row:MarketRecord;customer:boolean}){
  const a=useAction();
  const api=useQuery({queryKey:['capabilities'],queryFn:()=>execute<{payments?:'test'|'live'}>('capabilities'),staleTime:60000,retry:false});
  const mode=api.data?.payments;
  const card=row.paymentMethod==='stripe';
  const payment=useRow<Payment>('booking_payments',row.$id,card);
  const [reason,describe]=useState('');
  const [value,set]=useState('');
  const [approval,ask]=useState('');
  const [notice,report]=useState('');
  usePendingForm(!!(value||reason));
  const item=payment.data;
  const eligible=customer&&mode&&key?.startsWith('pk_'+mode+'_')&&Platform.OS!=='web'&&
    row.status==='pending'&&!row.proposedAt&&!!row.priceMinor&&Date.parse(row.startAt??'')>Date.now();
  const recordId=row.$id;
  const check=()=>execute<{status:string}>('paymentRefresh',{recordId});
  const checkout=async()=>{
    if(!key||!eligible)return;
    report('');
    const {payForVisit}=await import('./stripe-sheet');
    const {clientSecret}=await execute<{clientSecret:string}>('startPayment',{recordId});
    const submitted=await payForVisit(key,clientSecret);
    report(submitted?'Waiting for payment verification.':'Checkout closed. Resume or switch to cash.');
    const result=await check();
    if(result.status==='paid')report('');
  };
  const remaining=item?item.amountMinor-item.refundedMinor:0;
  const amountMinor=/^\d{1,8}(\.\d{1,2})?$/.test(value)?Math.round(Number(value)*100):0;
  const retry=item?.status==='refunding';
  const refund=async()=>{
    if(!item)return;
    await execute('issueCardRefund',{recordId,amountMinor:retry?item.refundMinor??0:amountMinor,revision:item.revision});
    ask('');set('');
  };
  if(!eligible&&!card&&!notice)return null;
  return <>
    <Subtitle>Card payment{mode==='test'?' · Test mode':''}</Subtitle>
    {eligible&&!card&&<Copy>Pay now to confirm this time slot or keep your cash request. Check the booking policy before paying.</Copy>}
    {card&&item&&<>
      <Copy>{price(item.amountMinor)} · {item.status.replaceAll('_',' ')}</Copy>
      {!!item.refundedMinor&&<Copy>Returned to card · {price(item.refundedMinor)}</Copy>}
      {item.paidAt&&<Receipt row={row} card={item}/>}
    </>}
    {card&&payment.isError&&<Copy>Payment details unavailable. Check again before making another payment.</Copy>}
    {eligible&&(!card||item&&['creating','pending','failed'].includes(item.status))&&
      <Button label={card?'Resume checkout':'Pay by card · '+price(row.priceMinor!)} disabled={a.busy} onPress={()=>void a.run(checkout)}/>}
    {card&&<Button label="Check payment status" secondary disabled={a.busy} onPress={()=>void a.run(async()=>{await check();report('');await payment.refetch()})}/>}
    {card&&item&&!item.paidAt&&row.status==='pending'&&<>
      <Copy>End checkout before changing the booking. This keeps the original cash request open.</Copy>
      <Button secondary label="End checkout and use cash" disabled={a.busy} onPress={()=>void a.run(async()=>{await execute('cancelPayment',{recordId});report('')})}/>
    </>}
    {card&&item?.paidAt&&remaining>0&&['cancelled','completed','rejected'].includes(row.status)&&<>
      <Subtitle>Card refund</Subtitle>
      {item.reason?<Copy>Customer request · {item.reason}</Copy>:customer&&<>
        <Field label="Reason for refund" maxLength={500} value={reason} onChangeText={describe}/>
        <Button label="Request card refund" disabled={a.busy||!reason.trim()} onPress={()=>void a.run(async()=>{
          await execute('requestCardRefund',{recordId,reason});describe('');
        })}/>
      </>}
      {!customer&&!!item.reason&&<>
        {!retry&&<Field label={'Amount in INR · up to '+price(remaining)} value={value} keyboardType="decimal-pad" onChangeText={v=>{set(v);ask('')}}/>}
        <Button disabled={a.busy||(!retry&&(amountMinor<1||amountMinor>remaining))}
          label={retry?'Check submitted refund':approval===item.revision?'Confirm refund · '+price(amountMinor):'Review refund'}
          onPress={()=>{if(retry||approval===item.revision)void a.run(refund);else ask(item.revision)}}/>
      </>}
    </>}
    {!!notice&&!item?.paidAt&&<Copy>{notice}</Copy>}
    {a.feedback}
  </>;
}
