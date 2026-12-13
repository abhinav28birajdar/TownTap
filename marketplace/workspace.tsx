import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { account, databaseId, execute, tables, type Row, type Application, type Business, type Category, type Invitation,
  type MarketRecord, type Membership, type Notice, type Offering, type RecordKind } from './backend';
import { disablePush, enablePush, observePush, supportsPush } from './push';
import { exportAccountData } from './account-export';
import type { Models } from 'react-native-appwrite';
import { BusinessDetail, Discover } from './discovery';
import { useConnection, useInvalidation, useManagedRecords, useRows, useRow } from './realtime';
import { Support } from './support';
import { MyRecords, RecordCard, RecordDetail } from './records';
import { Query } from './sdk';
import { Button, Card, colors, Copy, Field, price, Rows, styles, Subtitle, Title, useAction } from './ui';

type User = Models.User<Models.Preferences>;
type OpenRecord = (row: MarketRecord, kind: RecordKind, businessMode?: boolean) => void;

function ApplicationForm() {
  const categories = useRows<Category>('categories');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategory] = useState('');
  const action = useAction();
  return <Card>
    <Subtitle>Apply to list a business</Subtitle>
    <Field label="Business name" value={name} onChangeText={setName} maxLength={120} />
    <Field label="Business description" value={description} onChangeText={setDescription} maxLength={1200} multiline />
    <Copy>Category</Copy>
    <Rows query={categories} empty="Categories are unavailable." render={item =>
      <Button label={item.name} secondary={categoryId !== item.$id} onPress={() => setCategory(item.$id)} />} />
    <Button label="Submit application" disabled={action.busy || !categoryId || !name.trim() || !description.trim()}
      onPress={() => void action.send('submitBusiness', { name, description, categoryId }, 'Application submitted.')} />
    {action.feedback}
  </Card>;
}

function OfferingManager({ businessId }: { businessId: string }) {
  const [kind, setKind] = useState<'services' | 'products'>('services');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [capacity, setCapacity] = useState('');
  const action = useAction();
  const filter = Query.equal('businessId', businessId);
  const rows = useRows<Offering>(kind, [filter], true, filter);
  return <>
    <Card>
      <Subtitle>Listings</Subtitle>
      <View style={styles.row}>
        <Button secondary={kind !== 'services'} label="Services" onPress={() => { setKind('services'); setCapacity(''); }} />
        <Button secondary={kind !== 'products'} label="Products" onPress={() => { setKind('products'); setCapacity(''); }} />
      </View>
      <Field label="Listing name" value={name} onChangeText={setName} maxLength={120} />
      <Field label="Price in paise" value={amount} onChangeText={setAmount} keyboardType="number-pad" />
      <Field label={kind === 'services' ? 'Duration in minutes' : 'Starting stock'} value={capacity} onChangeText={setCapacity} keyboardType="number-pad" />
      <Button label="Create listing" disabled={action.busy || !name.trim() || !/^\d+$/.test(amount) || !/^\d+$/.test(capacity)} onPress={() => void (async () => {
        const field = kind === 'services' ? 'durationMinutes' : 'stock';
        if (await action.send('createOffering', { kind, businessId, name, priceMinor: Number(amount), [field]: Number(capacity) })) {
          setName(''); setAmount(''); setCapacity('');
        }
      })()} />
      {action.feedback}
    </Card>
    <Rows query={rows} empty="No listings of this type." render={offering => <Listing key={offering.$id} kind={kind} offering={offering} />} />
  </>;
}

