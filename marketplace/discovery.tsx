import {PendingForms,confirmLeaving,usePendingForm} from './changes';
import {DirectMessage,linesOf} from './purchase';
import {DeliveryWindows,Professionals,Provider} from './options';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Coupons, ListingDetails, Ratings, ReviewItem, Slots, type Coupon } from './commerce';
import { coordinate, type Point } from './map-model';
import { distanceKm } from './catalog';
import { CourierApplication } from './access';
import { Photos,useQueuedPhoto } from './media';
import { Place } from './place';
import { Addresses, Directions, Report } from './personal';
import { OpeningHours, Status, useMinute } from './storefront';
import { Badge, Choice, Round, Strip, usePalette } from './elements';
import { useContext, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Text, View } from 'react-native';
import DeliveryMap from './delivery-map';
import { catalogKey, execute, type Business, type MarketRecord, type Offering, type Review, type Row } from './backend';
import { useConnection, useRow, useRows } from './realtime';
import { Query } from './sdk';
import { Button, Card, Copy, Field, price, Rows, styles, Subtitle, Title, useAction, type Payload } from './ui';

export { Discover } from './finder';
export function ScheduleFields({ date, time, setDate, setTime }: { date: string; time: string; setDate: (value: string) => void; setTime: (value: string) => void }) {
  return <>
    <Strip>{Array.from({length: 14},(_,i)=>{
      const d=new Date(Date.now()+330*60000+i*86400000);
      const key=d.toISOString().slice(0,10);
      return <Choice key={key} label={i===0?'Today':d.toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'})} selected={date===key} choose={()=>{setDate(key);setTime('');}}/>;
    })}</Strip>
    <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
    <Field label="India time (HH:MM, 24-hour)" value={time} onChangeText={setTime} />
  </>;
}

export function appointmentTime(date: string, time: string) {
  const datePieces = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timePieces = /^(\d{2}):(00|15|30|45)$/.exec(time);
  if (!datePieces || !timePieces) throw new Error('Enter a valid date and a time in 15-minute increments.');
  const [, year, month, day] = datePieces.map(Number);
  const [, hour, minute] = timePieces.map(Number);
  const value = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (value.getUTCFullYear() !== year || value.getUTCMonth() !== month - 1 || value.getUTCDate() !== day ||
    value.getUTCHours() !== hour || value.getUTCMinutes() !== minute || value.getTime() - 330 * 60000 <= Date.now()) {
    throw new Error('Enter a valid future appointment date and time.');
  }
  return new Date(value.getTime() - 330 * 60000).toISOString();
}

type CartLine = { offering: Offering; quantity: number };

function Checkout({ offering, kind, close, completed, cart, userId, business }: {
  userId?: string; business: Business;
  cart?: CartLine[];
  offering: Offering; kind: 'services' | 'products'; close: () => void; completed: (row: MarketRecord) => void;
}) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [hold, setHold] = useState<{ $id: string; expiresAt: string; startAt: string }>();
  const [instructions, setInstructions] = useState('');
  const [coupon,setCoupon]=useState<Coupon>();
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!hold && !coupon) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hold,coupon]);
  const remaining = hold ? Math.max(0, Math.ceil((Date.parse(hold.expiresAt) - now) / 1000)) : 0;
  const [quantity, setQuantity] = useState('1');
  const [address, setAddress] = useState('');
  const [deliverAt,reserve]=useState('');
  const [staffKey,assign]=useState('');
  const [failed,markFailed]=useState(false);
  const [pin, setPin] = useState<Point>();
  const shop=coordinate(business.longitude,business.latitude);
  const km=pin && shop?distanceKm(business,{latitude:pin[1],longitude:pin[0]}):undefined;
  const destination=():Payload=>({...features.data?.workflows&&{workflows:true},...delivery&&deliverAt&&{deliverAt},...features.data?.handoff&&{verifyHandoff:true},...delivery && pin && features.data?.mapPins ? {deliveryLatitude:pin[1],deliveryLongitude:pin[0]} : {}});
  const [visit,setVisit]=useState(business.visit==='home'?'home':'store');
  const [offers,toggleOffers]=useState(false);
  const subtotal=cart?.reduce((sum,line)=>sum+line.quantity*line.offering.priceMinor,0)??0;
  const discount=coupon && coupon.enabled && coupon.businessId===business.$id && subtotal>=coupon.minimumMinor && coupon.discountMinor>0 && coupon.discountMinor<subtotal && Date.parse(coupon.expiresAt)>Date.now()?coupon.discountMinor:0;
  const [delivery, setDelivery] = useState(false);
  const fee=delivery?(business.deliveryFeeMinor??0):0;
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const action = useAction();
  const service = kind === 'services';
  const photo=useQueuedPhoto('Select reference photo');
  const [booked,finish]=useState<MarketRecord>();
  const forms=useContext(PendingForms);
  usePendingForm(!booked&&!!(instructions||address||pin||quantity!=='1'));
  let requested = '';
  let scheduleError = '';
  try {
    if (service && date && time) requested = appointmentTime(date, time);
  } catch (cause) {
    scheduleError = cause instanceof Error ? cause.message : 'Check the date and time.';
  }
  const features = useQuery({ queryKey: ['capabilities'], staleTime: 300000,
    queryFn: () => execute<{ contract: number; workflows?:boolean; addressSearch: boolean; mapPins?:boolean; handoff?:boolean }>('capabilities'), retry: false });
  const schedule = useRow<Row & { version: string }>('availability', offering.businessId, service);
  const connection = useConnection();
  const availability = useQuery({
    queryKey: ['availability', offering.$id, requested, schedule.data?.version],
    enabled: features.data?.contract === 2 && service && !hold && Boolean(requested) && connection !== 'offline',
    queryFn: () => execute<{ available: boolean }>('availability', { serviceId: offering.$id, startAt: requested }),
  });
  const submit = async () => {
    markFailed(false);
    const record = await action.run(async (): Promise<{ action: string; input: Payload }> => {
      if (service) {
        if (!offering.durationMinutes) throw new Error('Service duration unavailable. Return to the business to refresh.');
        return { action: hold ? 'book' : 'holdBooking', input: {
          ...(hold ? { holdId: hold.$id, visit, address, instructions,...(staffKey?{staffKey}:{}),...(visit==='home'&&pin?{deliveryLatitude:pin[1],deliveryLongitude:pin[0]}:{}) } : {}),
          serviceId: offering.$id, expectedPrice: offering.priceMinor,
          expectedDuration: offering.durationMinutes, startAt: appointmentTime(date, time),
        } };
      }
      if (cart && coupon && (!discount || Date.parse(coupon.expiresAt)<=Date.now())) throw new Error('Remove the expired or invalid coupon to continue.');
      if (cart) return { action: 'order', input: {
        instructions: instructions.trim(), items: JSON.stringify(cart.map(line => ({ productId: line.offering.$id, quantity: line.quantity }))),
        expectedTotal: subtotal-discount+fee, ...(coupon && discount ? {coupon:coupon.code}:{}),
        paymentMethod: delivery ? 'cash_on_delivery' : 'pay_at_store', deliveryAddress: address.trim(), ...destination(),
      } };
      if (!/^\d+$/.test(quantity) || Number(quantity) < 1) throw new Error('Enter a whole quantity greater than zero.');
      return { action: 'order', input: { productId: offering.$id, quantity: Number(quantity), expectedTotal: offering.priceMinor * Number(quantity)+fee, instructions, paymentMethod: delivery ? 'cash_on_delivery' : 'pay_at_store', deliveryAddress: address.trim(), ...destination() } };
    });
    if (!record) return;
    const result = await action.send<MarketRecord>(record.action, record.input);
    if (result && record.action === 'holdBooking') {
      setNow(Date.now());
      setHold(result as unknown as { $id: string; expiresAt: string; startAt: string });
    } else if(result&&service&&photo.asset){
      finish(result);
      await photo.send({kind:'reference',recordId:result.$id});
    } else if (result) completed(result);
    else { markFailed(true); if(service&&!hold)void availability.refetch(); }
  };
  if(booked)return <Card><Title>Booking requested</Title><Copy>{booked.name} · {booked.$id}</Copy>
    {photo.asset?photo.fields:<Copy>Check your booking for updates.</Copy>}
    <Button label="Open booking" disabled={photo.busy} onPress={()=>completed(booked)}/></Card>;
  return <Card>
    <Title>{cart ? 'Review order' : offering.name}</Title>
    {cart ? <>{cart.map(line => <Copy key={line.offering.$id}>{line.quantity} × {line.offering.name} · {price(line.quantity * line.offering.priceMinor)}</Copy>)}
      {discount>0 && <Copy>Discount · −{price(discount)}</Copy>}<Copy>Items · {price(subtotal)}</Copy><Copy>{delivery?'Delivery':'Pickup'} · {price(fee)}</Copy>
      <Subtitle>Total {price(subtotal-discount+fee)}</Subtitle><Copy>The displayed amount is payable in cash. No extra tax is added at checkout. Ask the shop for a tax invoice if required.</Copy>
      <Button secondary label={coupon?'Remove coupon':offers?'Hide offers':'Apply coupon'} onPress={()=>{setCoupon(undefined);toggleOffers(!coupon&&!offers);}}/>
      {coupon&&!discount ? <Copy>Coupon not applicable. Remove it or change your cart.</Copy> : null}
      {offers&&<Coupons businessId={business.$id} choose={item=>{setCoupon(item);toggleOffers(false);}}/>}</>
      : <Copy>{price(offering.priceMinor)} {service ? '· Cash on service' : 'each'}</Copy>}
    {service ? <>
      <Provider business={business}/>
      <Copy>{offering.durationMinutes} min · Asia/Kolkata · Pay after service</Copy>
      {hold ? <>
        <Subtitle>{date} · {time} IST</Subtitle>
        <Copy>{remaining ? 'Held for ' + Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0') : 'This hold expired. Select another time.'}</Copy>
        <Button label="Choose another time" secondary disabled={action.busy} onPress={() => void (async () => {
          if (!remaining || await action.send('releaseHold', { holdId: hold.$id }, '')) { setHold(undefined); setTime('');assign(''); }
        })()} />
      </> : <ScheduleFields date={date} time={time} setDate={setDate} setTime={setTime} />}
      {!hold && features.data?.contract===2 && <Slots day={date} version={schedule.data?.version} time={time} choose={setTime} serviceId={offering.$id}/>}
      {hold&&features.data?.workflows&&<Professionals serviceId={offering.$id} startAt={hold.startAt} selected={staffKey} select={assign}/>}
      {business.visit==='both' && <Strip>{['store','home'].map(type=><Choice key={type} label={type==='store'?'At business':'Home visit'} selected={visit===type} choose={()=>setVisit(type)}/>)}</Strip>}
      {visit==='home'&&<><Field label="Visit address" value={address} onChangeText={v=>{setAddress(v);setPin(undefined)}} multiline maxLength={500}/>
        {userId && <Addresses uid={userId} choose={(v,p)=>{setAddress(v);setPin(p)}}/>}{features.data?.workflows&&<><Place initial={shop} value={pin} change={setPin}/>{!!business.radius&&<Copy>{km==null?"Pin your address to check service coverage.":km<=business.radius?"Inside the service area":"Outside the service area"}</Copy>}</>}</>}
      {hold&&<>{photo.fields}<Copy>Your reference photo is shared with the business after the booking request is created.</Copy></>}
      <Field label="Service requirements" multiline maxLength={320} value={instructions} onChangeText={setInstructions}/>
      <Copy>Cancel free while pending or before a confirmed visit starts. The business must confirm your request.</Copy>
    </> : <>
      <Field label="Order instructions (optional)" value={instructions} onChangeText={setInstructions} maxLength={320} />
      <Copy>Cancel free before acceptance. Contact the business after acceptance.</Copy>
      {features.data?.handoff&&<Copy>You’ll get a six-digit handoff code. Share it only when you receive your order.</Copy>}
      {!cart && <Field label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />}
      <View style={styles.row}>
        <Button label="Pay at store" secondary={delivery} onPress={() => setDelivery(false)} />
        <Button label="Cash on delivery" disabled={business.pickupOnly} secondary={!delivery} onPress={() => setDelivery(true)} />
      </View>
      {delivery && <>
        {features.data?.workflows&&<DeliveryWindows businessId={business.$id} selected={deliverAt} select={reserve}/>}
        {features.data?.workflows&&!!business.radius&&!shop&&<Copy>Delivery unavailable until the business adds a location. Choose pickup.</Copy>}
        <Field label="Delivery address" value={address} onChangeText={value => { setAddress(value); setPin(undefined); setSuggestions([]); }} multiline maxLength={500} />
        {userId && <Addresses uid={userId} choose={(address,selected)=>{setAddress(address);setPin(selected);}}/>}
        {features.data?.mapPins && <>
          <Place initial={shop} value={pin} change={setPin}/>
          {shop && business.radius && <Copy>{km==null?'Pin your address to check delivery coverage.':km.toFixed(1)+' km · '+(km>business.radius?'Outside coverage':'Within coverage')}</Copy>}
        </>}
        {features.data?.addressSearch && <Button label="Find address suggestions" secondary disabled={action.busy || address.trim().length < 4} onPress={() => void (async () => {
          const results = await action.send<string[]>('addressSearch', { query: address.trim() }, '');
          if (results) setSuggestions([...new Set(results)]);
        })()} />}
        {suggestions.map(suggestion => <Button key={suggestion} label={suggestion} secondary onPress={() => { setAddress(suggestion); setPin(undefined); setSuggestions([]); }} />)}
      </>}
    </>}
    {features.isError && <><Copy>Checkout needs the updated TownTap server. Your cart is saved on this device.</Copy>
      <Button label="Retry" secondary onPress={() => void features.refetch()} /></>}
    {scheduleError ? <Copy>{scheduleError}</Copy> : null}
    {requested && !hold && connection !== 'offline' ? availability.isError && !availability.isFetching
      ? <Button label="Retry availability check" secondary onPress={() => void availability.refetch()} />
      : <Copy>{availability.isFetching ? 'Checking availability…'
        : availability.data?.available ? 'Time is available' : 'Time already reserved. Try the next quarter hour.'}</Copy> : null}
    {action.busy&&<Copy>{service?'Checking your appointment…':'Processing your order…'}</Copy>}
    {failed&&<Subtitle>{service?'Booking unsuccessful':'Order unsuccessful'}</Subtitle>}
    {action.feedback}
    <Button label={service ? hold ? 'Request booking' : 'Hold time for 5 minutes' : failed?'Retry order':'Place order'}
      disabled={delivery&&deliverAt==='pending'||!!(features.data?.workflows&&business.radius&&(delivery||service&&hold&&visit==='home')&&(km==null||km>business.radius))||features.data?.contract !== 2 || business.accepting===false || Boolean(coupon&&!discount) || (service&&visit==='home'&&address.trim().length<4) || action.busy || connection === 'offline' || (service ? hold ? !remaining : !requested || availability.isFetching || availability.isError || !availability.data?.available : delivery && (!address.trim() || Boolean(features.data?.mapPins && shop && business.radius && (km==null||km>business.radius))))}
      onPress={() => void submit()} />
    <Button label="Back to business" secondary disabled={action.busy} onPress={() => confirmLeaving(forms??new Set<symbol>(),()=>{
      if (hold && remaining) void action.send('releaseHold', { holdId: hold.$id }, '').then(ok => { if (ok) close(); });
      else close();
    })} />
  </Card>;
}

