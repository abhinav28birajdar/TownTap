import { useState } from 'react';
import {useSavedForm,usePendingForm} from './changes';
import { Linking, Text, View } from 'react-native';
import { coordinate, type Point } from './map-model';
import { Place } from './place';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { account, databaseId, tables, type Business, type MarketRecord, type Message, type RecordKind, type Row } from './backend';
import { AuthenticatorType, Query } from './sdk';
import { useRows } from './realtime';
import { Choice, Line, Strip, usePalette } from './elements';
import { Button, Card, Copy, Field, Rows, styles, Subtitle, Title, useAction } from './ui';
import { catalogKey } from './backend';

type Address = Row & { address: string; label: string; landmark?: string; latitude?: number; longitude?: number };
const formatted = (row: Address) => [row.address,row.landmark].filter(Boolean).join(', ');
function AddressForm({ initial, close }: { initial?: Address; close: () => void }) {
  const [label,setLabel]=useState(initial?.label ?? 'Home');
  const [address,setAddress]=useState(initial?.address ?? '');
  const [landmark,setLandmark]=useState(initial?.landmark ?? '');
  const [pin,setPin]=useState<Point|undefined>(coordinate(initial?.longitude,initial?.latitude));
  const a=useAction();
  useSavedForm({label,address,landmark,pin});
  return <Card><Title>{initial ? 'Edit address' : 'New address'}</Title>
    <Field label="Label" value={label} onChangeText={setLabel} maxLength={48} />
    <Field label="Street and city" multiline value={address} maxLength={390} onChangeText={setAddress} />
    <Field label="Landmark" value={landmark} maxLength={90} onChangeText={setLandmark} />
    <Place value={pin} change={setPin}/>
    <Button label="Save address" disabled={a.busy || !label.trim() || address.trim().length<4} onPress={()=> void a.send('saveAddress',{
      ...(initial ? { addressId:initial.$id } : {}),label,address,landmark,...(pin ? {longitude:pin[0],latitude:pin[1]} : {}) }).then(row=>{if(row) close();})} />
    <Button secondary label="Cancel" onPress={close} />{a.feedback}</Card>;
}
export function Addresses({uid,choose}:{uid:string;choose?:(address:string,pin?:Point)=>void}) {
  const defaultKey=[catalogKey(),uid,'default-address'].join('|');
  const preferred=useQuery({queryKey:['preferred-address',defaultKey],queryFn:()=>AsyncStorage.getItem(defaultKey)});
  const filter=Query.equal('userId',uid);
  const rows=useRows<Address>('addresses',[filter],true,filter);
  const [edit,setEdit]=useState<Address | 'new'>();
  const [remove,setRemove]=useState('');
  const a=useAction();
  const data=rows.data&&{...rows.data,pages:[{...rows.data.pages[0],rows:rows.data.pages.flatMap(p=>p.rows).sort((a,b)=>Number(b.$id===preferred.data)-Number(a.$id===preferred.data))}]};
  if(edit) return <AddressForm initial={edit==='new'?undefined:edit} close={()=>setEdit(undefined)} />;
  return <><Subtitle>Saved addresses</Subtitle>
    <Rows query={{...rows,data}} empty="No saved addresses." render={row=><Card>
      <Subtitle>{row.label}{preferred.data===row.$id?' · Default':''}</Subtitle><Copy>{formatted(row)}</Copy>
      {preferred.data!==row.$id && <Button secondary label="Make default on this device" onPress={()=>void a.run(()=>AsyncStorage.setItem(defaultKey,row.$id))}/>}
      {choose && <Button label="Use this address" onPress={()=>choose(formatted(row),coordinate(row.longitude,row.latitude))} />}
      <View style={styles.row}><Button secondary label="Edit" onPress={()=>setEdit(row)}/>
        <Button secondary disabled={a.busy} label={remove===row.$id?'Confirm removal':'Remove'} onPress={()=>{
          if(remove===row.$id) void a.send('removePrivate',{kind:'addresses',recordId:row.$id},'Address removed.');else setRemove(row.$id);
        }}/></View></Card>}/>
    <Button secondary label="Add address" onPress={()=>setEdit('new')}/>{a.feedback}</>;
}

