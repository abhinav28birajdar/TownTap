import { Ionicons } from '@expo/vector-icons';
import { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { execute, type MarketRecord, type RecordKind, type Row } from './backend';
import { usePalette } from './elements';
import { Button, Card, Copy, Field, Rows, styles, Subtitle, useAction } from './ui';
import { useRows } from './realtime';
import { Query } from './sdk';

export function Timeline({row,kind}:{row:MarketRecord;kind:RecordKind}){
  const p=usePalette();
  const steps=kind==='bookings'?['pending','confirmed','in_progress','completed']:
    ['pending','confirmed','preparing','ready',...(row.paymentMethod==='cash_on_delivery'?['out_for_delivery']:[]),'completed'];
  const current=steps.indexOf(row.status);
  if(current<0)return <Copy>{row.status.replaceAll('_',' ')}</Copy>;
  const names:Record<string,string>={pending:kind==='orders'?'Order placed':'Booking requested',confirmed:'Confirmed',in_progress:'Service in progress',
    preparing:'Preparing',ready:row.paymentMethod==='cash_on_delivery'?'Ready to dispatch':'Ready for pickup',out_for_delivery:'On the way',completed:kind==='orders'?(row.paymentMethod==='cash_on_delivery'?'Delivered':'Collected'):'Service completed'};
  return <View style={styles.stack}>
    <View style={styles.row}>
      <Ionicons name={current===steps.length-1?'checkmark-circle':'time-outline'} size={24} color={p.accent}/>
      <Subtitle>{names[row.status]}</Subtitle>
    </View>
    <View style={{flexDirection:'row',gap:5}}>
      {steps.map((step,i)=><View key={step} style={{flex:1,borderRadius:5,height:6,backgroundColor:i>current?p.line:i===current?p.accent:'#21AC8D'}}/>)}
    </View>
    {current<steps.length-1&&<Copy>Next · {names[steps[current+1]]}</Copy>}
  </View>;
}

type Dispatch=Row & {body:string;senderId:string};
export function CourierChat({row,uid}:{row:MarketRecord;uid:string}){
  const a=useAction();
  const [message,write]=useState('');
  const [open,toggle]=useState(false);
  const filter=Query.equal('orderId',row.$id);
  const thread=useRows<Dispatch>('delivery_messages',[filter,Query.equal('deliveryId',row.deliveryId!)],open,filter);
  const partner=useQuery({queryKey:['courier',row.$id,row.deliveryId],queryFn:()=>execute<{name:string;vehicle?:string}>('deliveryContact',{recordId:row.$id}),retry:false});
  const driver=uid===row.deliveryId;
  return <Card>
    <Subtitle>{driver?'Customer':partner.data?.name||'Delivery partner'}</Subtitle>
    {!driver&&partner.data?.vehicle&&<Copy>{partner.data.vehicle}</Copy>}
    <Button secondary label={open?'Close delivery chat':driver?'Chat with customer':'Chat with delivery partner'} onPress={()=>toggle(!open)}/>
    {open&&<>
      <Copy>Coordinate the handoff here. Keep your verification code private until the order arrives.</Copy>
      <Field label="Delivery message" value={message} maxLength={500} onChangeText={write}/>
      <Button label="Send" disabled={a.busy||!message.trim()} onPress={()=>void a.send('deliveryMessage',{recordId:row.$id,deliveryId:row.deliveryId!,body:message},'').then(ok=>{if(ok)write('');})}/>
      {a.feedback}
      <Rows query={thread} empty="No messages yet." render={entry=><View style={styles.stack}>
        <Subtitle>{entry.senderId===uid?'You':driver?'Customer':'Courier'}</Subtitle>
        <Copy>{entry.body}</Copy><Copy>{new Date(entry.$createdAt).toLocaleString()}</Copy>
      </View>}/>
    </>}
  </Card>;
}
