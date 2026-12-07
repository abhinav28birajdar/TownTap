import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ScrollView, View } from 'react-native';
import { execute, type Business, type Category, type MarketRecord, type Offering, type Review } from './backend';
import { useConnection, useRow, useRows } from './realtime';
import { Query } from './sdk';
import { Button, Card, Copy, Field, price, Rows, styles, Subtitle, Title, useAction, type Payload } from './ui';

export function Discover({ open }: { open: (business: Business) => void }) {
  const [name, setName] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('');
  const categories = useRows<Category>('categories');
  useEffect(() => {
    const timer = setTimeout(() => setSearch(name.trim()), 300);
    return () => clearTimeout(timer);
  }, [name]);
  const filters = [...(category ? [Query.equal('categoryId', category)] : []), ...(search.length >= 3 ? [Query.search('name', search)] : [])];
  const businesses = useRows<Business>('businesses', filters);
  return <>
    <Title>Explore local businesses</Title>
    <Card>
      <Field label="Business name" placeholder="Search businesses" value={name} onChangeText={setName} />
      {name.trim().length > 0 && name.trim().length < 3 && <Copy>Enter at least 3 characters to search.</Copy>}
      <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.row}>
      <Button label="All categories" secondary={Boolean(category)} onPress={() => setCategory('')} />
      <Rows query={categories} empty="No categories are available yet." render={item =>
        <Button label={item.name} secondary={item.$id !== category} onPress={() => setCategory(item.$id)} />} />
      </ScrollView>
    </Card>
    <Rows query={businesses} empty="There are no businesses matching this search." render={business =>
      <Card><Subtitle>{business.name}</Subtitle><Copy>{business.description}</Copy><Button label="View business" onPress={() => open(business)} /></Card>} />
  </>;
}

export function ScheduleFields({ date, time, setDate, setTime }: { date: string; time: string; setDate: (value: string) => void; setTime: (value: string) => void }) {
  return <>
    <Field label="Date (YYYY-MM-DD)" value={date} onChangeText={setDate} />
    <Field label="Local time (HH:MM, 24-hour)" value={time} onChangeText={setTime} />
  </>;
}

export function appointmentTime(date: string, time: string) {
  const datePieces = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  const timePieces = /^(\d{2}):(00|15|30|45)$/.exec(time);
  if (!datePieces || !timePieces) throw new Error('Enter a valid date and a time in 15-minute increments.');
  const [, year, month, day] = datePieces.map(Number);
  const [, hour, minute] = timePieces.map(Number);
  const value = new Date(year, month - 1, day, hour, minute);
  if (value.getFullYear() !== year || value.getMonth() !== month - 1 || value.getDate() !== day ||
    value.getHours() !== hour || value.getMinutes() !== minute || value.getTime() <= Date.now()) {
    throw new Error('Enter a valid future appointment date and time.');
  }
  return value.toISOString();
}