export function Report({subject}:{subject:string}) {
  const [open,toggle]=useState(false);
  const [detail,change]=useState('');
  usePendingForm(!!detail);
  const a=useAction();
  return <><Button secondary label={open?'Cancel report':'Report an issue'} onPress={()=>toggle(!open)}/>
    {open && <><Field label="Describe what happened" multiline value={detail} onChangeText={change} maxLength={1500}/>
      <Button label="Submit ticket" disabled={a.busy||!detail.trim()} onPress={()=>void a.send('openSupportTicket',{subject,detail},'Ticket sent. Follow it in Support.').then(row=>{if(row){toggle(false);change('');}})}/></>}{a.feedback}</>;
}
export function CloseAccount() {
  const [value,set]=useState('');
  usePendingForm(!!value);
  const a=useAction();
  return <Card><Title>Request account deletion</Title>
    <Copy>Support must review active orders, refunds and records that need to be retained. This request will not immediately delete your account. Export your data first.</Copy>
    <Field label="Type DELETE to confirm the request" value={value} onChangeText={set} autoCapitalize="characters"/>
    <Button label="Submit deletion request" disabled={a.busy||value!=='DELETE'} onPress={()=>void a.send('openSupportTicket',{subject:'Account deletion request',detail:'I request deletion of this account and a review of retained records.'},'Request submitted. Check Support for a response.').then(row=>{if(row)set('');})}/>
    {a.feedback}</Card>;
}
export function TwoFactor() {
  const a=useAction();
  const [secret,show]=useState('');
  const [code,enter]=useState('');
  const p=usePalette();
  const factors=useQuery({queryKey:['mfa'],queryFn:async()=>({...(await account.listMFAFactors()),enabled:(await account.get()).mfa})});
  return <Card><Title>Two-factor authentication</Title>
    {factors.isError ? <Button label="Retry" onPress={()=>void factors.refetch()}/> : !factors.data ? <Copy>Checking account…</Copy> :
      factors.data.enabled ? <Copy>Two-factor authentication is enabled.</Copy> : factors.data.totp ?
      <><Copy>Your authenticator is enrolled. Keep access to it and your verified email before enabling this requirement.</Copy>
        <Button disabled={a.busy} label="Enable two-factor authentication" onPress={()=>void a.run(()=>account.updateMFA({mfa:true}),'Two-factor authentication enabled.')}/></> :
        !secret ? <Button label="Set up authenticator" disabled={a.busy} onPress={()=>void a.run(async()=>show((await account.createMFAAuthenticator({type:AuthenticatorType.Totp})).secret))}/> :
          <><Copy>Enter this setup key in your authenticator app. Keep it private.</Copy><Text selectable style={{color:p.ink}}>{secret}</Text>
            <Field secureTextEntry label="Authenticator code" keyboardType="number-pad" maxLength={6} value={code} onChangeText={enter}/>
            <Button label="Verify authenticator" disabled={a.busy||code.length!==6} onPress={()=>void a.run(async()=>{
              await account.updateMFAAuthenticator({type:AuthenticatorType.Totp,otp:code});show('');enter('');
            })}/></>}
    {a.feedback}</Card>;
}
export function Blocked({uid}:{uid:string}) {
  const a=useAction();
  const filter=Query.equal('userId',uid);
  const rows=useRows<Row & {peerId:string}>('account_blocks',[filter],true,filter);
  return <><Title>Blocked users</Title><Rows query={rows} empty="No blocked accounts." render={row=><Line label={row.peerId} hint="Unblock messages" icon="remove-circle-outline"
    onPress={()=>void a.send('removePrivate',{kind:'account_blocks',recordId:row.$id},'Unblocked.')} />}/>{a.feedback}</>;
}
export function ChatTools({row,kind,uid}:{row:MarketRecord;kind:RecordKind;uid:string}) {
  const a=useAction();
  const [confirm,set]=useState(false);
  const filter=Query.equal('userId',uid);
  const settings=useRows<Row & {archived:boolean}>('conversation_settings',[filter,Query.equal('threadId',row.$id)],true,filter);
  const archived=settings.data?.pages[0].rows[0]?.archived ?? false;
  return <><View style={styles.row}><Button secondary label={archived?'Restore conversation':'Archive conversation'} disabled={a.busy}
    onPress={()=>void a.send('archiveThread',{kind,recordId:row.$id,archived:!archived})}/>
    <Button secondary label={confirm?'Confirm block':'Block messages'} disabled={a.busy} onPress={()=>{
      if(confirm)void a.send('blockPeer',{kind,recordId:row.$id},'Blocked. Manage in Profile.').then(()=>set(false));else set(true);
    }}/></View>{a.feedback}<Report subject={'Conversation '+row.$id}/></>;
}

