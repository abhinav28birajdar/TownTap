import { PendingForms, confirmLeaving, useSavedForm, usePendingForm } from './changes';
import { usePreferences } from './preferences';
import { useContext, useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView, Text, View } from 'react-native';
import { Applications, ManagerControls, useAdvanced } from './access';
import { LoadAll } from './pagination';
import { ActivityFeed, OffersInbox } from './feed';
import { Avatar, Photos, ApplicationPhotos, useQueuedPhoto } from './media';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { workspaceFor } from './account-path';
import { intentKey } from './welcome';
import { Addresses, Blocked, CloseAccount, Inbox, PurchaseLink, SavedListings, TwoFactor } from './personal';
import { Coupons, EditListing, Quotes, Reputation } from './commerce';
import { Badge, Choice, Dock, Line, Round, Strip } from './elements';
import { Interests } from './finder';
import { parseHours } from './catalog';
import { AdminPanel, PlatformNotice } from './admin';
import { Availability, BusinessReport, Shift } from './operations';
import { Library } from './library';
import { balanceMovements, matches } from './activity';
import { Place } from './place';
import { coordinate, type Point } from './map-model';
import { Overview, Persona, Shortcuts, StepBar } from './dashboards';
import { Skeleton } from './motion';
import { MemberProfile } from './team';
import { Settings, ContactSettings, RecoveryCodes, LinkedAccounts } from './settings';
import { useQuery } from '@tanstack/react-query';
import { account, databaseId, execute, tables, type Row, type Application, type Business, type Category, type Invitation,
  type MarketRecord, type Membership, type Message, type Notice, type Offering, type RecordKind } from './backend';
import { disablePush, enablePush, observePush, supportsPush, type PushDestination } from './push';
import { createPushNavigation, loadPushRecord, resolvePushRecord } from './push-navigation';
import { exportAccountData } from './account-export';
import type { Models } from 'react-native-appwrite';
import { AccountSecurity, PrivacyAction } from './security';
import { useOptions } from './options';
import {DispatchBoard,useWorkflows} from './dispatch';
import {DirectInbox,ShopReturns} from './purchase';
import { BusinessDetail, Discover } from './discovery';
import { useConnection, useInvalidation, useManagedRecords, useRows, useRow } from './realtime';
import { Support } from './support';
import { MyRecords, RecordCard, RecordDetail } from './records';
import { Query } from './sdk';
import { Button, Card, colors, Copy, Field, price, Rows, styles, Subtitle, Title, useAction } from './ui';

type User = Models.User<Models.Preferences>;
type OpenRecord = (row: MarketRecord, kind: RecordKind, businessMode?: boolean) => void;

