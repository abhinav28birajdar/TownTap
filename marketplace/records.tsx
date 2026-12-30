import {BookingPayment} from './payments';
import {VisitTracking} from './visit';
import {LoadAll} from './pagination';
import {usePendingForm} from './changes';
import { DispatchBoard, OfferDelivery, useWorkflows } from './dispatch';
import { DirectMessage, RatePurchase, Receipt, ReturnOrder } from './purchase';
import { PhotoPicker, Attachment, Photos } from './media';
import { matches } from './activity';
import { Choice, Strip, Badge } from './elements';
import { ChatTools, Directions, Report } from './personal';
import * as GPS from 'expo-location';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Share, View } from 'react-native';
import { execute, type Location, type MarketRecord, type Message, type Row, type RecordKind, type Refund } from './backend';
import { appointmentTime, ScheduleFields } from './discovery';
import { DeliveryHistory } from './team';
import { Timeline, CourierChat } from './fulfillment';
import { Tracking } from './tracking';
import { activeBackgroundOrder, backgroundSupported, startBackgroundSharing, stopBackgroundSharing } from './delivery-task';
import { useConnection, useManagedRecord, useRow, useRows } from './realtime';
import { useChatActivity } from './chat-activity';
import { Query } from './sdk';
import { Button, Card, Copy, Field, price, Rows, styles, Subtitle, Title, useAction } from './ui';

export function MyRecords({ uid, delivery, open, money=false,initialOrders=false,reviews=false }: {
  reviews?:boolean;
  initialOrders?:boolean;
  money?:boolean; uid: string; delivery?: boolean; open: (row: MarketRecord, kind: RecordKind) => void;
}) {
  const enhanced=useWorkflows();
  const [history,showHistory]=useState(false);
  const [key,choose]=useState(reviews?'Completed':money?'Received':'All');
  const [kind,setKind]=useState<RecordKind>(delivery||initialOrders?'orders':'bookings');
  const filter = Query.equal(delivery ? 'deliveryId' : 'customerId', uid);
  const records=useRows<MarketRecord>(kind,[filter],!history,filter);
  if(delivery&&history)return <><Title>Delivery history</Title><Button secondary label="Current assignments" onPress={()=>showHistory(false)}/><DeliveryHistory/></>;
  const data=records.data&&{...records.data,pages:records.data.pages.map(page=>({...page,rows:page.rows.filter(r=>matches(r,key))}))};
  return <>
    <Title>{reviews?'Reviews & feedback':money?'Transactions':delivery?'Assigned deliveries':kind==='bookings'?'My bookings':'My orders'}</Title>
    {!delivery&&<Strip>{(['bookings','orders'] as const).map(k=><Choice key={k} selected={kind===k} label={k==='bookings'?'Bookings':'Orders'} choose={()=>setKind(k)}/>)}</Strip>}
    {delivery&&enhanced&&<DispatchBoard uid={uid}/>}
    {delivery&&<Button label="Delivery history & cash" secondary onPress={()=>showHistory(true)}/>}
    {!delivery&&!reviews&&<Strip>{(money?['Received','Outstanding']:['All','Upcoming','Active','Completed','Cancelled','Exceptions']).map(k=><Choice key={k} selected={key===k} label={k} choose={()=>choose(k)}/>)}</Strip>}
    <Rows query={{...records,data}} empty={records.hasNextPage?'No matches yet. Load more records.':delivery?'No deliveries assigned.':'No matching records.'} render={row=>reviews?<><Subtitle>{row.name}</Subtitle><ReviewForm row={row} kind={kind}/></>:<RecordCard row={row} open={()=>open(row,kind)}/>}/>
  </>;
}

export function RecordCard({ row, open }: { row: MarketRecord; open: () => void }) {
  return <Card>
    <View style={styles.row}><Badge icon={row.startAt?'calendar-outline':'bag-handle-outline'}/><View style={{flex:1}}><Subtitle>{row.name}</Subtitle></View></View>
    <Copy>{row.status.replaceAll('_', ' ')} · {price(row.priceMinor ?? row.totalMinor ?? 0)}</Copy>
    {row.startAt && <Copy>{new Date(row.startAt).toLocaleString()}</Copy>}
    <Button label="View details" onPress={open} />
  </Card>;
}