function Checkout({ offering, kind, close, completed }: {
  offering: Offering; kind: 'services' | 'products'; close: () => void; completed: (row: MarketRecord) => void;
}) {
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [address, setAddress] = useState('');
  const [delivery, setDelivery] = useState(false);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const action = useAction();
  const service = kind === 'services';
  let requested = '';
  try {
    if (service && date && time) requested = appointmentTime(date, time);
  } catch {
    // The form reports incomplete or invalid input when submitted.
  }
  const schedule = useRow('availability', offering.businessId, service);
  const connection = useConnection();
  const availability = useQuery({
    queryKey: ['availability', offering.$id, requested, schedule.data?.$updatedAt],
    enabled: service && Boolean(requested) && connection !== 'offline',
    queryFn: () => execute<{ available: boolean }>('availability', { serviceId: offering.$id, startAt: requested }),
  });
  const submit = async () => {
    const record = await action.run(async (): Promise<{ action: string; input: Payload }> => {
      if (service) return { action: 'book', input: { serviceId: offering.$id, startAt: appointmentTime(date, time) } };
      if (!/^\d+$/.test(quantity) || Number(quantity) < 1) throw new Error('Enter a whole quantity greater than zero.');
      return { action: 'order', input: { productId: offering.$id, quantity: Number(quantity), paymentMethod: delivery ? 'cash_on_delivery' : 'pay_at_store', deliveryAddress: address.trim() } };
    });
    if (!record) return;
    const result = await action.send<MarketRecord>(record.action, record.input);
    if (result) completed(result);
  };
  return <Card>
    <Title>{offering.name}</Title>
    <Copy>{price(offering.priceMinor)} {service ? '· Cash on service' : 'each'}</Copy>
    {service ? <ScheduleFields date={date} time={time} setDate={setDate} setTime={setTime} /> : <>
      <Field label="Quantity" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
      <View style={styles.row}>
        <Button label="Pay at store" secondary={delivery} onPress={() => setDelivery(false)} />
        <Button label="Cash on delivery" secondary={!delivery} onPress={() => setDelivery(true)} />
      </View>
      {delivery && <>
        <Field label="Delivery address" value={address} onChangeText={value => { setAddress(value); setSuggestions([]); }} multiline maxLength={500} />
        <Button label="Find address suggestions" secondary disabled={action.busy || address.trim().length < 4} onPress={() => void (async () => {
          const results = await action.send<string[]>('addressSearch', { query: address.trim() }, '');
          if (results) setSuggestions([...new Set(results)]);
        })()} />
        {suggestions.map(suggestion => <Button key={suggestion} label={suggestion} secondary onPress={() => { setAddress(suggestion); setSuggestions([]); }} />)}
      </>}
    </>}
    {requested && connection !== 'offline' && <Copy>{availability.isFetching ? 'Checking availability…'
      : availability.data?.available ? 'Time is available' : availability.data ? 'Time is already reserved' : 'Availability could not be checked'}</Copy>}
    {action.feedback}
    <Button label={service ? 'Request booking' : 'Place order'} disabled={action.busy || connection === 'offline' || availability.data?.available === false} onPress={() => void submit()} />
    <Button label="Back to business" secondary disabled={action.busy} onPress={close} />
  </Card>;
}

export function BusinessDetail({ business, back, openRecord }: {
  business: Business; back: () => void; openRecord: (row: MarketRecord, kind: 'bookings' | 'orders') => void;
}) {
  const idFilter = Query.equal('businessId', business.$id);
  const filters = [idFilter, Query.equal('active', true)];
  const services = useRows<Offering>('services', filters, true, idFilter);
  const products = useRows<Offering>('products', filters, true, idFilter);
  const reviews = useRows<Review>('reviews', [idFilter], true, idFilter);
  const [selection, setSelection] = useState<{ offering: Offering; kind: 'services' | 'products' }>();
  if (selection) return <Checkout {...selection} close={() => setSelection(undefined)}
    completed={row => openRecord(row, selection.kind === 'services' ? 'bookings' : 'orders')} />;
  return <>
    <Button label="Back to discovery" secondary onPress={back} />
    <Card><Title>{business.name}</Title><Copy>{business.description}</Copy></Card>
    <Subtitle>Services</Subtitle>
    <Rows query={services} empty="No bookable services." render={offering => <Card>
      <Subtitle>{offering.name}</Subtitle><Copy>{price(offering.priceMinor)} · {offering.durationMinutes} min</Copy>
      <Button label="Book service" onPress={() => setSelection({ offering, kind: 'services' })} />
    </Card>} />
    <Subtitle>Products</Subtitle>
    <Rows query={products} empty="No products listed." render={offering => <Card>
      <Subtitle>{offering.name}</Subtitle><Copy>{price(offering.priceMinor)} · {offering.stock} in stock</Copy>
      <Button label="Buy product" disabled={!offering.stock} onPress={() => setSelection({ offering, kind: 'products' })} />
    </Card>} />
    <Subtitle>Verified purchase reviews</Subtitle>
    <Rows query={reviews} empty="No reviews yet." render={review => <Card><Subtitle>{review.rating} / 5</Subtitle><Copy>{review.body}</Copy></Card>} />
  </>;
}