type Draft = Row & { area?:string; radius?:number; pickupOnly?:boolean; latitude?:number; longitude?:number;contact?:string;name?: string; description?: string; categoryId?: string; hours?: string };
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function ApplicationForm({ initial }: { initial?: Draft }) {
  const [step,stepTo]=useState(0);
  const [area,setArea]=useState(initial?.area??'');
  const [radius,coverage]=useState(String(initial?.radius??10));
  const [pickup,pickupOnly]=useState(initial?.pickupOnly??false);
  const [pin,setPin]=useState<Point|undefined>(coordinate(initial?.longitude,initial?.latitude));
  const steps=['Business information','Category','Address & fulfilment','Working hours','Review application'];
  const [contact,setContact]=useState(initial?.contact??'');
  const [accepted,agree]=useState(false);
  const categories = useRows<Category>('categories');
  const [name, setName] = useState(initial?.name ?? '');
  const [hours, setHours] = useState<(number[] | null)[]>(() => parseHours(initial?.hours) ?? days.map(() => null));
  const [opens, setOpens] = useState('09:00');
  const [closes, setCloses] = useState('18:00');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [categoryId, setCategory] = useState(initial?.categoryId ?? '');
  const range = [opens, closes].map(value => /^([01]?[0-9]|2[0-3]):(00|15|30|45)$/.test(value)
    ? Number(value.split(':')[0]) * 60 + Number(value.split(':')[1]) : -1);
  const valid = range.every(v => v >= 0) && range[0] !== range[1];
  const details = { name, description, categoryId, contact, area, pickupOnly:pickup, radius:Number(radius), ...(pin?{longitude:pin[0],latitude:pin[1]}:{}), hours: hours.some(Boolean) ? JSON.stringify(hours) : '' };
  const action = useAction();
  const markSaved=useSavedForm(details);
  const ready=[!!(name.trim()&&contact.trim()&&description.trim()),!!categoryId,!!area.trim()&&Number.isInteger(Number(radius))&&Number(radius)>=1&&Number(radius)<=500,!!details.hours];
  if(step===4)return <Card>
    <StepBar index={step} steps={steps}/><Copy>{area} · {pickup?'Pickup only':'Delivery within '+radius+' km'}</Copy>
    {pin&&<Copy>Public pin · {pin[1].toFixed(5)}, {pin[0].toFixed(5)}</Copy>}<Subtitle>{name.trim()}</Subtitle><Copy>{description.trim()}</Copy>
    <Copy>{categories.data?.pages.flatMap(p=>p.rows).find(c=>c.$id===categoryId)?.name}</Copy>
    {hours.map((h,i)=>h?<Copy key={i}>{days[i]} · {h.map(m=>String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0')).join(' – ')} IST</Copy>:null)}
    <ApplicationPhotos/>
    <Copy>Once approved, these details will become public. Only submit details you have permission to publish.</Copy>
    <Copy>Private contact · {contact}</Copy><Choice label="I confirm my authority to list this business and accept responsibility for the published information." selected={accepted} choose={()=>agree(!accepted)}/><Button secondary label="Edit application" disabled={action.busy} onPress={()=>stepTo(0)}/>
    <Button label="Submit application" disabled={action.busy||!accepted} onPress={()=>void action.send('submitBusiness', {...details,accepted}, 'Application submitted.').then(ok=>{if(ok)markSaved()})}/>
    {action.feedback}
  </Card>;
  return <Card>
    <StepBar index={step} steps={steps}/>
    {step===0&&<>
    <Field label="Business name" value={name} onChangeText={setName} maxLength={120} />
    <Field label="Private contact for application review" value={contact} maxLength={120} onChangeText={setContact}/>
    <Field label="Business description" value={description} onChangeText={setDescription} maxLength={1200} multiline />
    </>}
    {step===1&&<>
      <Copy>Choose the closest match for your shop or service.</Copy>
      <View style={styles.row}>{categories.data?.pages.flatMap(page=>page.rows).map(item=>
        <Choice key={item.$id} label={item.name} selected={categoryId===item.$id} choose={()=>setCategory(item.$id)}/>)}</View>
      {categories.isPending&&<Skeleton/>}
      {categories.isError&&<Button secondary label="Retry categories" onPress={()=>void categories.refetch()}/>}
      {categories.hasNextPage&&<Button secondary label="More categories" onPress={()=>void categories.fetchNextPage()}/>}
      {categories.isSuccess&&!categories.data.pages[0].rows.length&&<Copy>No categories available yet.</Copy>}
    </>}
    {step===2&&<>
      <Field label="Public address or service area" placeholder="Street, neighbourhood, city" value={area} onChangeText={setArea} maxLength={120}/>
      <Copy>Only pin a location you want customers to see. Leave it blank for a private address.</Copy>
      <Place value={pin} change={setPin}/>
      <View style={styles.row}><Choice label="Pickup only" selected={pickup} choose={()=>pickupOnly(true)}/>
        <Choice label="Pickup & delivery" selected={!pickup} choose={()=>pickupOnly(false)}/></View>
      <Field label="Service radius in km (1–500)" value={radius} onChangeText={coverage} keyboardType="number-pad"/>
    </>}
    {step===3&&<>
    <Subtitle>Hours · Asia/Kolkata</Subtitle>
    <Copy>Set a time range and tap each working day. Tap an open day to close it. Earlier closing times mean overnight.</Copy>
    <Field label="Open from (HH:MM)" value={opens} onChangeText={setOpens} placeholder="09:00" />
    <Field label="Close at (HH:MM)" value={closes} onChangeText={setCloses} placeholder="18:00" />
    <View style={styles.row}>{days.map((day, i) => <Button key={day} secondary={!hours[i]}
      label={day + ' · ' + (hours[i]?.map(m => Math.floor(m / 60) + ':' + String(m % 60).padStart(2,'0')).join('–') ?? 'Closed')}
      disabled={!valid && !hours[i]} onPress={() => setHours(hours.map((h, j) => j !== i ? h : h ? null : range))} />)}</View>
    {(!valid && (opens || closes)) ? <Copy>Use two different times in 15-minute steps.</Copy> : null}
    <Button secondary label="Apply Monday to Friday" disabled={!valid} onPress={()=>setHours(hours.map((h,i)=>i>0&&i<6?range:h))}/>
    </>}
    <Button secondary label="Save private draft" disabled={action.busy} onPress={() => void action.send('saveBusinessDraft', details, 'Draft saved.').then(ok=>{if(ok)markSaved()})} />
    <Button label={step===3?'Review application':'Continue'} disabled={action.busy||!ready[step]} onPress={()=>stepTo(step+1)}/>
    {step>0&&<Button secondary disabled={action.busy} label="Previous step" onPress={()=>stepTo(step-1)}/>}
    {action.feedback}
  </Card>;
}

function OfferingManager({ businessId }: { businessId: string }) {
  const [kind, setKind] = useState<'services' | 'products'>('services');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const options=useOptions();
  const [variant,option]=useState('');
  const [description,describe]=useState('');
  const photo=useQueuedPhoto(kind==='products'?'Choose product image':'Choose service image');
  const [capacity, setCapacity] = useState('');
  const [before, setBefore] = useState('0');
  const [after, setAfter] = useState('0');
  const action = useAction();
  const filter = Query.equal('businessId', businessId);
  const rows = useRows<Offering>(kind, [filter], true, filter);
  const markCreated=useSavedForm({name,description,variant,amount,capacity,before,after,extra:options.data});
  const [justCreated,resetSaved]=useState(false);
  useEffect(()=>{if(justCreated){markCreated();resetSaved(false)}},[justCreated,markCreated]);
  return <>
    <Card>
      <Subtitle>Listings</Subtitle>
      <View style={styles.row}>
        <Button secondary={kind !== 'services'} label="Services" onPress={() => { setKind('services'); setCapacity(''); }} />
        <Button secondary={kind !== 'products'} label="Products" onPress={() => { setKind('products'); setCapacity(''); }} />
      </View>
      <Field label="Listing name" value={name} onChangeText={setName} maxLength={120} />
      <Field label={kind==='services'?'Package title':'Variant name'} value={variant} onChangeText={option} maxLength={100}/>
      <Field label="Listing description" value={description} onChangeText={describe} multiline maxLength={1200}/>
      {options.fields(kind==='services')}
      <Field label="Price in paise" value={amount} onChangeText={setAmount} keyboardType="number-pad" />
      <Field label={kind === 'services' ? 'Duration in minutes' : 'Starting stock'} value={capacity} onChangeText={setCapacity} keyboardType="number-pad" />
      {kind === 'services' && <>
        <Field label="Preparation minutes" value={before} onChangeText={setBefore} keyboardType="number-pad" />
        <Field label="Cleanup minutes" value={after} onChangeText={setAfter} keyboardType="number-pad" />
      </>}
      {name.trim() && /^\d+$/.test(amount)?<Card><Copy>Listing preview · {options.data.categoryLabel}</Copy><Subtitle>{name.trim()} {variant}</Subtitle><Copy>{description}</Copy><Copy>{price(Number(amount))} · {capacity||0} {kind==='services'?'min':'in stock'}</Copy></Card>:null}
      {photo.fields}
      {photo.asset&&!photo.pending&&<Copy>Your image becomes public when this listing is created.</Copy>}
      <Button label="Create listing" disabled={photo.busy||!!photo.pending||action.busy || !name.trim() || !/^\d+$/.test(amount) || !/^\d+$/.test(capacity)} onPress={() => void (async () => {
        const field = kind === 'services' ? 'durationMinutes' : 'stock';
        const created=await action.send<Offering>('createOffering', { ...options.data,description,variant,kind, businessId, name, priceMinor: Number(amount), [field]: Number(capacity), ...(kind === 'services' ? { beforeMinutes: Number(before), afterMinutes: Number(after) } : {}) });
        if(created){
          await photo.send({kind,recordId:created.$id});resetSaved(true);
          setName(''); setAmount(''); setCapacity('');options.reset();option('');describe('');
        }
      })()} />
      {action.feedback}
    </Card>
    <Rows query={rows} empty="No listings of this type." render={offering => <Listing key={offering.$id} kind={kind} offering={offering} />} />
  </>;
}

function Listing({ kind, offering }: { kind: 'services' | 'products'; offering: Offering }) {
  const [quantity, setQuantity] = useState('');
  const [reason, setReason] = useState('');
  const [history, setHistory] = useState(false);
  const filter = Query.equal('productId', offering.$id);
  const [remove,confirm]=useState(false);
  const enhanced=useWorkflows();
  const ledger = useRows<Row & { reason: string; delta: number }>('inventory_movements', [filter], history, filter);
  const action = useAction();
  const stockBalance=balanceMovements(offering.stock??0,ledger.data?.pages.flatMap(p=>p.rows)??[]);
  usePendingForm(!!(quantity||reason));
  if(offering.removed)return null;
  return <Card>
    <Subtitle>{offering.name} {offering.variant}</Subtitle>
    {kind==='products'&&(offering.stock??0)<=(offering.lowAt??5)&&<Copy>{offering.stock?'Low stock':'Out of stock'}</Copy>}
    <Photos label={kind==='products'?'Product images':'Service images'} kind={kind} recordId={offering.$id} change/>
    <EditListing kind={kind} item={offering} key={offering.$updatedAt}/>
    <Copy>{price(offering.priceMinor)} · {offering.active ? 'Listed' : 'Paused'}{kind === 'products' ? ` · ${offering.stock} in stock` : ''}</Copy>
    <Button secondary label={offering.active ? 'Pause listing' : 'Publish listing'} disabled={action.busy}
      onPress={() => void action.send('setOfferingActive', { kind, offeringId: offering.$id, active: !offering.active })} />
    {kind === 'products' && <>
      <Field label="Quantity to add" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
      <Field label="Stock adjustment reason" value={reason} onChangeText={setReason} maxLength={160} />
      <Button label="Add stock" disabled={!reason.trim() || action.busy || !/^\d+$/.test(quantity)} onPress={() => void (async () => {
        if (await action.send('restock', { offeringId: offering.$id, quantity: Number(quantity), reason })) setQuantity('');
      })()} />
      <Button secondary label={history ? 'Hide movements' : 'Stock movements'} onPress={() => setHistory(!history)} />
      {enhanced&&<>
        {remove&&<Copy>This removes the product from sale. Past orders and stock records will remain.</Copy>}
        <Button secondary label={remove?'Confirm product deletion':'Delete product'} disabled={action.busy}
          onPress={()=>remove?void action.send('removeListing',{recordId:offering.$id,revision:offering.$updatedAt}):confirm(true)}/>
        {remove&&<Button secondary label="Keep product" onPress={()=>confirm(false)}/>}
      </>}
      {history&&<><LoadAll query={ledger} label="Load full stock history"/>
        {ledger.isSuccess&&!ledger.hasNextPage&&<Copy>Recorded changes · {stockBalance.delta} units. {stockBalance.unexplained?'Difference from current stock · '+stockBalance.unexplained:'Matches current stock.'}</Copy>}</>}
      {history && <Rows query={ledger} empty="No movements visible to this account." render={m =>
        <Copy>{new Date(m.$createdAt).toLocaleString()} · {m.delta > 0 ? '+' : ''}{m.delta} · {m.reason}</Copy>} />}
    </>}
    {action.feedback}
  </Card>;
}

function MemberAccess({member,invite=false}:{member:Membership;invite?:boolean}){
  const action=useAction();
  const [choice,pick]=useState('');
  const [expand,toggle]=useState(false);
  return <Card>
    <Line icon="person-outline" label={member.userId} hint={(invite?'Invited · ':'')+member.role} onPress={()=>toggle(!expand)}/>
    {expand&&<>
      <Copy>{invite?'Invitation sent':'Joined'} · {new Date(member.$createdAt).toLocaleDateString()}</Copy>
      {!invite&&<><MemberProfile item={member} owner/><ManagerControls member={member}/></>}
      {invite?<Button secondary label="Withdraw invitation" onPress={()=>pick('withdraw')}/>:<Strip>
      {['staff','delivery','manager','remove'].filter(k=>k!==member.role).map(k=>
        <Choice key={k} label={k==='remove'?'Remove member':k} selected={choice===k} choose={()=>pick(k)}/>)}</Strip>}
      {!!choice&&<>
        <Copy>{invite?'The invitation will no longer work.':choice==='remove'?'This member will lose business access.':'This replaces the existing role with '+choice+'.'}</Copy>
        <Button label="Confirm change" disabled={action.busy} onPress={()=>void action.send(invite?'withdrawInvite':'changeMembership',
          {recordId:member.$id,revision:member.$updatedAt,role:choice}).then(ok=>{if(ok)pick('');})}/>
        <Button secondary label="Cancel" disabled={action.busy} onPress={()=>pick('')}/>
      </>}{action.feedback}
    </>}
  </Card>;
}

function Team({ businessId }: { businessId: string }) {
  const [userId, setUserId] = useState('');
  const [role, setRole] = useState<Membership['role']>('staff');
  const action = useAction();
  const filter = Query.equal('businessId', businessId);
  const members = useRows<Membership>('business_members', [filter], true, filter);
  const invites = useRows<Invitation>('business_invites', [filter], true, filter);
  return <Card>
    <Applications businessId={businessId}/><Subtitle>Business team</Subtitle>
    <Field label="Verified TownTap account ID" value={userId} onChangeText={setUserId} autoCapitalize="none" />
    <View style={styles.row}>{(['manager', 'staff', 'delivery'] as const).map(option =>
      <Button key={option} label={option} secondary={role !== option} onPress={() => setRole(option)} />)}</View>
    <Button label="Send invitation" disabled={action.busy || !userId.trim()} onPress={() => void (async () => {
      if (await action.send('addMember', { businessId, userId: userId.trim(), role }, 'Invitation sent.')) setUserId('');
    })()} />
    {action.feedback}
    <Rows query={members} empty="No team members." render={member => <MemberAccess key={member.$updatedAt} member={member}/>} />
    <Rows query={invites} empty="No outstanding invitations." render={invite => <MemberAccess member={invite} invite/>} />
  </Card>;
}

function BusinessQueue({ businessId, open }: { businessId: string; open: OpenRecord }) {
  const [kind, setKind] = useState<RecordKind>('bookings');
  const rows = useManagedRecords(businessId, kind);
  const [key,choose]=useState('All');
  const data=rows.data&&{...rows.data,pages:rows.data.pages.map(page=>({...page,rows:page.rows.filter(r=>matches(r,key))}))};
  return <>
    <View style={styles.row}>
      <Button label="Bookings" secondary={kind !== 'bookings'} onPress={() => setKind('bookings')} />
      <Button label="Orders" secondary={kind !== 'orders'} onPress={() => setKind('orders')} />
    </View>
    <Strip>{['All','Pending','Confirmed','Active','Completed','Cancelled','Exceptions'].map(k=><Choice key={k} label={k} selected={key===k} choose={()=>choose(k)}/>)}</Strip>
    <Rows query={{...rows,data}} empty={rows.hasNextPage?'No matches yet. Load more records.':'No matching requests.'} render={row => <RecordCard row={row} open={() => open(row, kind, true)} />} />
  </>;
}

type Store = { membershipId?:string; businessId:string;role:'owner'|Membership['role'] };
function Manage({businessId, role, open, start}:Store & {open:OpenRecord;start:string}){
  const enhanced=useWorkflows();
  const manager=role==='manager'||role==='owner';
  const views=['Requests','Schedule',...(manager?['Activity','Inventory','Listings','Availability','Business profile','Customers','Earnings','Reviews','Coupons']:[]),...(role==='owner'?['Team','Quotes',...(enhanced?['Returns','Couriers']:[])]:[])];
  const forms=useContext(PendingForms);
  const change=(key:string)=>confirmLeaving(forms??new Set<symbol>(),()=>changeView(key));
  const [view,changeView]=useState(start==='Dashboard'?(manager?'Activity':'Requests'):start);
  const profile=useRow<Business>('businesses',businessId,manager&&['Activity','Business profile','Availability'].includes(view));
  return <>
    {view!=='Activity'&&<Strip>{views.map(k=><Choice key={k} label={k} selected={view===k} choose={()=>change(k)}/>)}</Strip>}
    {view==='Requests'&&<BusinessQueue businessId={businessId} open={open}/>}
    {view==='Schedule'&&<BusinessReport mode="Schedule" businessId={businessId} open={open}/>}
    {manager&&<>
      {view==='Activity'&&<><BusinessActivity shop={profile.data?.name??'Your business'} businessId={businessId} owner={role==='owner'}/><Subtitle>Manage your shop</Subtitle><Shortcuts items={views.filter(k=>k!=='Activity')} go={change}/></>}
      {view==='Inventory'&&<Inventory businessId={businessId}/>}
      {view==='Listings'&&<OfferingManager businessId={businessId}/>}
      {['Availability','Business profile'].includes(view)&&(profile.data?view==='Availability'?<Availability business={profile.data}/>:<BusinessProfile business={profile.data}/>:profile.isError?<Button label="Retry loading business" onPress={()=>void profile.refetch()}/>:<Copy>Loading profile…</Copy>)}
      {['Customers','Earnings'].includes(view)&&<BusinessReport owner={role==='owner'} key={view} mode={view} businessId={businessId} open={open}/>}
      {view==='Coupons'&&<Coupons businessId={businessId} manage/>}
      {view==='Reviews'&&<Reputation businessId={businessId}/>}
    </>}
    {role==='owner'&&view==='Returns'&&<ShopReturns businessId={businessId}/>}
    {role==='owner'&&view==='Couriers'&&<DispatchBoard businessId={businessId}/>}
    {role==='owner'&&view==='Business profile'&&<><ApplicationPhotos approved/><PrivacyAction businessId={businessId}/></>}
    {role==='owner'&&view==='Team'&&<Team businessId={businessId}/>}
    {role==='owner'&&view==='Quotes'&&<Quotes owner id={businessId}/>}
  </>;
}

function Inventory({businessId}:{businessId:string}){
  const filter=Query.equal('businessId',businessId);
  const products=useRows<Offering>('products',[filter],true,filter);
  const [choice,select]=useState('All');
  const data=products.data&&{...products.data,pages:products.data.pages.map(page=>({...page,rows:page.rows.filter(p=>
    !p.removed&&(choice==='All'||(choice==='Low stock'?(p.stock??0)>0&&(p.stock??0)<=(p.lowAt??5):!p.stock)))}))};
  return <><Title>Inventory</Title><Strip>{['All','Low stock','Sold out'].map(k=>
    <Choice key={k} selected={choice===k} label={k} choose={()=>select(k)}/>)}</Strip>
    <Rows query={{...products,data}} empty="No matching products." render={row=><Listing offering={row} kind="products"/>}/></>;
}

function BusinessActivity({ businessId, owner,shop }: { businessId: string; owner: boolean;shop:string }) {
  const filter = Query.equal('businessId', businessId);
  useInvalidation('bookings', undefined, owner, filter);
  useInvalidation('orders', undefined, owner, filter);
  useInvalidation('business_updates', undefined, !owner, filter);
  const summary = useQuery({ queryKey: ['managed', 'activity', businessId], queryFn: () =>
    execute<{ bookings: number; orders: number; completedBookings: number; completedOrders: number }>('businessSummary', { businessId }) });
  return <>
    {summary.data&&<Overview data={summary.data} shop={shop}/>}
    {summary.isPending&&<Skeleton/>}
    {summary.isError&&<Card><Copy>Activity could not be loaded.</Copy>
      <Button secondary label="Refresh activity" disabled={summary.isFetching} onPress={()=>void summary.refetch()}/></Card>}
  </>;
}

function BusinessProfile({ business }: { business: Business }) {
  const [name, setName] = useState(business.name);
  const [description, setDescription] = useState(business.description);
  const [latitude, setLatitude] = useState(business.latitude?.toString() || '');
  const [longitude, setLongitude] = useState(business.longitude?.toString() || '');
  const action = useAction();
  const markSaved=useSavedForm({name,description,latitude,longitude});
  return <Card><Title>Business profile</Title>
    <Photos label="Business logo" kind="logo" recordId={business.$id} change/>
    <Photos label="Cover image" kind="cover" recordId={business.$id} change/>
    <Photos label="Shop gallery" kind="gallery" recordId={business.$id} change/>
    <Field label="Business name" value={name} maxLength={120} onChangeText={setName} />
    <Field label="About the business" value={description} maxLength={1200} multiline onChangeText={setDescription} />
    <Subtitle>Public storefront pin</Subtitle>
    <Place value={latitude&&longitude?coordinate(Number(longitude),Number(latitude)):undefined} change={point=>{setLongitude(point?.[0].toFixed(6)??'');setLatitude(point?.[1].toFixed(6)??'');}}/>
    <Button label="Save profile" disabled={action.busy || !name.trim() || !description.trim() || Boolean(latitude.trim()) !== Boolean(longitude.trim())}
      onPress={() => void action.send('editBusiness', { businessId: business.$id, name, description,
        ...(latitude.trim() ? { latitude: Number(latitude), longitude: Number(longitude) } : { removeLocation: true }) }, 'Business profile updated.').then(ok=>{if(ok)markSaved()})} />
    {action.feedback}</Card>;
}

function BusinessWorkspace({ uid, setSelected }: { uid: string; setSelected: (store:Store)=>void }) {
  const ownerFilter = Query.equal('ownerId', uid);
  const memberFilter = Query.equal('userId', uid);
  const drafts = useRows<Draft>('business_drafts', [ownerFilter], true, ownerFilter);
  const applications = useRows<Application>('business_private', [ownerFilter], true, ownerFilter);
  const memberships = useRows<Membership>('business_members', [memberFilter], true, memberFilter);
  const invites = useRows<Invitation>('business_invites', [memberFilter], true, memberFilter);
  return <>
    <Title>Business workspace</Title>
    <Rows query={applications} empty="You have no business applications." render={entry => <Card>
      <Subtitle>{entry.name}</Subtitle><Copy>Application {entry.status}</Copy>
      {entry.status==='pending'&&<Photos label="Verification documents" kind="document" recordId={entry.$id} change/>}
      {entry.decisionReason && <Copy>{entry.decisionReason}</Copy>}
      {entry.status === 'rejected' && drafts.isSuccess && <ApplicationForm initial={drafts.data.pages[0].rows[0] ?? entry} />}
      {entry.status === 'approved' && <Button label="Manage business" onPress={() => setSelected({ businessId: entry.$id, role: 'owner' })} />}
    </Card>} />
    {applications.data?.pages.every(page => !page.rows.length) && drafts.isSuccess && <ApplicationForm initial={drafts.data.pages[0].rows[0]} />}
    {drafts.isError && <Button label="Retry loading drafts" onPress={() => void drafts.refetch()} />}
    <Subtitle>Team invitations</Subtitle>
    <Rows query={invites} empty="No pending invitations." render={invite => <Invite invite={invite} />} />
    <Applications uid={uid}/><Subtitle>Business memberships</Subtitle>
    <Rows query={memberships} empty="You have no business memberships." render={item => <Card>
      <Copy>{item.role} · {item.businessId}</Copy>
      <MemberProfile key={item.$updatedAt} item={item}/>
      <Shift member={item}/>
      {<Button label="Open workspace" onPress={() => setSelected({ businessId: item.businessId, role: item.role, membershipId:item.$id })} />}
    </Card>} />
  </>;
}

function Invite({ invite }: { invite: Invitation }) {
  const action = useAction();
  return <Card>
    <Subtitle>{invite.businessName}</Subtitle>
    <Copy>Invitation to join as {invite.role}</Copy>
    <View style={styles.row}>
      <Button label="Accept" disabled={action.busy} onPress={() => void action.send('resolveInvite', { inviteId: invite.$id, accept: true })} />
      <Button label="Decline" secondary disabled={action.busy} onPress={() => void action.send('resolveInvite', { inviteId: invite.$id, accept: false })} />
    </View>
    {action.feedback}
  </Card>;
}

function AdminDecision({ item }: { item: Application }) {
  const [reason, setReason] = useState('');
  const [decision, setDecision] = useState('');
  const action = useAction();
  return <Card>
    <Subtitle>{item.name}</Subtitle><Copy>{item.description}</Copy>{item.contact&&<Copy>Private contact · {item.contact}</Copy>}
    <View style={styles.row}>
      <Button label="Approve" secondary={decision !== 'approved'} onPress={() => setDecision('approved')} />
      <Button label="Reject" secondary={decision !== 'rejected'} onPress={() => setDecision('rejected')} />
    </View>
    {decision && <>
      <Copy>{decision === 'approved' ? 'This will publish the business in search.' : 'The owner can correct the application and resubmit.'}</Copy>
      <Field label="Reason visible to owner" value={reason} onChangeText={setReason} maxLength={500} />
      <Button label="Confirm decision" disabled={action.busy || reason.trim().length < 5} onPress={() =>
        void action.send('decideBusiness', { businessId: item.$id, status: decision, reason })} />
    </>}
    {action.feedback}
  </Card>;
}

function Approvals() {
  const pending = Query.equal('status', 'pending');
  const rows = useRows<Application>('business_private', [pending], true, pending);
  const logs = useRows<Row & { action: string; recordId: string }>('audit_logs');
  return <>
    <Title>Business approvals</Title>
    <Rows query={rows} empty="No pending applications." render={item => <AdminDecision item={item} />} />
    <Subtitle>Decision history</Subtitle>
    <Rows query={logs} empty="No recorded decisions." render={item => <Card>
      <Subtitle>{item.action.replaceAll('_', ' ')}</Subtitle><Copy>{new Date(item.$createdAt).toLocaleString()} · {item.recordId}</Copy></Card>} />
  </>;
}

function noticeGroups(item:Notice){
  const groups=['All'];
  if(!item.read)groups.push('Unread');
  if(/payment|refund|repaid|cash/i.test(item.body))groups.push('Payments');
  if(item.kind==='orders')groups.push('Orders');
  if(item.kind==='bookings')groups.push('Bookings');
  if(item.messageId||/message|conversation/i.test(item.body))groups.push('Messages');
  if(/deliver|courier|picked up|dispatch|pickup/i.test(item.body))groups.push('Delivery');
  if(/security|sign-in|password|login/i.test(item.body))groups.push('Security');
  if(/offer|promotion|coupon|stock returns|back in stock/i.test(item.body))groups.push('Offers');
  if(/team|task|assign|staff|work|business|shop|stock|shift|new product order/i.test(item.body))groups.push('Work');
  if(item.kind==='support_tickets')groups.push('Support');
  return groups;
}
type AlertNavigation={go:(section:string)=>void};
function Notification({item,uid,open,support,go}:AlertNavigation&{item:Notice;uid:string;open:OpenRecord;support:(id:string)=>void}) {
  const action = useAction();
  return <Card>
    <Subtitle>{noticeGroups(item).slice(1).join(' · ')||'TownTap'}</Subtitle>
    <Copy>{new Date(item.$createdAt).toLocaleString()}</Copy>
    <Copy>{item.body}</Copy><Copy>{item.read?'Read':'Unread'} · Reference {item.recordId}</Copy>
    {item.kind==='support_tickets'?<Button label="Open ticket" secondary onPress={()=>support(item.recordId)}/>:item.recordId&&['orders','bookings'].includes(item.kind??'')?<PurchaseLink uid={uid} recordId={item.recordId} open={open} label="View related purchase"/>:null}
    {item.kind==='bookings'||item.kind==='orders'||item.kind==='support_tickets'?null:
      <Button secondary label="Open related section" onPress={()=>{
        const body=item.body.toLowerCase();
        go(body.includes('sign-in')?'Security':body.includes('delivery offer')?'Deliveries':body.includes('message')?'Messages':
          body.includes('back in stock')?'Explore':body.includes('coupon')?'Offers':noticeGroups(item).includes('Work')?'Business':'Support');
      }}/>}
    {!item.read && <Button label="Mark as read" secondary disabled={action.busy} onPress={() => void action.send('readNotification', { recordId: item.$id })} />}
    {action.feedback}
  </Card>;
}

function Notifications({uid,open,support,go}:AlertNavigation&{uid:string;open:OpenRecord;support:(id:string)=>void}) {
  const filter = Query.equal('userId', uid);
  const notices = useRows<Notice>('notifications', [filter], true, filter);
  const action = useAction();
  const advanced=useAdvanced();
  const prefs=useRow<Row & {promotions?:boolean;security?:boolean;messages:boolean;purchases:boolean;support:boolean;business:boolean}>('push_preferences',uid,supportsPush||advanced);
  const options={messages:prefs.data?.messages??true,purchases:prefs.data?.purchases??true,support:prefs.data?.support??true,business:prefs.data?.business??true,...(advanced?{security:prefs.data?.security??true,promotions:prefs.data?.promotions??false}:{})};
  const [group,select]=useState('All');
  const data=notices.data&&{...notices.data,pages:notices.data.pages.map(page=>({...page,rows:page.rows.filter(item=>noticeGroups(item).includes(group))}))};
  return <><Title>Notifications</Title>
    <Strip>{['All','Unread','Orders','Bookings','Delivery','Messages','Security','Work','Offers','Payments','Support'].map(k=><Choice key={k} label={k} selected={k===group} choose={()=>select(k)}/>)}</Strip>
    {notices.isSuccess&&<Button secondary label="Mark all as read" disabled={action.busy} onPress={()=>void action.run(async()=>{
      for(let page=0;page<10;page++)if(!(await execute<{more:boolean}>('readAllNotifications')).more)return;
      throw new Error('Marked 400 updates as read. Repeat to continue.');
    },'Notifications marked as read.')}/>}
    {action.feedback}
    {advanced&&group==='Offers'&&<OffersInbox uid={uid} enabled={!!options.promotions}/>}
    <LoadAll query={notices} label="Load earlier notifications"/>
    {(supportsPush||advanced) && <Card><Subtitle>Device notifications</Subtitle>{supportsPush&&<View style={styles.row}>
      <Button label="Enable on this device" disabled={action.busy} onPress={() => void action.run(()=>enablePush(uid), 'Device registered.')} />
      <Button secondary label="Disable on this device" disabled={action.busy} onPress={() => void action.run(disablePush, 'Device unregistered.')} />
    </View>}
      {prefs.isSuccess&&<><Copy>Push categories on your devices. Updates always stay in your inbox.</Copy>
        {advanced&&<Copy>Promotions show active offers from saved shops. Security alerts stay in your inbox even if push is off.</Copy>}
        {(Object.keys(options) as (keyof typeof options)[]).map(k=><Button secondary key={k} label={k+' · '+(options[k]?'On':'Off')} disabled={action.busy||prefs.isFetching}
          onPress={()=>void action.send('savePushPreferences',{...options,[k]:!options[k]})}/>)}</>}
    </Card>}
    <Rows query={{...notices,data}} empty={notices.hasNextPage?"No matches in the loaded updates. Load more to see earlier updates.":"No notifications in this view."} render={item => <Notification go={go} item={item} uid={uid} open={open} support={support}/>} /></>;
}

function AccountDetails({ user, logout }: { user: User; logout: (all?: boolean) => Promise<void> }) {
  const action = useAction();
  const [editing, setEditing] = useState(false);
  const [revoke,revokeOthers]=useState(false);
  const [oldPassword, setOld] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  function reset() {
    setEditing(false);
    setOld('');
    setPassword('');
    setRepeat('');
  }
  const [confirm, setConfirm] = useState(false);
  const [name, setName] = useState(user.name);
  const profile = useQuery({ queryKey: ['profile', user.$id], queryFn: () => account.get(), initialData: user });
  usePendingForm(name.trim()!==profile.data.name||!!(oldPassword||password||repeat));
  const sessions = useQuery({ queryKey: ['sessions', user.$id], queryFn: () => account.listSessions(), enabled: confirm });
  return <Card>
    <Title>Your account</Title>
    <Subtitle>{profile.data.name}</Subtitle>
    <Copy>{user.email}</Copy>
    <Copy>TownTap account ID {user.$id}</Copy>
    <Button secondary label="Export account data" disabled={action.busy}
      onPress={() => void action.run(exportAccountData)} />
    <Field label="Display name" value={name} maxLength={128} autoComplete="name" onChangeText={setName} />
    <Button label="Save name" disabled={action.busy || !name.trim() || name.trim() === profile.data.name}
      onPress={() => void action.run(() => account.updateName({ name: name.trim() }), 'Your name was updated.')} />

    {!editing ? <Button label="Change password" secondary onPress={() => setEditing(true)} /> : <>
      <Field label="Current password" value={oldPassword} onChangeText={setOld} secureTextEntry autoComplete="current-password" />
      <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <Field label="Confirm password" value={repeat} onChangeText={setRepeat} secureTextEntry autoComplete="new-password" />
      <Copy>Use at least eight characters. Review other sessions after changing your password.</Copy>
      <Choice label="Sign out other devices" selected={revoke} choose={()=>revokeOthers(!revoke)}/>
      {repeat!==password&&!!repeat&&<Copy>Passwords do not match.</Copy>}
      <Button label="Update password" disabled={action.busy || !oldPassword || password.length < 8 || password !== repeat}
        onPress={() => void action.run(async () => {
          await account.updatePassword({ password, oldPassword });
          reset();
          if(revoke){
            try {
              const devices=await account.listSessions();
              for(const item of devices.sessions)if(!item.current)await account.deleteSession({sessionId:item.$id});
            }catch{throw new Error('Password changed. Check Manage sessions to sign out remaining devices.');}
          }
        }, 'Password changed.')} />
      <Button label="Cancel" secondary disabled={action.busy} onPress={reset} />
    </>}
    <Button label="Manage sessions" secondary disabled={action.busy} onPress={() => setConfirm(!confirm)} />
    {confirm && sessions.isLoading && <Copy>Loading devices…</Copy>}
    {confirm && sessions.isError && <Button label="Retry loading devices" secondary onPress={() => void sessions.refetch()} />}
    {confirm && sessions.data?.sessions.map(session => <View key={session.$id} style={styles.field}>
      <Subtitle>{session.deviceName || session.clientName || 'Device'}</Subtitle>
      <Copy>{[session.osName, session.countryName, session.current && 'Current session'].filter(Boolean).join(' · ')}</Copy>
      {!session.current && <Button secondary label="Sign out this device" disabled={action.busy}
        onPress={() => void action.run(() => account.deleteSession({ sessionId: session.$id }), 'Device signed out.')} />}
    </View>)}
    {confirm && <Button label="Confirm sign out from all devices" disabled={action.busy} onPress={() => void action.run(() => logout(true))} />}
    {action.feedback}
  </Card>;
}

function Saved({ uid, open }: { uid: string; open: (business: Business) => void }) {
  const filter = Query.equal('userId', uid);
  const entries = useRows<Row & { name: string; businessId: string }>('favorites', [filter], true, filter);
  const action = useAction();
  return <><Title>Saved businesses</Title>
    <Rows query={entries} empty="Businesses you save will appear here." render={item => <Card>
      <Subtitle>{item.name}</Subtitle><View style={styles.row}>
        <Button label="View business" disabled={action.busy} onPress={() => void action.run(async () =>
          open(await tables.getRow<Business>({ databaseId, tableId: 'businesses', rowId: item.businessId })))} />
        <Button secondary label="Remove" disabled={action.busy} onPress={() => void action.send('setFavorite', { businessId: item.businessId, saved: false }, 'Removed from saved businesses.')} />
      </View></Card>} />{action.feedback}</>;
}

const customerTabs=[['Home','home-outline'],['Explore','compass-outline'],['Bookings','calendar-outline'],['Messages','chatbubbles-outline'],['Profile','person-outline']] as const;
const operatorTabs=[['Dashboard','grid-outline'],['Requests','file-tray-outline'],['Schedule','calendar-outline'],['Earnings','wallet-outline'],['Profile','person-outline']] as const;
const courierTabs=[['Deliveries','bicycle-outline'],['Business','storefront-outline'],['Profile','person-outline']] as const;
const labels = { connecting: 'Connecting live updates', live: 'Live updates connected', offline: 'Offline · showing previously loaded records', reconnecting: 'Reconnecting live updates' };

export function Marketplace({ user, logout }: { user: User; logout: (all?: boolean) => Promise<void> }) {
  const { t, dark } = usePreferences();
  const [section, setSection] = useState<string>(()=>workspaceFor(user.prefs));
  const [store,setStore]=useState<Store>();
  const [city,setCity]=useState('');
  const [tab,setTab]=useState<string>();
  const [previous,reorder]=useState<MarketRecord>();
  const [service,setService]=useState<string>();
  const scroll=useRef<ScrollView>(null);
  const action=useAction();
  const uid=user.$id;
  const membership=useRow<Membership>('business_members',store?.membershipId??'',!!store?.membershipId);
  useEffect(()=>{
    if(!store?.membershipId||membership.isPending)return;
    if(membership.isError||!membership.data||membership.data.role!==store.role||membership.data.userId!==uid||membership.data.businessId!==store.businessId){
      setStore(undefined);setSection('Business');setRecord(undefined);setBusiness(undefined);
    }
  },[store,membership.data,membership.isError,membership.isPending,uid]);
  const admin=user.labels.includes('towntapadmin')&&user.mfa;
  useEffect(()=>{
    let active=true;
    void AsyncStorage.getItem(intentKey).then(raw=>{
      if(!active||!raw)return;
      const data=JSON.parse(raw);
      if(typeof data?.city==='string')setCity(data.city);
      return AsyncStorage.removeItem(intentKey);
    }).catch(()=>{});
    return ()=>{active=false;};
  },[]);
  const [business, setBusiness] = useState<Business>();
  const [record, setRecord] = useState<{ row: MarketRecord; kind: RecordKind; businessMode: boolean; messageId?: string }>();
  const [supportTicketId, setSupportTicketId] = useState<string>();
  const [pushError, setPushError] = useState('');
  const connection = useConnection() ?? 'connecting';
  const pushNavigationRef = useRef<ReturnType<typeof createPushNavigation> | null>(null);
  const activePushRevision = useRef(0);
  useEffect(() => {
    if (!supportsPush) return;
    let active = true;
    let remove: (() => void) | undefined;
    const pushNavigation = createPushNavigation();
    pushNavigationRef.current = pushNavigation;
    activePushRevision.current = 0;
    setRecord(undefined);
    setSupportTicketId(undefined);
    const showNotifications = (error?: unknown) => {
      pushNavigation.begin();
      setRecord(undefined);
      setBusiness(undefined);
      setSupportTicketId(undefined);
      setPushError(error ? 'Could not open the linked item. Showing notifications; retry after reconnecting.' : '');
      setSection('Notifications');
    };
    const openDestination = (destination?: PushDestination) => {
      const revision = pushNavigation.begin();
      activePushRevision.current = revision;
      setBusiness(undefined);
      if (!destination) {
        showNotifications();
        return;
      }
      if (destination.screen === 'support') {
        setRecord(undefined);
        setSupportTicketId(destination.recordId);
        setPushError('');
        setSection('Support');
        return;
      }
      setRecord(undefined);
      setSupportTicketId(undefined);
      setPushError('');
      setSection('Notifications');
      void resolvePushRecord(
        () => loadPushRecord(destination,
          (kind, id) => tables.getRow<MarketRecord>({ databaseId, tableId: kind, rowId: id }),
          id => tables.getRow<Message>({ databaseId, tableId: 'messages', rowId: id })),
        () => active && pushNavigation.isCurrent(revision),
        result => setRecord({
          row: result.row, kind: destination.kind, businessMode: result.row.ownerId === uid,
          ...(result.messageId ? { messageId: result.messageId } : {}),
        }),
        showNotifications,
      );
    };
    void observePush(openDestination, () => active,uid)
      .then(cleanup => { if (active) remove = cleanup; else cleanup?.(); }).catch(() => {});
    return () => {
      active = false;
      pushNavigation.dispose();
      if (pushNavigationRef.current === pushNavigation) pushNavigationRef.current = null;
      remove?.();
    };
  }, [uid]);
  const fallbackPushDestination = (message: string) => {
    const pushNavigation = pushNavigationRef.current;
    if (pushNavigation && pushNavigation.isCurrent(activePushRevision.current)) {
      pushNavigation.begin();
      setRecord(undefined);
      setBusiness(undefined);
      setSupportTicketId(undefined);
      setPushError(message);
      setSection('Notifications');
    }
  };
  const fallbackSupportPush = () => fallbackPushDestination(
    'Could not open the linked support ticket. Showing notifications; retry after reconnecting.',
  );
  const fallbackMessagePush = () => fallbackPushDestination(
    'Could not open the linked message. Showing notifications; retry after reconnecting.',
  );
  const recipient = Query.equal('userId', user.$id);
  useInvalidation('notifications', undefined, section !== 'Notifications' || Boolean(record || business), recipient);
  const unread = useQuery({
    queryKey: ['rows', 'notifications', 'unread', user.$id],
    queryFn: async () => (await tables.listRows({ databaseId, tableId: 'notifications', total: true,
      queries: [recipient, Query.equal('read', false), Query.select(['$id']), Query.limit(1)] })).total,
  });
  const tabs=store?.role==='delivery'?courierTabs:store?operatorTabs.filter(([s])=>s!=='Earnings'||store.role!=='staff'):customerTabs;
  const open:OpenRecord=(row,kind,businessMode=false)=>{
    pushNavigationRef.current?.begin();
    setRecord({row,kind,businessMode});
  };
  const leaveRecord=()=>confirmLeaving(pending,()=>{
    pushNavigationRef.current?.begin();
    setRecord(undefined);
  });
  const home=tabs[0][0];
  const pending=useRef(new Set<symbol>()).current;
  const go=(name:string,switchStore?:()=>void)=>confirmLeaving(pending,()=>{
    switchStore?.();
    pushNavigationRef.current?.begin();
    setPushError('');
    setTab(undefined);setSection(name);setRecord(undefined);setBusiness(undefined);setService(undefined);reorder(undefined);setSupportTicketId(undefined);
    scroll.current?.scrollTo({y:0,animated:false});
  });
  const back=()=>{
    if(record)leaveRecord();
    else if(business)confirmLeaving(pending,()=>{pushNavigationRef.current?.begin();setBusiness(undefined);setService(undefined);setTab(undefined);reorder(undefined);});
    else if(section===home){
      if(!pending.size)return false;
      confirmLeaving(pending,()=>BackHandler.exitApp());
    }
    else go(tabs.some(([s])=>s===section)?home:'Profile');
    return true;
  };
  useEffect(()=>{
    const sub=BackHandler.addEventListener('hardwareBackPress',back);
    return ()=>sub.remove();
  });
  useEffect(()=>{scroll.current?.scrollTo({y:0,animated:false});},[record,business,section]);
  const repeat=(row:MarketRecord)=>void action.run(async()=>{
    const result=await tables.getRow<Business>({databaseId,tableId:'businesses',rowId:row.businessId});
    setTab(row.serviceId?'Services':'Products');setBusiness(result);setService(row.serviceId);reorder(row.serviceId?undefined:row);setRecord(undefined);
  });
  const enhanced=useWorkflows();
  const profile=<>
    <Persona name={user.name} email={user.email} role={store?.role??'Customer'} edit={()=>go('Account')}/>
    <Shortcuts items={['Bookings','Orders','Saved','Transactions']} go={go}/>
    <Card><Subtitle>My account</Subtitle>
      <Line label="Account" hint="Name, password, sessions and export" icon="person-circle-outline" onPress={()=>go('Account')}/>
      <Line label="Security" icon="lock-closed-outline" hint="Two-step verification" onPress={()=>go('Security')}/>
      <Line label="Settings" hint="Appearance, language, accessibility and storage" icon="language-outline" onPress={()=>go('Display')}/>
      <Line label="Notifications" icon="notifications-outline" onPress={()=>go('Notifications')}/>
    </Card>
    <Card>
      {store&&<Line label="Customer view" icon="home-outline" onPress={()=>go('Home',()=>setStore(undefined))}/>}
      <Line label={store?'Switch business':'Business workspace'} icon="storefront-outline" onPress={()=>go('Business')}/>
      <Line label="Deliveries" icon="bicycle-outline" hint="Assignments and cash history" onPress={()=>go('Deliveries')}/>
      {admin&&<Line label="Administration" icon="shield-checkmark-outline" onPress={()=>go('Administration')}/>}
    </Card>
    <Card>
      <Line label="Saved" icon="bookmark-outline" onPress={()=>go('Saved')}/>
      <Line label="Addresses" icon="location-outline" onPress={()=>go('Addresses')}/>
      <Line label="Interests" icon="heart-outline" onPress={()=>go('Interests')}/>
      <Line label="Quotes" icon="document-text-outline" onPress={()=>go('Quotes')}/>
      <Line label="Transactions" icon="wallet-outline" onPress={()=>go('Transactions')}/>
      <Line label="My activity" icon="time-outline" onPress={()=>go('My activity')}/>
      <Line label="My reviews" icon="star-outline" hint="Completed purchases and feedback" onPress={()=>go('My reviews')}/>
      <Line label="Messages" icon="chatbubbles-outline" onPress={()=>go('Messages')}/>
      <Line label="Blocked accounts" icon="ban-outline" onPress={()=>go('Blocked')}/>
    </Card>
    <Card>
      <Line label="Support" icon="headset-outline" onPress={()=>go('Support')}/>
      <Line label="Help and policies" icon="help-buoy-outline" onPress={()=>go('Help')}/>
      <Line label="Sign out" icon="log-out-outline" onPress={()=>go('Sign out')}/>
      <Line label="Close account" danger icon="trash-outline" onPress={()=>go('Close account')}/>
    </Card>
  </>;
  const panel=()=>{
    if(record)return <RecordDetail initial={record.row} kind={record.kind} uid={uid} businessMode={record.businessMode}
      initialMessageId={record.messageId} onFocusMessageUnavailable={record.messageId ? fallbackMessagePush : undefined}
      back={leaveRecord} again={repeat}/>;
    if(business)return <BusinessDetail onCheckout={()=>scroll.current?.scrollTo({y:0,animated:false})} key={business.$id} initialTab={tab} initialServiceId={service} previous={previous} business={business} userId={uid} openRecord={open} back={back}/>;
    switch(section){
      case 'Home':case 'Explore':return null;
      case 'Saved':return <><Saved uid={uid} open={setBusiness}/><SavedListings uid={uid} open={setBusiness}/></>;
      case 'Messages':return <><DirectInbox uid={uid}/><Inbox uid={uid} open={open}/></>;
      case 'My activity':return <ActivityFeed uid={uid} open={open}/>;
      case 'Offers':return <Coupons/>;
      case 'My reviews':return <MyRecords key="reviews" reviews uid={uid} open={open}/>;
      case 'Orders':case 'Bookings':case 'Deliveries':case 'Transactions':return <MyRecords initialOrders={section==='Orders'} key={section} uid={uid} open={open} delivery={section==='Deliveries'} money={section==='Transactions'}/>;
      case 'Business':return <BusinessWorkspace uid={uid} setSelected={item=>go(item.role==='delivery'?'Deliveries':'Dashboard',()=>setStore(item))}/>;
      case 'Notifications':return <Notifications go={go} uid={uid} open={open} support={id=>{go("Support");setSupportTicketId(id);}}/>;
      case 'Display':return <Settings go={go}/>;
      case 'Account':return <><Avatar uid={uid}/><AccountDetails user={user} logout={logout}/><ContactSettings uid={uid} phone={user.phone}/></>;
      case 'Security':return <><AccountSecurity uid={uid}/><TwoFactor/>{user.mfa&&<RecoveryCodes/>}<LinkedAccounts uid={uid}/></>;
      case 'Close account':return enhanced?<PrivacyAction logout={logout}/>:<CloseAccount/>;
      case 'Addresses':return <Addresses uid={uid}/>;
      case 'Quotes':return <Quotes id={uid}/>;
      case 'Blocked':return <Blocked uid={uid}/>;
      case 'Interests':return <Interests uid={uid}/>;
      case 'Help':return <Library back={()=>go('Profile')}/>;
      case 'Rate TownTap':return <Support uid={uid} admin={false} rating/>;
      case 'Support':return <Support uid={uid} admin={admin} selectedTicketId={supportTicketId} onSelectedTicketFailure={fallbackSupportPush}/>;
      case 'Administration':return admin?<AdminPanel approvals={<Approvals/>} support={<Support uid={uid} admin/>}/>:profile;
      case 'Sign out':return <Card><Title>Sign out?</Title><Copy>You will need to sign in again to see your bookings and conversations.</Copy>
        <Button label="Sign out" disabled={action.busy} onPress={()=>void action.run(()=>logout())}/><Button label="Cancel" secondary onPress={back}/></Card>;
      case 'Dashboard':case 'Requests':case 'Schedule':case 'Earnings':if(store&&store.role!=='delivery')return <Manage key={store.businessId+section} {...store} start={section} open={open}/>;return profile;
      default:return profile;
    }
  };
  const main=tabs.some(([s])=>s===section);
  const discovering=(section==='Home'||section==='Explore')&&!store;
  return <PendingForms.Provider value={pending}>
    <ScrollView ref={scroll} contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      {(business||discovering)&&!record ? connection!=='live'&&connection!=='connecting'&&
        <Text accessibilityLiveRegion="polite" style={[styles.muted,dark&&{color:colors.white}]}>{t(labels[connection])}</Text> :
      <View style={{flexDirection:'row',alignItems:'center',gap:9}}>
        {main||business||record?<Badge icon={store?'storefront-outline':'person-outline'}/>:<Round icon="arrow-back" label="Back" onPress={back}/>}
        <View style={{flex:1}}><Subtitle>{main&&section===home?user.name||'TownTap':t(section)}</Subtitle>
          <Text accessibilityLiveRegion="polite" style={[styles.muted,dark&&{color:colors.white}]}>{t(labels[connection])}</Text></View>
        <Round label={store?'Switch business':'Saved'} icon={store?'swap-horizontal-outline':'bookmark-outline'} onPress={()=>go(store?'Business':'Saved')}/>
        <View><Round label={t('Notifications')+' '+(unread.data??0)} icon="notifications-outline" onPress={()=>go('Notifications')}/>
          {!!unread.data&&<Text pointerEvents="none" style={{position:'absolute',right:-2,top:-4,backgroundColor:colors.navy,color:'white',fontWeight:'700',fontSize:11,borderRadius:10,paddingHorizontal:6,paddingVertical:2}}>{unread.data>99?'99+':unread.data}</Text>}</View>
      </View>}
      <PlatformNotice admin={admin}/>
      {action.feedback}
      {pushError ? <Copy>{pushError}</Copy> : null}
      {discovering&&<Discover explore={section==='Explore'} key={section+uid+city} hidden={!!business||!!record} name={user.name} account={()=>go('Profile')}
        notifications={()=>go('Notifications')} unread={unread.data} uid={uid} initialArea={city} open={(shop,k)=>{setTab(k);setBusiness(shop);}} listBusiness={()=>go('Business')}/>}
      {panel()}
    </ScrollView>
    <View style={{paddingHorizontal:10,paddingVertical:6}}><Dock<string> tabs={tabs} current={main?section:'Profile'} onSelect={go}/></View>
  </PendingForms.Provider>;
}