function InstructionEditor({row}:{row:MarketRecord}){
  const [editing,edit]=useState(false);
  const [text,set]=useState(row.instructions??'');
  const a=useAction();
  return <>
    <Button secondary label={editing?'Cancel edit':'Update instructions'} onPress={()=>edit(!editing)}/>
    {editing&&<>
      <Field label="Order instructions" multiline value={text} maxLength={320} onChangeText={set}/>
      <Button label="Save instructions" disabled={a.busy} onPress={()=>void a.send('updateInstructions',{recordId:row.$id,instructions:text,revision:row.$updatedAt}).then(ok=>{if(ok)edit(false);})}/>
    </>}{a.feedback}
  </>;
}

function Conversation({ row, uid, kind, focusMessageId, onFocusMessageUnavailable }: {
  row: MarketRecord; uid: string; kind: RecordKind; focusMessageId?: string; onFocusMessageUnavailable?: () => void;
}) {
  const filter = Query.equal('threadId', row.$id);
  const messages = useRows<Message>('messages', [filter], true, filter);
  const focusedMessage = useRow<Message>('messages', focusMessageId ?? '', Boolean(focusMessageId));
  const [body, setBody] = useState('');
  const [search,find]=useState('');
  const [media,onlyMedia]=useState(false);
  const { peerStatus, typing } = useChatActivity(row, uid, kind);
  const [photoId,setPhotoId]=useState('');
  const [adding,attach]=useState(false);
  const thread={kind,recordId:row.$id};
  const [editing, setEditing] = useState('');
  usePendingForm(!!(body.trim()||photoId));
  const [details,showDetails]=useState(false);
  const [deleting, setDeleting] = useState('');
  const action = useAction();
  useEffect(() => {
    if (!focusMessageId || focusedMessage.isPending || !onFocusMessageUnavailable) return;
    if (focusedMessage.isError || focusedMessage.data === null ||
      (focusedMessage.data && focusedMessage.data.threadId !== row.$id)) onFocusMessageUnavailable();
  }, [focusMessageId, focusedMessage.data, focusedMessage.isError, focusedMessage.isPending, onFocusMessageUnavailable, row.$id]);
  const otherMessages = messages.data ? {
    ...messages,
    data: { ...messages.data, pages: messages.data.pages.map(page => ({
      ...page, rows: page.rows.filter(message => message.$id !== focusMessageId && (!media || !!message.photoId) && message.body.toLowerCase().includes(search.trim().toLowerCase())),
    })) },
  } : messages;
  const send = async () => {
    const result = editing ? await action.send('editMessage', { messageId: editing, body }, '')
      : await action.send('message', { kind, recordId: row.$id, body:body.trim()||'Photo',...(photoId?{photoId}:{}) }, '');
    if (result) { if(!editing){setPhotoId("");attach(false);} typing(false); setBody(''); setEditing(''); }
  };
  return <>
    <Subtitle>Messages</Subtitle><ChatTools row={row} kind={kind} uid={uid}/>
    <Button label={details?'Hide conversation details':'Conversation details'} secondary onPress={()=>showDetails(!details)}/>
    {details&&<Card><Subtitle>{row.name}</Subtitle><Copy>{kind==='bookings'?'Booking':'Order'} · {row.$id}</Copy>
      <Copy>Between you and the {row.customerId===uid?'business owner':'customer'}. Created {new Date(row.$createdAt).toLocaleDateString()}.</Copy>
      <Copy>{messages.data?.pages.flatMap(p=>p.rows).filter(m=>m.photoId).length??0} shared photos{messages.hasNextPage?' on loaded pages':''}</Copy>
      <Button label="Browse shared media" secondary onPress={()=>{onlyMedia(true);find('')}}/></Card>}
    {peerStatus && <Copy>{peerStatus}</Copy>}
    {focusMessageId && focusedMessage.data?.threadId === row.$id && <Card>
      <Subtitle>Opened from notification</Subtitle>{focusedMessage.data.photoId&&<Attachment thread={thread} messageId={focusedMessage.data.$id}/>}
      <Copy>{focusedMessage.data.body}</Copy><Copy>{new Date(focusedMessage.data.$createdAt).toLocaleString()}</Copy>
    </Card>}
    <Card>
      <Field label="Message" value={body} editable={!action.busy} onChangeText={value => {
        setBody(value);
        typing(Boolean(value.trim()));
      }} onBlur={() => typing(false)} maxLength={2000} multiline />
      {!editing&&(photoId?<Button label="Remove attached photo" secondary onPress={()=>setPhotoId('')}/>:<>
        <Button secondary label={adding?'Close attachments':'Attach a photo'} onPress={()=>attach(!adding)}/>
        {adding&&<PhotoPicker thread={thread} onSaved={id=>{setPhotoId(id??'');attach(false);}}/>}</>)}
      <Button label={editing ? 'Save edited message' : 'Send message'} onPress={() => void send()} disabled={(!body.trim() && (!photoId||!!editing)) || action.busy} />
      {editing && <Button secondary label="Cancel edit" onPress={() => { setBody(''); setEditing(''); }} />}
      {action.feedback}
    </Card>
    <Card><Field label="Search messages" placeholder="Search conversation" value={search} onChangeText={find}/>
      <Choice label="Shared photos" icon="images-outline" selected={media} choose={()=>onlyMedia(!media)}/></Card>
    <LoadAll query={messages} label={media?'Find all shared photos':'Search entire conversation'}/>
    {(!!search||media)&&messages.hasNextPage&&<Copy>Results cover the messages loaded so far.</Copy>}
    <Rows query={otherMessages} empty={search||media?messages.hasNextPage?'No matches yet. Search the entire conversation.':'No matching messages.':'No messages in this conversation.'} render={message => <Card>
      <Subtitle>{message.senderId === uid ? 'You' : row.customerId === uid ? 'Business' : 'Customer'}</Subtitle>
      {message.photoId&&<Attachment thread={thread} messageId={message.$id}/>}<Copy>{message.body}</Copy><Copy>{new Date(message.$createdAt).toLocaleString()}</Copy>
      {message.senderId === uid ? <Copy>{message.readAt ? 'Read' : 'Sent'}</Copy> :
        !message.readAt && <Button secondary label="Mark message as read" disabled={action.busy} onPress={() =>
          void action.send('readMessage', { kind, recordId: row.$id, messageId: message.$id, revision: message.$updatedAt }, '')} />}
      {message.senderId === uid && <View style={styles.row}>
        <Button secondary label="Edit" disabled={action.busy} onPress={() => { setEditing(message.$id); setBody(message.body); setDeleting(''); }} />
        <Button secondary label={deleting === message.$id ? 'Confirm deletion' : 'Delete'} disabled={action.busy} onPress={() => {
          if (deleting !== message.$id) { setDeleting(message.$id); return; }
          void action.send('deleteMessage', { messageId: message.$id }, '').then(ok => {
            if (ok) { setDeleting(''); if (editing === message.$id) { setEditing(''); setBody(''); } }
          });
        }} />
        {deleting === message.$id && <Button secondary label="Keep message" onPress={() => setDeleting('')} />}
      </View>}
    </Card>} />
  </>;
}

