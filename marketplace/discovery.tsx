import AsyncStorage from '@react-native-async-storage/async-storage';
import ExploreMap from './explore-map';
import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ScrollView, View } from 'react-native';
import * as Location from 'expo-location';
import DeliveryMap from './delivery-map';
import { catalogKey, execute, type Business, type Category, type MarketRecord, type Offering, type Review, type Row } from './backend';
import { useConnection, useRow, useRows } from './realtime';
import { Query } from './sdk';
import { Button, Card, Copy, Field, price, Rows, styles, Subtitle, Title, useAction, type Payload } from './ui';

export function Discover({ open, listBusiness, guest = false }: {
  open: (business: Business) => void; listBusiness: () => void; guest?: boolean;
}) {
  const [map, setMap] = useState(false);
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const [radius, setRadius] = useState(10);
  const [center, setCenter] = useState<Location.LocationObjectCoords>();
  const location = useAction();
  const categories = useRows<Category>('categories');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(name.trim()), 300);
    return () => clearTimeout(timer);
  }, [name]);
  const filters = [...(category ? [Query.equal('categoryId', category)] : []), ...(search.length >= 3 ? [Query.search('name', search)] : [])];
  if (center) filters.push(Query.between('latitude', Math.max(-90, center.latitude - radius / 110), Math.min(90, center.latitude + radius / 110)));
  const businesses = useRows<Business>('businesses', filters);
  function distance(business: Business) {
    if (!center || business.latitude == null || business.longitude == null) return Infinity;
    const rad = Math.PI / 180;
    const chord = Math.sin((business.latitude - center.latitude) * rad / 2) ** 2 +
      Math.cos(center.latitude * rad) * Math.cos(business.latitude * rad) * Math.sin((business.longitude - center.longitude) * rad / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(Math.min(1, chord)));
  }
  const results = center && businesses.data ? { ...businesses, data: { ...businesses.data, pages: businesses.data.pages.map(page =>
    ({ ...page, rows: page.rows.filter(business => distance(business) <= radius).sort((a, b) => distance(a) - distance(b)) })) } } : businesses;
  return <>
    <Title>Explore local businesses</Title>
    <View style={styles.row}><Button label="List" secondary={map} onPress={() => setMap(false)} />
      <Button label="Map" secondary={!map} onPress={() => setMap(true)} />
      {filters.length > 0 && <Button secondary label="Reset filters" onPress={() => { setName(''); setCategory(''); setCenter(undefined); }} />}
    </View>
    <Card>
      <Field label="Business name" placeholder="Search businesses" value={name} onChangeText={setName} />
      <Button secondary label={center ? 'Show all areas' : 'Use my location'} disabled={location.busy} onPress={() => {
        if (center) { setCenter(undefined); return; }
        void location.run(async () => {
          if (!(await Location.requestForegroundPermissionsAsync()).granted) throw new Error('Location permission is required for nearby search.');
          setCenter((await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })).coords);
        });
      }} />{location.feedback}
      {center && <View style={styles.row}>{[1, 2, 5, 10, 20].map(km =>
        <Button key={km} label={km + ' km'} secondary={radius !== km} onPress={() => setRadius(km)} />)}</View>}
      {name.trim().length > 0 && name.trim().length < 3 && <Copy>Enter at least 3 characters to search.</Copy>}
      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.row}>
      <Button label="All categories" secondary={Boolean(category)} onPress={() => setCategory('')} />
      <Rows query={categories} empty="No categories are available yet." render={item =>
        <Button label={item.name} secondary={item.$id !== category} onPress={() => setCategory(item.$id)} />} />
      </ScrollView>
    </Card>
    {map && results.data && <ExploreMap rows={results.data.pages.flatMap(page => page.rows)} open={open} />}
    {businesses.isSuccess && !filters.length && businesses.data.pages[0]?.rows.length === 0 ? <Card>
      <Subtitle>Be the first business here</Subtitle>
      <Copy>There are no published listings yet. Add your shop or service to start taking orders and bookings after approval.</Copy>
      <Button label={guest ? 'Sign in to list a business' : 'List your business'} onPress={listBusiness} />
    </Card> : <Rows query={results} empty={results.hasNextPage ? 'No matches on this page. Load more businesses to continue.' : 'There are no businesses matching this search.'} render={business =>
      <Card><Subtitle>{business.name}</Subtitle>{center && <Copy>{distance(business).toFixed(1)} km straight-line distance</Copy>}
        <Copy>{business.description}</Copy><Button label="View business" onPress={() => open(business)} /></Card>} />}
  </>;
}