function Listing({ kind, offering }: { kind: 'services' | 'products'; offering: Offering }) {
  const [quantity, setQuantity] = useState('');
  const action = useAction();
  return <Card>
    <Subtitle>{offering.name}</Subtitle>
    <Copy>{price(offering.priceMinor)} · {offering.active ? 'Listed' : 'Paused'}{kind === 'products' ? ` · ${offering.stock} in stock` : ''}</Copy>
    <Button secondary label={offering.active ? 'Pause listing' : 'Publish listing'} disabled={action.busy}
      onPress={() => void action.send('setOfferingActive', { kind, offeringId: offering.$id, active: !offering.active })} />
    {kind === 'products' && <>
      <Field label="Quantity to add" value={quantity} onChangeText={setQuantity} keyboardType="number-pad" />
      <Button label="Add stock" disabled={action.busy || !/^\d+$/.test(quantity)} onPress={() => void (async () => {
        if (await action.send('restock', { offeringId: offering.$id, quantity: Number(quantity) })) setQuantity('');
      })()} />
    </>}
    {action.feedback}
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
    <Subtitle>Business team</Subtitle>
    <Field label="Verified TownTap account ID" value={userId} onChangeText={setUserId} autoCapitalize="none" />
    <View style={styles.row}>{(['manager', 'staff', 'delivery'] as const).map(option =>
      <Button key={option} label={option} secondary={role !== option} onPress={() => setRole(option)} />)}</View>
    <Button label="Send invitation" disabled={action.busy || !userId.trim()} onPress={() => void (async () => {
      if (await action.send('addMember', { businessId, userId: userId.trim(), role }, 'Invitation sent.')) setUserId('');
    })()} />
    {action.feedback}
    <Rows query={members} empty="No team members." render={member => <Copy>{member.role} · {member.userId}</Copy>} />
    <Rows query={invites} empty="No outstanding invitations." render={invite => <Copy>Invited {invite.role} · {invite.userId}</Copy>} />
  </Card>;
}

function BusinessQueue({ businessId, open }: { businessId: string; open: OpenRecord }) {
  const [kind, setKind] = useState<RecordKind>('bookings');
  const rows = useManagedRecords(businessId, kind);
  return <>
    <View style={styles.row}>
      <Button label="Bookings" secondary={kind !== 'bookings'} onPress={() => setKind('bookings')} />
      <Button label="Orders" secondary={kind !== 'orders'} onPress={() => setKind('orders')} />
    </View>
    <Rows query={rows} empty={`No ${kind}.`} render={row => <RecordCard row={row} open={() => open(row, kind, true)} />} />
  </>;
}

function Manage({ businessId, role, open }: { businessId: string; role: 'owner' | Membership['role']; open: OpenRecord }) {
  const [view, setView] = useState<'requests' | 'listings' | 'team' | 'profile' | 'activity'>('requests');
  const manager = role === 'owner' || role === 'manager';
  const profile = useRow<Business>('businesses', businessId, manager && view === 'profile');
  return <>
    <View style={styles.row}>
      <Button label="Requests" secondary={view !== 'requests'} onPress={() => setView('requests')} />
      {manager && <Button label="Listings" secondary={view !== 'listings'} onPress={() => setView('listings')} />}
      {manager && <Button label="Business profile" secondary={view !== 'profile'} onPress={() => setView('profile')} />}
      {manager && <Button label="Activity" secondary={view !== 'activity'} onPress={() => setView('activity')} />}
      {role === 'owner' && <Button label="Team" secondary={view !== 'team'} onPress={() => setView('team')} />}
    </View>
    {view === 'requests' ? <BusinessQueue businessId={businessId} open={open} />
      : view === 'activity' ? <BusinessActivity businessId={businessId} owner={role === 'owner'} />
      : view === 'profile' ? profile.data ? <BusinessProfile key={profile.data.$id} business={profile.data} />
        : profile.isError ? <Button secondary label="Retry loading business" onPress={() => void profile.refetch()} /> : <Copy>Loading profile…</Copy>
      : view === 'listings' ? <OfferingManager businessId={businessId} /> : <Team businessId={businessId} />}
  </>;
}

function BusinessActivity({ businessId, owner }: { businessId: string; owner: boolean }) {
  const filter = Query.equal('businessId', businessId);
  useInvalidation('bookings', undefined, owner, filter);
  useInvalidation('orders', undefined, owner, filter);
  useInvalidation('business_updates', undefined, !owner, filter);
  const summary = useQuery({ queryKey: ['managed', 'activity', businessId], queryFn: () =>
    execute<{ bookings: number; orders: number; completedBookings: number; completedOrders: number }>('businessSummary', { businessId }) });
  return <Card><Title>Business activity</Title><Copy>Requests received in the last 30 days</Copy>
    {summary.data && <><Subtitle>{summary.data.bookings} bookings</Subtitle><Copy>{summary.data.completedBookings} completed</Copy>
      <Subtitle>{summary.data.orders} orders</Subtitle><Copy>{summary.data.completedOrders} completed</Copy></>}
    {summary.isLoading && <Copy>Loading activity…</Copy>}
    {summary.isError && <Copy>Activity could not be loaded.</Copy>}
    <Button secondary label="Refresh activity" disabled={summary.isFetching} onPress={() => void summary.refetch()} /></Card>;
}