export function BusinessDetail({ business, previous, initialTab, back, openRecord, signIn, userId, initialServiceId, onCheckout }: {
  onCheckout?: () => void;
  previous?:MarketRecord;
  initialServiceId?:string;
  initialTab?:string;
  userId?: string; signIn?: () => void;
  business: Business; back: () => void; openRecord: (row: MarketRecord, kind: 'bookings' | 'orders') => void;
}) {
  const now = useMinute();
  const palette = usePalette();
  const [tab, setTab] = useState<string|undefined>(initialTab);
  const profile = useRow<Business>('businesses', business.$id);
  const current = profile.data ?? business;
  const idFilter = Query.equal('businessId', business.$id);
  const filters = [idFilter, Query.equal('active', true)];
  const services = useRows<Offering>('services', filters, true, idFilter);
  const products = useRows<Offering>('products', filters, true, idFilter);
  const reviews = useRows<Review>('reviews', [idFilter], true, idFilter);
  const [selectedId, setSelectedId] = useState<string | undefined>(initialServiceId);
  const [repeat,offerRepeat]=useState(previous);
  const [cart, setCart] = useState<CartLine[]>([]);
  const storage = userId ? [catalogKey(), 'cart', userId, business.$id].join('|') : '';
  const [restored, setRestored] = useState('');
  const [saveFailed, setSaveFailed] = useState(false);
  useEffect(() => {
    if (!storage) return;
    let active = true;
    void AsyncStorage.getItem(storage).then(saved => {
      if (!active || !saved) return;
      const lines: CartLine[] = JSON.parse(saved);
      if (Array.isArray(lines)) setCart(lines.filter(line => line?.offering?.businessId === business.$id &&
        Number.isSafeInteger(line.quantity) && line.quantity >= 1 && line.quantity <= 100).slice(0, 12));
    }).catch(() => { if (active) setSaveFailed(true); }).finally(() => { if (active) setRestored(storage); });
    return () => { active = false; };
  }, [business.$id, storage]);
  useEffect(() => {
    if (!storage || restored !== storage) return;
    const pending = cart.length ? AsyncStorage.setItem(storage, JSON.stringify(cart)) : AsyncStorage.removeItem(storage);
    void pending.catch(() => setSaveFailed(true));
  }, [cart, restored, storage]);
  const [checkout, setCheckout] = useState(false);
  function changeQuantity(offering: Offering, by: number) {
    setCart(previous => {
      const previousQuantity = previous.find(line => line.offering.$id === offering.$id)?.quantity ?? 0;
      const quantity = by < 0 ? previousQuantity + by : Math.min(offering.stock ?? 0, 100, previousQuantity + by);
      const remaining = previous.filter(line => line.offering.$id !== offering.$id);
      return quantity > 0 ? [...remaining, { offering, quantity }] : remaining;
    });
  }
  const favorite = useAction();
  const catalog = new Map(products.data?.pages.flatMap(page => page.rows.map(item => [item.$id, item] as const)));
  const againLines=repeat?linesOf(repeat):[];
  const missing = [...new Set([...againLines.map(line=>line.productId),...cart.map(line=>line.offering.$id)])].filter(id=>!catalog.has(id)).sort();
  // A cart restored on another page still needs current prices and inventory.
  const extra = useRows<Offering>('products', missing.length ? [...filters, Query.equal('$id',missing)] : [],
    missing.length>0 && !products.isPending, idFilter);
  if(missing.length) for(const row of extra.data?.pages[0].rows??[]) catalog.set(row.$id,row);
  const refreshing = cart.length > 0 && (products.isPending || (missing.length>0&&extra.isPending));
  const liveCart = cart.map(line => ({ ...line, offering: catalog.get(line.offering.$id) ?? line.offering }));
  const shortage = liveCart.some(line => !catalog.has(line.offering.$id) || (line.offering.stock ?? 0) < line.quantity);
  const localService = services.data?.pages.flatMap(page=>page.rows).find(item=>item.$id===selectedId);
  const lookup = useRow<Offering>('services', selectedId??'', !!selectedId&&!localService&&!services.isPending);
  const selectedService = localService ?? (lookup.data?.businessId===business.$id&&lookup.data.active?lookup.data:undefined);
  const currentTab = tab ?? (services.isSuccess&&!services.data.pages[0].rows.length&&products.data?.pages[0].rows.length?'Products':'Services');
  const reviewRows = reviews.data?.pages.flatMap(page=>page.rows)??[];
  const total = liveCart.reduce((sum,line)=>sum+line.quantity*line.offering.priceMinor,0);
  const available = current.accepting!==false && profile.isSuccess;
  if (selectedId&&!selectedService&&(services.isPending||lookup.isPending)) return <Card>
    <Copy>Checking this service…</Copy><Button secondary label="Back to business" onPress={()=>setSelectedId(undefined)}/>
  </Card>;
  if (profile.data === null) return <Card><Title>Business unavailable</Title><Button label="Back" onPress={back} /></Card>;
  if (checkout && (shortage || !available)) return <Card>
    <Title>Check your cart</Title><Copy>Confirm current availability and quantities before placing this order.</Copy>
    <Button label="Review cart" onPress={() => setCheckout(false)} />
  </Card>;
  if (checkout && liveCart.length) return <Checkout userId={userId} business={current} offering={liveCart[0].offering} kind="products" cart={liveCart} close={() => setCheckout(false)}
    completed={row => { setCart([]); if (storage) void AsyncStorage.removeItem(storage).catch(() => setSaveFailed(true)); setCheckout(false); openRecord(row, 'orders'); }} />;
  if (selectedId && !selectedService) return <Card>
    <Title>Service unavailable</Title>{lookup.isError&&<Button label="Retry" onPress={()=>void lookup.refetch()}/>}
    <Button label="Back to business" onPress={() => setSelectedId(undefined)} />
  </Card>;
  if (selectedService && selectedId) return <Checkout userId={userId} business={current} kind="services" offering={selectedService} close={() => setSelectedId(undefined)}
    completed={row => openRecord(row, 'bookings')} />;
  return <>
    <View style={styles.row}>
      <Round label="Back to discovery" icon="arrow-back" onPress={back}/>
      <View style={{flex:1}}><Subtitle>TownTap</Subtitle></View>
      {!signIn && <Button secondary label="Save business" disabled={favorite.busy || !profile.isSuccess}
        onPress={() => void favorite.send('setFavorite', { businessId: business.$id, saved: true }, 'Added to saved businesses.')} />}
    </View>
    {favorite.feedback}
    {profile.isError && <Button secondary label="Retry business details" onPress={()=>void profile.refetch()}/>}
    <Card>
      <View style={{flexDirection:'row',gap:12,alignItems:'center'}}>
        <Badge icon="storefront-outline" size={53}/>
        <View style={{flex:1,gap:5}}>
          <Title>{current.name}</Title>
      {!signIn&&<><DirectMessage businessId={current.$id} label="Contact business"/><CourierApplication businessId={current.$id}/></>}
      {repeat&&<Card><Subtitle>Reorder at current prices</Subtitle>
        {againLines.map(l=>{const p=catalog.get(l.productId);return <Copy key={l.productId}>{l.quantity} × {l.name} · {p&&p.stock!>=l.quantity?price(p.priceMinor*l.quantity):'Unavailable'}</Copy>})}
        <Button label={cart.length?'Replace cart with this order':'Add previous order to cart'} disabled={!againLines.length||restored!==storage||againLines.some(l=>(catalog.get(l.productId)?.stock??0)<l.quantity)}
          onPress={()=>{setCart(againLines.map(l=>({offering:catalog.get(l.productId)!,quantity:l.quantity})));offerRepeat(undefined);setCheckout(true)}}/>
        <Button label="Keep shopping" secondary onPress={()=>offerRepeat(undefined)}/></Card>}
          {!!current.area && <Text style={{color:palette.note,fontSize:15}}>{current.area}</Text>}
        </View>
      </View>
      <View style={styles.row}>
        <Status shop={current} now={now}/>
        {reviewRows.length>0 && <Text style={{color:palette.note}}>★ {(reviewRows.reduce((sum,r)=>sum+r.rating,0)/reviewRows.length).toFixed(1)} · {reviewRows.length}{reviews.hasNextPage?'+':''} {reviews.hasNextPage?'recent ':''}reviews</Text>}
      </View>
      <Copy>{current.description}</Copy>
      <OpeningHours shop={current}/>
    </Card>
    <Strip>{['Services','Products','Reviews','About','Gallery'].map(name=>
      <Choice key={name} label={name} selected={currentTab===name} choose={()=>setTab(name)}/>)}</Strip>
    {currentTab==='Services'&&<>
    <Rows query={services} empty="No bookable services." render={offering => <Card>
      <Subtitle>{offering.name}</Subtitle><Copy>{price(offering.priceMinor)} · {offering.durationMinutes} min</Copy>
      <ListingDetails item={offering} service all={services.data?.pages.flatMap(p=>p.rows)??[]} select={o=>{if(signIn)signIn();else if(available){setSelectedId(o.$id);onCheckout?.()}}} guest={Boolean(signIn)}/>
      <Button disabled={!available} label={signIn ? 'Sign in to book' : 'Book service'} onPress={signIn ?? (() => { setSelectedId(offering.$id); onCheckout?.(); })} />
    </Card>} />
    </>}
    {currentTab==='Products'&&<>
      {!signIn&&!cart.length&&!repeat&&<Copy>Your cart is empty. Add a product to get started.</Copy>}
    <Rows query={products} empty="No products listed." render={offering => <Card>
      <Subtitle>{offering.name}</Subtitle><Copy>{price(offering.priceMinor)} · {offering.stock} in stock</Copy>
      <ListingDetails item={offering} all={[...catalog.values()]} select={o=>{if(signIn)signIn();else if(available&&restored===storage&&(cart.length<12||cart.some(l=>l.offering.$id===o.$id)))changeQuantity(o,1)}} guest={Boolean(signIn)}/>
      <Button label={signIn ? 'Sign in to buy' : 'Add to cart'} disabled={!available || restored !== storage || !offering.stock || (cart.find(line=>line.offering.$id===offering.$id)?.quantity??0)>=Math.min(offering.stock??0,100) || (!cart.some(line => line.offering.$id === offering.$id) && cart.length >= 12)}
        onPress={signIn ?? (() => changeQuantity(offering, 1))} />
    </Card>} />
    </>}
    {currentTab==='Reviews'&&<>
      <Subtitle>Verified purchase reviews</Subtitle>
      <Ratings rows={reviewRows} partial={reviews.hasNextPage}/>
      <Rows query={reviews} empty="No reviews yet." render={review=><ReviewItem review={review} guest={Boolean(signIn)}/>}/>
    </>}
    {currentTab==='Gallery'&&<Card>
      <Subtitle>Shop gallery</Subtitle>
      <Photos label="Business logo" kind="logo" recordId={current.$id}/>
      <Photos label="Cover image" kind="cover" recordId={current.$id}/>
      <Photos label="Shop photos" kind="gallery" recordId={current.$id}/>
    </Card>}
    {currentTab==='About'&&<Card>
      <Subtitle>{current.name}</Subtitle>
      {!!current.area && <Copy>{current.area}</Copy>}
      {current.radius!=null && <Copy>Service radius · {current.radius} km</Copy>}
      {current.experience!=null && <Copy>Experience · {current.experience} years</Copy>}
      {current.pickupOnly && <Copy>Pickup only</Copy>}
      {current.latitude!=null && current.longitude!=null && <>
        <DeliveryMap longitude={current.longitude} latitude={current.latitude}/>
        <Directions destination={current.latitude+','+current.longitude}/>
      </>}
      {!signIn && <Report subject={'Business '+business.$id}/>}
    </Card>}
    {saveFailed && <Copy>Device cart storage unavailable. Review your order before leaving this page.</Copy>}
    {cart.length > 0 && <Card><Subtitle>Your cart</Subtitle>
      {refreshing&&<Copy>Checking prices and stock…</Copy>}
      {missing.length>0&&extra.isError&&<Button secondary label="Retry cart refresh" onPress={()=>void extra.refetch()}/>}
      {liveCart.map(line => <View key={line.offering.$id} style={styles.field}><Copy>{line.quantity} × {line.offering.name} · {price(line.quantity * line.offering.priceMinor)}</Copy>
        {!catalog.has(line.offering.$id) ? !refreshing && <Copy>Listing unavailable</Copy> :
          (line.offering.stock ?? 0) < line.quantity && <Copy>Only {line.offering.stock} available</Copy>}
        {catalog.has(line.offering.$id)&&<Button secondary label="Save for later" disabled={favorite.busy} onPress={()=>void favorite.send('saveItem',{kind:'products',itemId:line.offering.$id},'Moved to Saved.').then(ok=>{if(ok)changeQuantity(line.offering,-line.quantity);})}/>}
        <View style={styles.row}><Button secondary label="Remove one" onPress={() => changeQuantity(line.offering, -1)} />
          <Button secondary label="Add one" disabled={!catalog.has(line.offering.$id) || line.quantity >= Math.min(100, line.offering.stock ?? 0)} onPress={() => changeQuantity(line.offering, 1)} /></View></View>)}
      {!shortage&&<Subtitle>Subtotal · {price(total)}</Subtitle>}
      <Button label="Review order" disabled={shortage || !available || refreshing} onPress={() => { setCheckout(true); onCheckout?.(); }} /></Card>}
  </>;
}