function LiveLocation({ row, canShare }: { row: MarketRecord; canShare: boolean }) {
  const orderId=row.$id;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
  const position = useRow<Location>('live_locations', orderId);
  const [sharing, setSharing] = useState(false);
  const [background, setBackground] = useState(false);
  const [status, setStatus] = useState('');
  const connection = useConnection();
  const offline = connection === 'offline';
  const last = useRef(0);
  const shareAction = useAction();
  useEffect(() => {
    if (!canShare) return;
    let active = true;
    void activeBackgroundOrder().then(id => { if (active) setBackground(id === orderId); }).catch(() => {});
    return () => { active = false; };
  }, [canShare, orderId]);
  useEffect(() => {
    if (!sharing || !canShare || offline) return;
    let active = true;
    let subscription: GPS.LocationSubscription | undefined;
    const begin = async () => {
      const permission = await GPS.requestForegroundPermissionsAsync();
      if (!active) return;
      if (!permission.granted) throw new Error('Allow location access to share delivery updates.');
      subscription = await GPS.watchPositionAsync({ accuracy: GPS.Accuracy.Balanced, timeInterval: 15000, distanceInterval: 20 }, ({ coords, timestamp }) => {
        const now = Date.now();
        if (!active || now - last.current < 15000) return;
        last.current = now;
        void execute('sendLocation', { recordId: orderId, latitude: coords.latitude, longitude: coords.longitude, capturedAt: timestamp, accuracy: coords.accuracy ?? -1 })
          .then(() => { if (active) setStatus('Location shared.'); })
          .catch(() => { if (active) setStatus('Could not share the latest location.'); });
      });
      if (!active) subscription.remove();
    };
    void begin().catch(error => { if (active) { setStatus(error.message); setSharing(false); } });
    return () => { active = false; subscription?.remove(); };
  }, [canShare, offline, orderId, sharing]);
  return <Card>
    <Subtitle>Delivery location</Subtitle>
    <Tracking row={row} position={position.data} driver={canShare} fresh={Boolean(position.data && !position.error && !offline && now - Date.parse(position.data.recordedAt) <= 90000)}/>
    {position.data ? <>
      {(offline || position.error || now - Date.parse(position.data.recordedAt) > 90000) &&
        <Copy>Last known location. Waiting for a fresh GPS update.</Copy>}
      <Copy>{position.data.latitude.toFixed(5)}, {position.data.longitude.toFixed(5)}</Copy>
      <Copy>Updated {new Date(position.data.recordedAt).toLocaleString()}</Copy>
    </> : <Copy>{position.error ? 'Could not load the delivery location.' : 'Location has not been shared yet.'}</Copy>}
    {canShare && <>
      <Button label={sharing ? 'Stop sharing' : 'Share GPS while on this screen'} disabled={background || shareAction.busy} secondary={sharing} onPress={() => {
        setSharing(!sharing);
        if (sharing) void shareAction.send('stopLocation', { recordId: orderId }, 'Location removed.');
      }} />
      {backgroundSupported && <Button label={background ? 'Stop background sharing' : 'Share GPS in background'} secondary disabled={shareAction.busy}
        onPress={() => void shareAction.run(async () => {
          if (background) {
            await stopBackgroundSharing();
            setBackground(false);
            await execute('stopLocation', { recordId: orderId });
          }
          else {
            setSharing(false);
            await startBackgroundSharing(orderId);
          }
          setBackground(!background);
        })} />}
      {shareAction.feedback}
      {status ? <Copy>{status}</Copy> : null}
    </>}
  </Card>;
}

