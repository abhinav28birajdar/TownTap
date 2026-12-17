import { usePreferences } from './preferences';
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
import { Button, Card, colors, Copy, DisplaySettings, Field, price, Rows, styles, Subtitle, Title, useAction } from './ui';

type User = Models.User<Models.Preferences>;
type OpenRecord = (row: MarketRecord, kind: RecordKind, businessMode?: boolean) => void;

type Draft = Row & { name?: string; description?: string; categoryId?: string; hours?: string };
const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function ApplicationForm({ initial }: { initial?: Draft }) {
  const categories = useRows<Category>('categories');
  const [name, setName] = useState(initial?.name ?? '');
  const [hours, setHours] = useState<(number[] | null)[]>(() => initial?.hours ? JSON.parse(initial.hours) : days.map(() => null));
  const [opens, setOpens] = useState('');
  const [closes, setCloses] = useState('');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [categoryId, setCategory] = useState(initial?.categoryId ?? '');
  const range = [opens, closes].map(value => /^([01]?[0-9]|2[0-3]):(00|15|30|45)$/.test(value)
    ? Number(value.split(':')[0]) * 60 + Number(value.split(':')[1]) : -1);
  const valid = range.every(v => v >= 0) && range[0] !== range[1];
  const details = { name, description, categoryId, hours: hours.some(Boolean) ? JSON.stringify(hours) : '' };
  const action = useAction();
  return <Card>
    <Subtitle>Apply to list a business</Subtitle>
    <Field label="Business name" value={name} onChangeText={setName} maxLength={120} />
    <Field label="Business description" value={description} onChangeText={setDescription} maxLength={1200} multiline />
    <Copy>Category</Copy>
    <Rows query={categories} empty="Categories are unavailable." render={item =>
      <Button label={item.name} secondary={categoryId !== item.$id} onPress={() => setCategory(item.$id)} />} />
    <Subtitle>Hours · Asia/Kolkata</Subtitle>
    <Copy>Set a time range and tap each working day. Tap an open day to close it. Earlier closing times mean overnight.</Copy>
    <Field label="Open from (HH:MM)" value={opens} onChangeText={setOpens} placeholder="09:00" />
    <Field label="Close at (HH:MM)" value={closes} onChangeText={setCloses} placeholder="18:00" />
    <View style={styles.row}>{days.map((day, i) => <Button key={day} secondary={!hours[i]}
      label={day + ' · ' + (hours[i]?.map(m => Math.floor(m / 60) + ':' + String(m % 60).padStart(2,'0')).join('–') ?? 'Closed')}
      disabled={!valid && !hours[i]} onPress={() => setHours(hours.map((h, j) => j !== i ? h : h ? null : range))} />)}</View>
    {(!valid && (opens || closes)) ? <Copy>Use two different times in 15-minute steps.</Copy> : null}
    <Button secondary label="Save private draft" disabled={action.busy} onPress={() => void action.send('saveBusinessDraft', details, 'Draft saved.')} />
    <Button label="Submit application" disabled={action.busy || !categoryId || !details.hours || !name.trim() || !description.trim()}
      onPress={() => void action.send('submitBusiness', details, 'Application submitted.')} />
    {action.feedback}
  </Card>;
}