export function ScheduleFields({ date, time, setDate, setTime }: { date: string; time: string; setDate: (value: string) => void; setTime: (value: string) => void }) {
  return <>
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

function Checkout({ offering, kind, close, completed, cart }: {
  cart?: CartLine[];
  offering: Offering; kind: 'services' | 'products'; close: () => void; completed: (row: MarketRecord) => void;
}) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [hold, setHold] = useState<{ $id: string; expiresAt: string; startAt: string }>();
  const [instructions, setInstructions] = useState('');
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!hold) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hold]);
  const remaining = hold ? Math.max(0, Math.ceil((Date.parse(hold.expiresAt) - now) / 1000)) : 0;
  const [quantity, setQuantity] = useState('1');
  const [address, setAddress] = useState('');
  const [delivery, setDelivery] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const action = useAction();
  const service = kind === 'services';
  let requested = '';
  let scheduleError = '';
  try {
    if (service && date && time) requested = appointmentTime(date, time);
  } catch (cause) {
    scheduleError = cause instanceof Error ? cause.message : 'Check the date and time.';
  }
  const features = useQuery({ queryKey: ['capabilities'], staleTime: 300000,
    queryFn: () => execute<{ contract: number; addressSearch: boolean }>('capabilities'), retry: false });
  const schedule = useRow<Row & { version: string }>('availability', offering.businessId, service);
  const connection = useConnection();
  const availability = useQuery({
    queryKey: ['availability', offering.$id, requested, schedule.data?.version],
    enabled: features.data?.contract === 2 && service && !hold && Boolean(requested) && connection !== 'offline',
    queryFn: () => execute<{ available: boolean }>('availability', { serviceId: offering.$id, startAt: requested }),
  });
  const submit = async () => {
    const record = await action.run(async (): Promise<{ action: string; input: Payload }> => {
      if (service) {
        if (!offering.durationMinutes) throw new Error('Service duration unavailable. Return to the business to refresh.');
        return { action: hold ? 'book' : 'holdBooking', input: {
          ...(hold ? { holdId: hold.$id } : {}),
          serviceId: offering.$id, expectedPrice: offering.priceMinor,
          expectedDuration: offering.durationMinutes, startAt: appointmentTime(date, time),
        } };
      }
      if (cart) return { action: 'order', input: {
        instructions: instructions.trim(), items: JSON.stringify(cart.map(line => ({ productId: line.offering.$id, quantity: line.quantity }))),
        expectedTotal: cart.reduce((sum, line) => sum + line.quantity * line.offering.priceMinor, 0),
        paymentMethod: delivery ? 'cash_on_delivery' : 'pay_at_store', deliveryAddress: address.trim(),
      } };
      if (!/^\d+$/.test(quantity) || Number(quantity) < 1) throw new Error('Enter a whole quantity greater than zero.');
      return { action: 'order', input: { productId: offering.$id, quantity: Number(quantity), expectedTotal: offering.priceMinor * Number(quantity), instructions, paymentMethod: delivery ? 'cash_on_delivery' : 'pay_at_store', deliveryAddress: address.trim() } };
    });
    if (!record) return;
    const result = await action.send<MarketRecord>(record.action, record.input);
    if (result && record.action === 'holdBooking') {
      setNow(Date.now());
      setHold(result as unknown as { $id: string; expiresAt: string; startAt: string });
    } else if (result) completed(result);
    else if (service && !hold) void availability.refetch();
  };
  return <Card>
    <Title>{cart ? 'Review order' : offering.name}</Title>
    {cart ? <>{cart.map(line => <Copy key={line.offering.$id}>{line.quantity} × {line.offering.name} · {price(line.quantity * line.offering.priceMinor)}</Copy>)}
      <Subtitle>Total {price(cart.reduce((sum, line) => sum + line.quantity * line.offering.priceMinor, 0))}</Subtitle></>
      : <Copy>{price(offering.priceMinor)} {service ? '· Cash on service' : 'each'}</Copy>}
    {service ? <>
      <Copy>{offering.durationMinutes} min · Asia/Kolkata · Pay after service</Copy>
      {hold ? <>
        <Subtitle>{date} · {time} IST</Subtitle>
        <Copy>{remaining ? 'Held for ' + Math.floor(remaining / 60) + ':' + String(remaining % 60).padStart(2, '0') : 'This hold expired. Select another time.'}</Copy>
        <Button label="Choose another time" secondary disabled={action.busy} onPress={() => void (async () => {
          if (!remaining || await action.send('releaseHold', { holdId: hold.$id }, '')) { setHold(undefined); setTime(''); }
        })()} />
      </> : <ScheduleFields date={date} time={time} setDate={setDate} setTime={setTime} />}
      <Copy>Cancel free while pending or before a confirmed visit starts. The business must confirm your request.</Copy>
    </> : <>
      <Field label="Order instructions (optional)" value={instructions} onChangeText={setInstructions} maxLength={320} />
      <Copy>Cancel free before acceptance. Contact the business after acceptance.</Copy>
      {!cart && <Field label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />}
      <View style={styles.row}>
        <Button label="Pay at store" secondary={delivery} onPress={() => setDelivery(false)} />
        <Button label="Cash on delivery" secondary={!delivery} onPress={() => setDelivery(true)} />
      </View>
      {delivery && <>
        <Field label="Delivery address" value={address} onChangeText={value => { setAddress(value); setSuggestions([]); }} multiline maxLength={500} />
        {features.data?.addressSearch && <Button label="Find address suggestions" secondary disabled={action.busy || address.trim().length < 4} onPress={() => void (async () => {
          const results = await action.send<string[]>('addressSearch', { query: address.trim() }, '');
          if (results) setSuggestions([...new Set(results)]);
        })()} />}
        {suggestions.map(suggestion => <Button key={suggestion} label={suggestion} secondary onPress={() => { setAddress(suggestion); setSuggestions([]); }} />)}
      </>}
    </>}
    {features.isError && <><Copy>Checkout needs the updated TownTap server. Your cart is saved on this device.</Copy>
      <Button label="Retry" secondary onPress={() => void features.refetch()} /></>}
    {scheduleError ? <Copy>{scheduleError}</Copy> : null}
    {requested && !hold && connection !== 'offline' ? availability.isError && !availability.isFetching
      ? <Button label="Retry availability check" secondary onPress={() => void availability.refetch()} />
      : <Copy>{availability.isFetching ? 'Checking availability…'
        : availability.data?.available ? 'Time is available' : 'Time already reserved. Try the next quarter hour.'}</Copy> : null}
    {action.feedback}
    <Button label={service ? hold ? 'Request booking' : 'Hold time for 5 minutes' : 'Place order'}
      disabled={features.data?.contract !== 2 || action.busy || connection === 'offline' || (service ? hold ? !remaining : !requested || availability.isFetching || availability.isError || !availability.data?.available : delivery && !address.trim())}
      onPress={() => void submit()} />
    <Button label="Back to business" secondary disabled={action.busy} onPress={() => {
      if (hold && remaining) void action.send('releaseHold', { holdId: hold.$id }, '').then(ok => { if (ok) close(); });
      else close();
    }} />
  </Card>;
}