function CashRefund({ row, kind, customer }: { row: MarketRecord; kind: RecordKind; customer: boolean }) {
  const filter = Query.equal('recordId', row.$id);
  const query = useRows<Refund>('refund_requests', [filter, Query.equal('kind', kind)], true, filter);
  const enhanced=useWorkflows();
  const refund = query.data?.pages[0].rows[0];
  const [note, setNote] = useState('');
  const action = useAction();
  usePendingForm(!!note&&(!refund||refund.status==='requested'));
  if (query.isPending) return <ActivityIndicator accessibilityLabel="Loading refund request" />;
  if (query.isError) return <Button label="Retry refund lookup" onPress={() => void query.refetch()} />;
  if (!customer && !refund) return null;
  return <Card>
    <Subtitle>Cash refund</Subtitle>
    {refund && <>
      <Copy>{price(refund.amountMinor)} ({refund.status})</Copy>
      <Copy>{refund.reason}</Copy>
      {refund.decisionNote && <Copy>Business response: {refund.decisionNote}</Copy>}
      {refund.status === 'approved' && <>
        <Copy>{refund.receivedAt?'Customer confirmed the refund.':refund.repaidAt?'Business recorded repayment. Waiting for customer confirmation.':'Arrange cash repayment with the business.'}</Copy>
        {enhanced&&!refund.receivedAt&&customer===!!refund.repaidAt&&<Button disabled={action.busy}
          label={customer?'I received my refund':'I returned the cash'} onPress={()=>void action.send('refundTransfer',{refundId:refund.$id})}/>}
      </>}
    </>}
    {customer && !refund && <>
      <Field label="Reason for requesting a full refund" value={note} onChangeText={setNote} maxLength={500} multiline />
      <Button label="Request refund" disabled={action.busy || !note.trim()} onPress={() =>
        void action.send('requestRefund', { kind, recordId: row.$id, reason: note })} />
    </>}
    {!customer && refund?.status === 'requested' && <>
      <Field label="Response to customer" value={note} onChangeText={setNote} maxLength={500} multiline />
      {(['approved', 'declined'] as const).map(status => <Button key={status}
        label={status === 'approved' ? 'Approve refund request' : 'Decline refund request'}
        disabled={action.busy || !note.trim()} onPress={() =>
          void action.send('decideRefund', { refundId: refund.$id, status, note })} />)}
    </>}
    {action.feedback}
  </Card>;
}