type Open = (row:MarketRecord,kind:RecordKind,businessMode?:boolean)=>void;
export function PurchaseLink({recordId,uid,open,label}:{recordId:string;uid:string;open:Open;label:string}) {
  const a=useAction();
  return <><Button label={label} secondary disabled={a.busy} onPress={()=>void a.run(async()=>{
    for(const kind of ['bookings','orders'] as const){
      try{
        const row=await tables.getRow<MarketRecord>({databaseId,tableId:kind,rowId:recordId});
        open(row,kind,row.ownerId===uid);return;
      } catch(e){if(![401,403,404].includes((e as {code:number}).code)) throw e;}
    }
    throw new Error('No accessible purchase is linked to this update.');
  })}/>{a.feedback}</>;
}
export function Inbox({uid,open}:{uid:string;open:Open}) {
  const [query,set]=useState('');
  const [archived,toggle]=useState(false);
  const filter=Query.equal('userId',uid);
  const archive=useRows<Row & {threadId:string;archived:boolean}>('conversation_settings',[filter,Query.equal('archived',true)],true,filter);
  const messages=useRows<Message & {threadId:string}>('messages');
  const hidden=new Set(archive.data?.pages.flatMap(p=>p.rows.map(r=>r.threadId)));
  const threads=new Set<string>();
  const results=messages.data?.pages.flatMap(p=>p.rows).filter(m=>{
    if(threads.has(m.threadId)||hidden.has(m.threadId)!==archived||!m.body.toLowerCase().includes(query.trim().toLowerCase()))return false;
    threads.add(m.threadId);return true;
  });
  const unread=messages.data?.pages.flatMap(p=>p.rows).filter(m=>m.senderId!==uid&&!m.readAt)??[];
  return <><Title>Messages</Title>
    <Field label="Search loaded messages" value={query} onChangeText={set}/>
    <Strip>{['Inbox','Archived'].map((s,i)=><Choice key={s} label={s} selected={archived===Boolean(i)} choose={()=>toggle(Boolean(i))}/>)}</Strip>
    {archive.hasNextPage && <Button secondary label="Load older archive settings" onPress={()=>void archive.fetchNextPage()}/>}
    {(archive.error||messages.error)?<Button label="Retry inbox" onPress={()=>{void messages.refetch();void archive.refetch();}}/>:
      results?.length?results.map(m=><Card key={m.threadId}><Subtitle>{m.senderId===uid?'You':'Received'} · {new Date(m.$createdAt).toLocaleDateString()}</Subtitle>
        <Copy>{m.body}</Copy>{unread.some(row=>row.threadId===m.threadId)&&<Subtitle>{unread.filter(row=>row.threadId===m.threadId).length} unread in loaded messages</Subtitle>}<PurchaseLink recordId={m.threadId} uid={uid} open={open} label="Open conversation"/></Card>):
        <Copy>{messages.isPending?'Loading messages…':'No conversations here. Use a booking or an order to start a conversation.'}</Copy>}
    {messages.hasNextPage && <Button secondary label="Load more" disabled={messages.isFetchingNextPage} onPress={()=>void messages.fetchNextPage()}/>}</>;
}
export function SavedListings({uid,open}:{uid:string;open:(item:Business)=>void}) {
  const a=useAction();
  const filter=Query.equal('userId',uid);
  const items=useRows<Row & {name:string;businessId:string;kind:string}>('saved_items',[filter],true,filter);
  return <><Subtitle>Saved services and products</Subtitle><Rows query={items} empty="No saved listings." render={item=>
    <Card><Subtitle>{item.name}</Subtitle><Copy>{item.kind}</Copy>
      <Button label="View business" onPress={()=>void a.run(async()=>open(await tables.getRow<Business>({databaseId,tableId:'businesses',rowId:item.businessId})))}/>
      <Button label="Remove" secondary onPress={()=>void a.send('removePrivate',{kind:'saved_items',recordId:item.$id})}/></Card>}/>{a.feedback}</>;
}
export function Directions({destination}:{destination:string}) {
  const a=useAction();
  return <><Button label="Directions" secondary onPress={()=>void a.run(()=>Linking.openURL('https://www.google.com/maps/dir/?api=1&travelmode=driving&dir_action=navigate&destination='+encodeURIComponent(destination)))}/>{a.feedback}</>;
}