function OfferingManager({ businessId }: { businessId: string }) {
  const [kind, setKind] = useState<'services' | 'products'>('services');
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [capacity, setCapacity] = useState('');
  const [before, setBefore] = useState('0');
  const [after, setAfter] = useState('0');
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
      {kind === 'services' && <>
        <Field label="Preparation minutes" value={before} onChangeText={setBefore} keyboardType="number-pad" />
        <Field label="Cleanup minutes" value={after} onChangeText={setAfter} keyboardType="number-pad" />
      </>}
      <Button label="Create listing" disabled={action.busy || !name.trim() || !/^\d+$/.test(amount) || !/^\d+$/.test(capacity)} onPress={() => void (async () => {
        const field = kind === 'services' ? 'durationMinutes' : 'stock';
        if (await action.send('createOffering', { kind, businessId, name, priceMinor: Number(amount), [field]: Number(capacity), ...(kind === 'services' ? { beforeMinutes: Number(before), afterMinutes: Number(after) } : {}) })) {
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
  const [reason, setReason] = useState('');
  const [history, setHistory] = useState(false);
  const filter = Query.equal('productId', offering.$id);
  const ledger = useRows<Row & { reason: string; delta: number }>('inventory_movements', [filter], history, filter);
  const action = useAction();
  return <Card>
    <Subtitle>{offering.name}</Subtitle>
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
      {history && <Rows query={ledger} empty="No movements visible to this account." render={m =>
        <Copy>{new Date(m.$createdAt).toLocaleString()} · {m.delta > 0 ? '+' : ''}{m.delta} · {m.reason}</Copy>} />}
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
  const drafts = useRows<Draft>('business_drafts', [ownerFilter], true, ownerFilter);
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
      {entry.decisionReason && <Copy>{entry.decisionReason}</Copy>}
      {entry.status === 'rejected' && drafts.isSuccess && <ApplicationForm initial={drafts.data.pages[0].rows[0] ?? entry} />}
      {entry.status === 'approved' && <Button label="Manage business" onPress={() => setSelected({ businessId: entry.$id, role: 'owner' })} />}
    </Card>} />
    {applications.data?.pages.every(page => !page.rows.length) && drafts.isSuccess && <ApplicationForm initial={drafts.data.pages[0].rows[0]} />}
    {drafts.isError && <Button label="Retry loading drafts" onPress={() => void drafts.refetch()} />}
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
  const [reason, setReason] = useState('');
  const [decision, setDecision] = useState('');
  const action = useAction();
  return <Card>
    <Subtitle>{item.name}</Subtitle><Copy>{item.description}</Copy>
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
  const [editing, setEditing] = useState(false);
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
    {!editing ? <Button label="Change password" secondary onPress={() => setEditing(true)} /> : <>
      <Field label="Current password" value={oldPassword} onChangeText={setOld} secureTextEntry autoComplete="current-password" />
      <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <Field label="Confirm password" value={repeat} onChangeText={setRepeat} secureTextEntry autoComplete="new-password" />
      <Copy>Use at least eight characters. Review other sessions after changing your password.</Copy>
      <Button label="Update password" disabled={action.busy || !oldPassword || password.length < 8 || password !== repeat}
        onPress={() => void action.run(async () => {
          await account.updatePassword({ password, oldPassword });
          reset();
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

const sections = ['Discover', 'Saved', 'Bookings & orders', 'Business', 'Deliveries', 'Notifications', 'Support', 'Account'] as const;
type Section = typeof sections[number] | 'Approvals';
const sectionIcons = { Discover: 'compass-outline', Saved: 'bookmark-outline', 'Bookings & orders': 'receipt-outline', Business: 'storefront-outline',
  Deliveries: 'bicycle-outline', Notifications: 'notifications-outline', Support: 'help-circle-outline', Account: 'person-circle-outline', Approvals: 'shield-checkmark-outline' } as const;
const labels = { connecting: 'Connecting live updates', live: 'Live updates connected', offline: 'Offline · showing previously loaded records', reconnecting: 'Reconnecting live updates' };

export function Marketplace({ user, logout }: { user: User; logout: (all?: boolean) => Promise<void> }) {
  const { t, dark } = usePreferences();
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
  const tabs: Section[] = [...sections, ...(user.labels.includes('towntapadmin') && user.mfa ? ['Approvals' as const] : [])];
  const open: OpenRecord = (row, kind, businessMode = false) => setRecord({ row, kind, businessMode });
  return <>
    <View style={styles.row} accessibilityLiveRegion="polite">
      <View style={{ height: 9, width: 9, borderRadius: 5, backgroundColor: connection === 'live' ? '#098660' : '#B7620C' }} />
      <Text style={[styles.muted, dark && { color: colors.white }]}>{labels[connection]}</Text>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator contentContainerStyle={styles.navRail}>{tabs.map(item =>
      <Pressable key={item} accessibilityRole="tab" accessibilityState={{ selected: section === item }}
        style={[styles.navItem, section === item && styles.navSelected]} onPress={() => {
      setSection(item); setRecord(undefined); setBusiness(undefined);
    }}><Ionicons name={sectionIcons[item]} size={22} color={section === item ? colors.white : colors.navy} />
      <Text style={[styles.label, section === item && styles.navText]}>{t(item)}{item === 'Notifications' && unread.data ? ' (' + unread.data + ')' : ''}</Text></Pressable>)}</ScrollView>
    {record ? <RecordDetail initial={record.row} kind={record.kind} businessMode={record.businessMode} uid={user.$id} back={() => setRecord(undefined)} />
      : business ? <BusinessDetail key={business.$id} business={business} userId={user.$id} back={() => setBusiness(undefined)} openRecord={open} />
        : section === 'Discover' ? <Discover open={setBusiness} listBusiness={() => setSection('Business')} />
        : section === 'Saved' ? <Saved uid={user.$id} open={setBusiness} />
        : section === 'Bookings & orders' ? <MyRecords uid={user.$id} open={open} />
          : section === 'Deliveries' ? <MyRecords key="deliveries" uid={user.$id} delivery open={open} />
            : section === 'Business' ? <BusinessWorkspace uid={user.$id} open={open} />
              : section === 'Notifications' ? <Notifications uid={user.$id} />
                : section === 'Support' ? <Support uid={user.$id} admin={user.labels.includes('towntapadmin') && user.mfa} />
                : section === 'Approvals' ? <Approvals /> : <><DisplaySettings /><AccountDetails user={user} logout={logout} /></>}
  </>;
}