function ReviewForm({ row, kind }: { row: MarketRecord; kind: RecordKind }) {
  const query = useRow<Row & {rating:number;body:string}>('reviews', row.$id);
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState('');
  const action = useAction();
  if (query.isPending) return <ActivityIndicator accessibilityLabel="Checking review" />;
  if (query.data) return <EditReview initial={query.data} kind={kind} />;
  if (query.error) return <Button label="Retry review lookup" onPress={() => void query.refetch()} />;
  return <Card>
    <Subtitle>Review your purchase</Subtitle>
    <View style={styles.row}>{[1, 2, 3, 4, 5].map(value => <Button key={value} label={String(value)} secondary={rating !== value} onPress={() => setRating(value)} />)}</View>
    <Field label="Review" value={body} onChangeText={setBody} maxLength={1000} multiline />
    <Button label="Submit review" disabled={!rating || !body.trim() || action.busy}
      onPress={() => void action.send('review', { kind, recordId: row.$id, rating, body })} />
    {action.feedback}
  </Card>;
}

function EditReview({initial,kind}:{initial:Row & {body:string;rating:number};kind:RecordKind}){
  const [edit,set]=useState(false);
  const [remove,ask]=useState(false);
  const [body,change]=useState(initial.body);
  const [rating,rate]=useState(initial.rating);
  const a=useAction();
  return <Card><Subtitle>Your review · {initial.rating} / 5</Subtitle><Copy>{initial.body}</Copy>
    {!edit?<Button label="Edit review" secondary onPress={()=>set(true)}/>:<>
      <Strip>{[1,2,3,4,5].map(n=><Choice key={n} label={String(n)} selected={rating===n} choose={()=>rate(n)}/>)}</Strip>
      <Field label="Review" value={body} onChangeText={change} maxLength={1000} multiline/>
      <Button label="Save review" disabled={a.busy||!body.trim()} onPress={()=>void a.send('editReview',{recordId:initial.$id,kind,body,rating}).then(ok=>{if(ok)set(false);})}/>
      <Button label="Cancel" secondary onPress={()=>set(false)}/></>}
      {!edit&&<Button secondary label={remove?'Confirm delete review':'Delete review'} disabled={a.busy} onPress={()=>remove?void a.send('deleteReview',{kind,recordId:initial.$id,revision:initial.$updatedAt}):ask(true)}/>}
      {remove&&<Button secondary label="Keep review" onPress={()=>ask(false)}/>}{a.feedback}</Card>;
}