export function BusinessDetail({ business, back, openRecord, signIn, userId }: {
  userId?: string; signIn?: () => void;
  business: Business; back: () => void; openRecord: (row: MarketRecord, kind: 'bookings' | 'orders') => void;
}) {
  const profile = useRow<Business>('businesses', business.$id);
  const current = profile.data ?? business;
  const idFilter = Query.equal('businessId', business.$id);
  const filters = [idFilter, Query.equal('active', true)];
  const services = useRows<Offering>('services', filters, true, idFilter);
  const products = useRows<Offering>('products', filters, true, idFilter);
  const reviews = useRows<Review>('reviews', [idFilter], true, idFilter);
  const [selectedId, setSelectedId] = useState<string>();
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
  const liveCart = cart.map(line => ({ ...line, offering: catalog.get(line.offering.$id) ?? line.offering }));
  const shortage = liveCart.some(line => !catalog.has(line.offering.$id) || (line.offering.stock ?? 0) < line.quantity);
  const selectedService = services.data?.pages.flatMap(page => page.rows).find(item => item.$id === selectedId);
  if (profile.data === null) return <Card><Title>Business unavailable</Title><Button label="Back" onPress={back} /></Card>;
  if (checkout && shortage) return <Card>
    <Title>Stock changed</Title><Copy>Review the quantities in your cart before placing this order.</Copy>
    <Button label="Review cart" onPress={() => setCheckout(false)} />
  </Card>;
  if (checkout && liveCart.length) return <Checkout offering={liveCart[0].offering} kind="products" cart={liveCart} close={() => setCheckout(false)}
    completed={row => { setCart([]); if (storage) void AsyncStorage.removeItem(storage).catch(() => setSaveFailed(true)); setCheckout(false); openRecord(row, 'orders'); }} />;
  if (selectedId && !selectedService) return <Card>
    <Title>Service unavailable</Title><Button label="Back to business" onPress={() => setSelectedId(undefined)} />
  </Card>;
  if (selectedService) return <Checkout kind="services" offering={selectedService} close={() => setSelectedId(undefined)}
    completed={row => openRecord(row, 'bookings')} />;
  return <>
    <Button label="Back to discovery" secondary onPress={back} />
    <Card><Title>{current.name}</Title><Copy>{current.description}</Copy>
      {current.hours && <><Subtitle>Opening hours · IST</Subtitle>{(JSON.parse(current.hours) as (number[] | null)[]).map((range, i) =>
        <Copy key={i}>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i]} · {range ? range.map(m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')).join(' – ') : 'Closed'}</Copy>)}</>}</Card>
    {current.latitude != null && current.longitude != null && <DeliveryMap longitude={current.longitude} latitude={current.latitude} />}
    {!signIn && <View style={styles.field}><Button secondary label="Save business" disabled={favorite.busy}
      onPress={() => void favorite.send('setFavorite', { businessId: business.$id, saved: true }, 'Added to saved businesses.')} />{favorite.feedback}</View>}
    <Subtitle>Services</Subtitle>
    <Rows query={services} empty="No bookable services." render={offering => <Card>
      <Subtitle>{offering.name}</Subtitle><Copy>{price(offering.priceMinor)} · {offering.durationMinutes} min</Copy>
      <Button label={signIn ? 'Sign in to book' : 'Book service'} onPress={signIn ?? (() => setSelectedId(offering.$id))} />
    </Card>} />
    <Subtitle>Products</Subtitle>
    <Rows query={products} empty="No products listed." render={offering => <Card>
      <Subtitle>{offering.name}</Subtitle><Copy>{price(offering.priceMinor)} · {offering.stock} in stock</Copy>
      <Button label={signIn ? 'Sign in to buy' : 'Add to cart'} disabled={restored !== storage || !offering.stock || (!cart.some(line => line.offering.$id === offering.$id) && cart.length >= 12)}
        onPress={signIn ?? (() => changeQuantity(offering, 1))} />
    </Card>} />
    {saveFailed && <Copy>Device cart storage unavailable. Review your order before leaving this page.</Copy>}
    {cart.length > 0 && <Card><Subtitle>Your cart</Subtitle>
      {liveCart.map(line => <View key={line.offering.$id} style={styles.field}><Copy>{line.quantity} × {line.offering.name} · {price(line.quantity * line.offering.priceMinor)}</Copy>
        {!catalog.has(line.offering.$id) ? <Copy>Listing unavailable</Copy> :
          (line.offering.stock ?? 0) < line.quantity && <Copy>Only {line.offering.stock} available</Copy>}
        <View style={styles.row}><Button secondary label="Remove one" onPress={() => changeQuantity(line.offering, -1)} />
          <Button secondary label="Add one" disabled={!catalog.has(line.offering.$id) || line.quantity >= Math.min(100, line.offering.stock ?? 0)} onPress={() => changeQuantity(line.offering, 1)} /></View></View>)}
      <Button label="Review order" disabled={shortage} onPress={() => setCheckout(true)} /></Card>}
    <Subtitle>Verified purchase reviews</Subtitle>
    <Rows query={reviews} empty="No reviews yet." render={review => <Card><Subtitle>{review.rating} / 5</Subtitle><Copy>{review.body}</Copy></Card>} />
  </>;
}