function BusinessProfile({ business }: { business: Business }) {
  const [name, setName] = useState(business.name);
  const [description, setDescription] = useState(business.description);
  const [latitude, setLatitude] = useState(business.latitude?.toString() || '');
  const [longitude, setLongitude] = useState(business.longitude?.toString() || '');
  const action = useAction();
  return <Card><Title>Business profile</Title>
    <Field label="Business name" value={name} maxLength={120} onChangeText={setName} />
    <Field label="About the business" value={description} maxLength={1200} multiline onChangeText={setDescription} />
    <Field label="Public storefront latitude" value={latitude} onChangeText={setLatitude} keyboardType="numbers-and-punctuation" />
    <Field label="Public storefront longitude" value={longitude} onChangeText={setLongitude} keyboardType="numbers-and-punctuation" />
    <Button label="Save profile" disabled={action.busy || !name.trim() || !description.trim() || Boolean(latitude.trim()) !== Boolean(longitude.trim())}
      onPress={() => void action.send('editBusiness', { businessId: business.$id, name, description,
        ...(latitude.trim() ? { latitude: Number(latitude), longitude: Number(longitude) } : { removeLocation: true }) }, 'Business profile updated.')} />
    {action.feedback}</Card>;
}

function BusinessWorkspace({ uid, open }: { uid: string; open: OpenRecord }) {
  const ownerFilter = Query.equal('ownerId', uid);
  const memberFilter = Query.equal('userId', uid);
  const applications = useRows<Application>('business_private', [ownerFilter], true, ownerFilter);
  const memberships = useRows<Membership>('business_members', [memberFilter], true, memberFilter);
  const invites = useRows<Invitation>('business_invites', [memberFilter], true, memberFilter);
  const [selected, setSelected] = useState<{ businessId: string; role: Membership['role'] | 'owner' }>();
  if (selected) return <>
    <Button label="Back to businesses" secondary onPress={() => setSelected(undefined)} />
    <Manage key={selected.businessId} {...selected} open={open} />
  </>;
  return <>
    <Title>Business workspace</Title>
    <Rows query={applications} empty="You have no business applications." render={entry => <Card>
      <Subtitle>{entry.name}</Subtitle><Copy>Application {entry.status}</Copy>
      {entry.status === 'approved' && <Button label="Manage business" onPress={() => setSelected({ businessId: entry.$id, role: 'owner' })} />}
    </Card>} />
    {applications.data?.pages.every(page => !page.rows.length) && <ApplicationForm />}
    <Subtitle>Team invitations</Subtitle>
    <Rows query={invites} empty="No pending invitations." render={invite => <Invite invite={invite} />} />
    <Subtitle>Business memberships</Subtitle>
    <Rows query={memberships} empty="You have no business memberships." render={item => <Card>
      <Copy>{item.role} · {item.businessId}</Copy>
      {item.role !== 'delivery' && <Button label="Open workspace" onPress={() => setSelected({ businessId: item.businessId, role: item.role })} />}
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
  const action = useAction();
  return <Card>
    <Subtitle>{item.name}</Subtitle><Copy>{item.description}</Copy>
    <View style={styles.row}>
      <Button label="Approve" disabled={action.busy} onPress={() => void action.send('decideBusiness', { businessId: item.$id, status: 'approved' })} />
      <Button label="Reject" secondary disabled={action.busy} onPress={() => void action.send('decideBusiness', { businessId: item.$id, status: 'rejected' })} />
    </View>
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

function Notification({ item }: { item: Notice }) {
  const action = useAction();
  return <Card>
    <Copy>{item.body}</Copy>
    {!item.read && <Button label="Mark as read" secondary disabled={action.busy} onPress={() => void action.send('readNotification', { recordId: item.$id })} />}
    {action.feedback}
  </Card>;
}

function Notifications({ uid }: { uid: string }) {
  const filter = Query.equal('userId', uid);
  const notices = useRows<Notice>('notifications', [filter], true, filter);
  const action = useAction();
  return <><Title>Notifications</Title>
    {supportsPush && <Card><Subtitle>Android notifications</Subtitle><View style={styles.row}>
      <Button label="Enable on this device" disabled={action.busy} onPress={() => void action.run(enablePush, 'Device registered.')} />
      <Button secondary label="Disable on this device" disabled={action.busy} onPress={() => void action.run(disablePush, 'Device unregistered.')} />
    </View>{action.feedback}</Card>}
    <Rows query={notices} empty="No notifications." render={item => <Notification item={item} />} /></>;
}

function AccountDetails({ user, logout }: { user: User; logout: (all?: boolean) => Promise<void> }) {
  const action = useAction();
  const [confirm, setConfirm] = useState(false);
  const [name, setName] = useState(user.name);
  const profile = useQuery({ queryKey: ['profile', user.$id], queryFn: () => account.get(), initialData: user });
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
    <Button label="Sign out" disabled={action.busy} onPress={() => void action.run(() => logout())} />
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

const sections = ['Discover', 'Saved', 'Bookings & orders', 'Business', 'Deliveries', 'Notifications', 'Support', 'Account'] as const;
type Section = typeof sections[number] | 'Approvals';
const sectionIcons = { Discover: 'compass-outline', Saved: 'bookmark-outline', 'Bookings & orders': 'receipt-outline', Business: 'storefront-outline',
  Deliveries: 'bicycle-outline', Notifications: 'notifications-outline', Support: 'help-circle-outline', Account: 'person-circle-outline', Approvals: 'shield-checkmark-outline' } as const;
const labels = { connecting: 'Connecting live updates', live: 'Live updates connected', offline: 'Offline · showing previously loaded records', reconnecting: 'Reconnecting live updates' };

export function Marketplace({ user, logout }: { user: User; logout: (all?: boolean) => Promise<void> }) {
  const [section, setSection] = useState<Section>('Discover');
  const [business, setBusiness] = useState<Business>();
  const [record, setRecord] = useState<{ row: MarketRecord; kind: RecordKind; businessMode: boolean }>();
  const connection = useConnection() ?? 'connecting';
  useEffect(() => {
    if (!supportsPush) return;
    let active = true;
    let remove: (() => void) | undefined;
    void observePush(() => { setRecord(undefined); setBusiness(undefined); setSection('Notifications'); },
      () => active).then(cleanup => { if (active) remove = cleanup; else cleanup?.(); }).catch(() => {});
    return () => { active = false; remove?.(); };
  }, []);
  const recipient = Query.equal('userId', user.$id);
  useInvalidation('notifications', undefined, section !== 'Notifications' || Boolean(record || business), recipient);
  const unread = useQuery({
    queryKey: ['rows', 'notifications', 'unread', user.$id],
    queryFn: async () => (await tables.listRows({ databaseId, tableId: 'notifications', total: true,
      queries: [recipient, Query.equal('read', false), Query.select(['$id']), Query.limit(1)] })).total,
  });
  const tabs: Section[] = [...sections, ...(user.labels.includes('towntapadmin') ? ['Approvals' as const] : [])];
  const open: OpenRecord = (row, kind, businessMode = false) => setRecord({ row, kind, businessMode });
  return <>
    <View style={styles.row} accessibilityLiveRegion="polite">
      <View style={{ height: 9, width: 9, borderRadius: 5, backgroundColor: connection === 'live' ? '#098660' : '#B7620C' }} />
      <Text style={styles.muted}>{labels[connection]}</Text>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.navRail}>{tabs.map(item =>
      <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: section === item }}
        style={[styles.navItem, section === item && styles.navSelected]} onPress={() => {
      setSection(item); setRecord(undefined); setBusiness(undefined);
    }}><Ionicons name={sectionIcons[item]} size={22} color={section === item ? colors.white : colors.navy} />
      <Text style={[styles.label, section === item && styles.navText]}>{item}{item === 'Notifications' && unread.data ? ' (' + unread.data + ')' : ''}</Text></Pressable>)}</ScrollView>
    {record ? <RecordDetail initial={record.row} kind={record.kind} businessMode={record.businessMode} uid={user.$id} back={() => setRecord(undefined)} />
      : business ? <BusinessDetail business={business} back={() => setBusiness(undefined)} openRecord={open} />
        : section === 'Discover' ? <Discover open={setBusiness} listBusiness={() => setSection('Business')} />
        : section === 'Saved' ? <Saved uid={user.$id} open={setBusiness} />
        : section === 'Bookings & orders' ? <MyRecords uid={user.$id} open={open} />
          : section === 'Deliveries' ? <MyRecords key="deliveries" uid={user.$id} delivery open={open} />
            : section === 'Business' ? <BusinessWorkspace uid={user.$id} open={open} />
              : section === 'Notifications' ? <Notifications uid={user.$id} />
                : section === 'Support' ? <Support uid={user.$id} admin={user.labels.includes('towntapadmin')} />
                : section === 'Approvals' ? <Approvals /> : <AccountDetails user={user} logout={logout} />}
  </>;
}