export function RecordDetail({ initial, kind, uid, businessMode, back, again, initialMessageId, onFocusMessageUnavailable }: {
  again?: (row:MarketRecord)=>void; initial: MarketRecord; kind: RecordKind; uid: string; businessMode: boolean; back: () => void;
  initialMessageId?: string; onFocusMessageUnavailable?: () => void;
}) {
  const enhanced=useWorkflows();
  const customer = initial.customerId === uid && !businessMode;
  const assigned = initial.deliveryId === uid && !businessMode;
  const directlyReadable = initial.ownerId === uid || customer || assigned;
  const live = useRow<MarketRecord>(kind, initial.$id, directlyReadable);
  const managed = useManagedRecord(initial.businessId, kind, initial.$id, businessMode && !directlyReadable);
  const [snapshot, setSnapshot] = useState(initial);
  const current = live.data ?? managed.data;
  const row = current && Date.parse(current.$updatedAt) >= Date.parse(snapshot.$updatedAt) ? current : snapshot;
  const [reason, setReason] = useState('');
  const [confirming, setConfirming] = useState('');
  const [code,enterCode]=useState('');
  const handoff=useRow<Row & {code:string}>('handoff_codes',row.$id,customer&&!!row.handoffRequired&&['ready','out_for_delivery'].includes(row.status));
  const eventFilter = Query.equal('recordId', row.$id);
  const timeline = useRows<Row & { event: string; note?: string }>('record_events',
    [eventFilter, Query.equal('kind', kind)], customer || initial.ownerId === uid, eventFilter);
  const [staffId, setStaffId] = useState('');
  const [deliveryId, setDeliveryId] = useState('');
  const [moving, setMoving] = useState(false);
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const action = useAction();
  usePendingForm(!!((moving&&(date||time))||(confirming&&(reason||code))));
  const change = async (status: string) => {
    const updated = await action.send<MarketRecord>('changeStatus', { kind, recordId: row.$id, status, reason, deliveryId: deliveryId.trim(), ...(row.handoffRequired&&status==='completed'?{code}: {}) });
    if (updated) {
      setSnapshot(updated);
      setConfirming('');setReason('');enterCode('');
      if (assigned && ['completed', 'delivery_failed'].includes(status)) {
        const activeOrder = await activeBackgroundOrder().catch(() => null);
        if (activeOrder === row.$id) void stopBackgroundSharing().catch(() => {});
      }
    }
  };
  if(assigned&&live.isError&&[401,403,404].includes((live.error as {code?:number})?.code??0)&&snapshot.status==='out_for_delivery'){
    return <Card><Title>Delivery unavailable</Title><Button label="Back" onPress={back}/></Card>;
  }
  if ((live.data === null && !(assigned&&['completed','delivery_failed'].includes(snapshot.status))) || (managed.error && [401, 403, 404].includes((managed.error as { code?: number }).code ?? 0))) {
    return <Card><Title>Record unavailable</Title><Button label="Back" onPress={back} /></Card>;
  }
  if (assigned && row.deliveryId!==uid && row.status==='out_for_delivery') return <Card><Title>Delivery reassigned</Title><Button label="Back" onPress={back}/></Card>;
  const assignedStaff = businessMode && row.staffId === uid;
  const checkingOut = row.paymentMethod==='stripe' && row.status==='pending';
  const isDelivery = row.paymentMethod === 'cash_on_delivery';
  return <>
    <Button label="Back" secondary onPress={back} />
    <Card>
      <Title>{row.name}</Title>
      <Timeline row={row} kind={kind}/>
      <Copy>Reference · {row.$id}</Copy>
      {!!row.staffName&&<Copy>Professional · {row.staffName}</Copy>}
      {row.deliverAt&&<Copy>Scheduled delivery · {new Date(row.deliverAt).toLocaleString()}</Copy>}
      {!!row.deliveryStage&&['ready','out_for_delivery','delivery_failed'].includes(row.status)&&<Copy>Courier · {row.deliveryStage.replaceAll('_',' ')}</Copy>}
      {!!row.deliveryFeeMinor&&<Copy>Delivery fee · {price(row.deliveryFeeMinor)}</Copy>}
      {(customer||row.ownerId===uid)&&<>
        {row.paymentMethod!=='stripe'&&<Receipt row={row}/>}
        {kind==='bookings'&&<BookingPayment row={row} customer={customer}/>}
      </>}
      {(assignedStaff||customer)&&!!row.staffId&&['confirmed','preparing','ready','in_progress'].includes(row.status)&&
        <DirectMessage kind={kind} recordId={row.$id} label={customer?'Message assigned staff':'Message customer'}/>}

      {customer&&row.handoffRequired&&['ready','out_for_delivery'].includes(row.status)&&<>
        <Subtitle>{isDelivery?'Delivery':'Pickup'} verification</Subtitle>
        <Copy>Share this code only when you have the order.</Copy>
        {handoff.data?<Title>{handoff.data.code}</Title>:<Button label="Reload code" secondary onPress={()=>void handoff.refetch()}/>}
      </>}
      {row.address&&<><Copy>{row.address}</Copy>{businessMode&&<Directions destination={row.address}/>}</>}
      {row.discountMinor ? <Copy>Discount · {price(row.discountMinor)}</Copy> : null}
      {assigned&&row.deliveryAddress&&row.status==='out_for_delivery'&&<Directions destination={row.deliveryAddress}/>}
      {customer&&again&&['completed','cancelled','returned','rejected'].includes(row.status)&&<Button secondary label={kind==='orders'?'Reorder':'Rebook service'} onPress={()=>again(row)}/>}
      {(customer||businessMode)&&row.cashReceivedAt&&<Button secondary label="Share cash receipt" onPress={()=>void action.run(()=>Share.share({message:['TownTap • Cash receipt',row.name,row.$id,price(row.totalMinor??row.priceMinor??0),new Date(row.cashReceivedAt!).toLocaleString(),row.paymentMethod.replaceAll('_',' ')].join('\n')}))}/>}
      {kind==='bookings'&&(customer||row.ownerId===uid)&&<Photos label="Reference images" kind="reference" recordId={row.$id} change={customer&&['pending','confirmed'].includes(row.status)}/>}
      {isDelivery&&(assigned||customer||row.ownerId===uid)&&['out_for_delivery','completed'].includes(row.status)&&(!assigned||row.status==='out_for_delivery')&&<Photos label="Proof of delivery" kind="proof" recordId={row.$id} change={assigned}/>}
      {customer&&row.status==='pending'&&kind==='orders'&&<InstructionEditor row={row}/>}
      {customer&&<Report subject={'Purchase dispute '+row.$id}/>}
        {kind === 'orders' && (row.items
          ? (JSON.parse(row.items) as { productId: string; name: string; priceMinor: number; quantity: number }[]).map(line =>
              <Copy key={line.productId}>{line.quantity} × {line.name} · {price(line.priceMinor * line.quantity)}</Copy>)
          : <Copy>Quantity {row.quantity}</Copy>)}
      <Copy>{price(row.priceMinor ?? row.totalMinor ?? 0)} · {row.paymentMethod.replaceAll('_', ' ')}</Copy>
      {row.cashReceivedAt
        ? <Copy>Cash received · {new Date(row.cashReceivedAt).toLocaleString()}</Copy>
        : row.paymentMethod!=='stripe' && row.status === 'completed' && <Copy>Cash receipt awaiting confirmation</Copy>}
      {row.paymentMethod!=='stripe' && row.status === 'completed' && !row.cashReceivedAt && row.customerId !== uid && (businessMode || assigned) &&
        <Button label={`Confirm cash received · ${price(row.priceMinor ?? row.totalMinor ?? 0)}`} disabled={action.busy}
          onPress={() => void action.run(async () => {
            const updated = await execute<MarketRecord>('acknowledgeCash', { kind, recordId: row.$id });
            setSnapshot(updated);
          }, 'Cash receipt recorded.')} />}
      {row.startAt && <Copy>{new Date(row.startAt).toLocaleString()}</Copy>}
      {row.deliveryAddress && <Copy>{row.deliveryAddress}</Copy>}
      {row.instructions && <Copy>Instructions · {row.instructions}</Copy>}
      {row.policy && <Copy>{row.policy}</Copy>}
      {row.proposedAt && row.startAt && ['pending','confirmed'].includes(row.status) && <>
        <Copy>Proposed time · {new Date(row.proposedAt).toLocaleString()} · Your original time stays reserved until you agree.</Copy>
        {customer && <>
          <Button label="Accept new time" disabled={action.busy} onPress={() => void action.send('reschedule',
            { recordId: row.$id, startAt: new Date(row.proposedAt!).toISOString() })} />
          <Button secondary label="Keep original time" disabled={action.busy} onPress={() => void action.send('declineReschedule', { recordId: row.$id })} />
        </>}
      </>}
      {!checkingOut && businessMode && row.status === 'pending' && <Button label="Confirm" disabled={action.busy} onPress={() => void change('confirmed')} />}
      {!checkingOut && businessMode && row.status === 'pending' &&
        <Button label="Reject request" secondary onPress={() => setConfirming('rejected')} />}
      {!checkingOut && ((row.status === 'pending' && customer) || (row.status === 'confirmed' && !assignedStaff && (businessMode || (customer && kind === 'bookings')))) &&
        <Button label="Cancel request" secondary disabled={action.busy} onPress={() => setConfirming('cancelled')} />}
      {!checkingOut && kind === 'bookings' && !assignedStaff && (customer || businessMode) && ['pending', 'confirmed'].includes(row.status) && <>
        <Button label={moving ? 'Close rescheduling' : 'Reschedule'} secondary onPress={() => setMoving(!moving)} disabled={action.busy} />
        {moving && <>
          <ScheduleFields date={date} time={time} setDate={setDate} setTime={setTime} />
          <Button label={businessMode ? 'Propose time to customer' : 'Request new appointment time'} disabled={action.busy} onPress={() => void action.run(async () => {
            const updated = await execute<MarketRecord>('reschedule', { recordId: row.$id, startAt: appointmentTime(date, time) });
            setSnapshot(updated);
            setMoving(false);
          }, businessMode ? 'Proposal sent. Current time remains reserved.' : 'New time requested.')} />
        </>}
      </>}
      {businessMode && row.status === 'confirmed' && row.staffId !== uid && <>
        <Field label="Team member ID" value={staffId} onChangeText={setStaffId} autoCapitalize="none" />
        <Button label={row.staffId ? 'Reassign staff' : 'Assign staff'} secondary disabled={!staffId.trim() || action.busy}
          onPress={() => void action.send('assignStaff', { kind, recordId: row.$id, staffId: staffId.trim() })} />
      </>}
      {businessMode && row.status === 'confirmed' && kind === 'bookings' && <>
        <Button label="Start service" disabled={action.busy} onPress={() => void change('in_progress')} />
        {!assignedStaff && <Button label="Report no-show" secondary onPress={() => setConfirming('no_show')} />}
      </>}
      {businessMode && row.status === 'in_progress' && <Button label="Complete service" disabled={action.busy} onPress={() => setConfirming('completed')} />}
      {businessMode && row.status === 'confirmed' && kind === 'orders' &&
        <Button label="Start preparing" disabled={action.busy} onPress={() => void change('preparing')} />}
      {businessMode && row.status === 'preparing' && <Button label="Ready for handoff" disabled={action.busy} onPress={() => void change('ready')} />}
      {businessMode && row.status === 'ready' && !assignedStaff && (isDelivery ? enhanced?<OfferDelivery row={row}/>:<>
        <Field label="Delivery member account ID" value={deliveryId} onChangeText={setDeliveryId} autoCapitalize="none" />
        <Button label="Assign and dispatch" disabled={action.busy || !deliveryId.trim()} onPress={() => void change('out_for_delivery')} />
      </> : <Button label="Confirm pickup" disabled={action.busy} onPress={() => setConfirming('completed')} />)}
      {assigned && row.status === 'out_for_delivery' &&
        <>
          {row.requiresOffer&&row.deliveryStage!=='arrived'&&<Copy>Mark arrival in delivery requests first.</Copy>}
          <Button label="Complete delivery" disabled={action.busy||!!row.requiresOffer&&row.deliveryStage!=='arrived'} onPress={() => setConfirming('completed')} />
          <Button label="Report failed delivery" secondary onPress={() => setConfirming('delivery_failed')} />
        </>}
      {businessMode && row.status === 'delivery_failed' &&
        <Button label="Goods returned to stock" secondary onPress={() => setConfirming('returned')} />}
      {confirming && <>
        {confirming==='cancelled'&&<Copy>Cancellation fee · ₹0</Copy>}
        <Copy>Confirm status · {confirming.replaceAll('_', ' ')}. {confirming === 'returned' ? 'All units must be back and ready for resale.' : 'The other party will be notified.'}</Copy>
        {['cancelled','rejected','no_show','delivery_failed'].includes(confirming) &&
          <Field label="Reason" value={reason} onChangeText={setReason} maxLength={500} />}
        {row.handoffRequired&&confirming==='completed'&&<Field label="Customer handoff code" keyboardType="number-pad" maxLength={6} value={code} onChangeText={enterCode}/>}
        <Button label="Confirm change" disabled={action.busy || !!(row.handoffRequired&&confirming==='completed'&&code.length!==6) || (['cancelled','rejected','no_show','delivery_failed'].includes(confirming) && !reason.trim())} onPress={() => void change(confirming)} />
        <Button label="Go back" secondary onPress={() => setConfirming('')} />
      </>}
      {action.feedback}
    </Card>
    {(customer || initial.ownerId === uid) && <Card><Subtitle>Activity · latest first</Subtitle>
      <Rows query={timeline} empty="No recorded events yet." render={entry => <Copy>{new Date(entry.$createdAt).toLocaleString()} · {entry.event.replaceAll('_', ' ')}{entry.note ? ' · ' + entry.note : ''}</Copy>} />
    </Card>}
    {kind==='bookings'&&<VisitTracking row={row} customer={customer} staff={assignedStaff}/>}
    {isDelivery && row.status === 'out_for_delivery' && directlyReadable && <LiveLocation key={row.$id} row={row} canShare={assigned && row.deliveryId===uid} />}
    {row.status==='out_for_delivery'&&!!row.deliveryId&&(customer||assigned)&&<CourierChat key={row.$id+row.deliveryId} row={row} uid={uid}/>}
    {(customer || row.ownerId === uid) && <Conversation row={row} uid={uid} kind={kind}
      focusMessageId={initialMessageId} onFocusMessageUnavailable={onFocusMessageUnavailable} />}
    {row.cashReceivedAt && (row.totalMinor ?? row.priceMinor ?? 0) > 0 && (customer || (row.ownerId === uid && uid !== row.customerId)) &&
      <CashRefund key={row.$id} row={row} kind={kind} customer={customer} />}
    {enhanced&&kind==='orders'&&row.status==='completed'&&(customer||row.ownerId===uid)&&<ReturnOrder row={row} customer={customer}/>}
    {enhanced&&customer&&row.status==='completed'&&<RatePurchase row={row} kind={kind}/>}
    {customer && row.status === 'completed' && <ReviewForm row={row} kind={kind} />}
  </>;
}
