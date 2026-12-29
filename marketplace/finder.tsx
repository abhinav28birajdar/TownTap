import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { Linking, Platform, Pressable, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  catalogKey,
  databaseId,
  tables,
  type Business,
  type Category,
  type Offering,
  type Review,
  type Row,
} from './backend';
import { useInvalidation, useRows } from './realtime';
import { Query } from './sdk';
import { usePreferences } from './preferences';
import { collectPages, distanceKm, matchesSearch, openStatus, pageSize, summarize } from './catalog';
import { categoryIcon, CategoryTile, StoreCard, useMinute } from './storefront';
import { HighStreet } from './town-header';
import ExploreMap from './explore-map';
import { Strip, Choice, Round, usePalette, type SymbolName } from './elements';
import { Button, Card, Copy, Field, price, Rows, styles, Subtitle } from './ui';
import { Coupons } from './commerce';

export function useSavedList(name: string, uid: string, limit = 15) {
  const key = [catalogKey(), uid, name].join('|');
  const client = useQueryClient();
  const queryKey = ['local', key];
  const state = useQuery({
    queryKey,
    staleTime: Infinity,
    queryFn: async () => {
      const raw = await AsyncStorage.getItem(key);
      const values: unknown = raw ? JSON.parse(raw) : [];
      return Array.isArray(values) ? values.filter((s): s is string => typeof s === 'string').slice(0, limit) : [];
    },
  });
  const save = (values: string[]) => {
    const list = [...new Set(values.filter(Boolean))].slice(0, limit);
    client.setQueryData(queryKey, list);
    void AsyncStorage.setItem(key, JSON.stringify(list)).catch(() => void state.refetch());
  };
  const list = state.data ?? [];
  return {
    list,
    save,
    remember: (value: string) => save([value, ...list]),
    toggle: (value: string) => save(list.includes(value) ? list.filter((s) => s !== value) : [value, ...list]),
  };
}
export function Interests({ uid }: { uid: string }) {
  const cats = useRows<Category>('categories');
  const prefs = useSavedList('interests', uid, 36);
  return (
    <>
      <Subtitle>My interests</Subtitle>
      <Copy>Choose categories to prioritize on this device.</Copy>
      <Rows
        query={cats}
        empty="No categories available."
        render={(c) => (
          <Choice
            label={c.name}
            icon={categoryIcon(c.name)}
            selected={prefs.list.includes(c.$id)}
            choose={() => prefs.toggle(c.$id)}
          />
        )}
      />
    </>
  );
}

type Props = {
  open: (b: Business,tab?:string) => void;
  explore?:boolean;
  listBusiness: () => void;
  guest?: boolean;
  uid?: string;
  initialArea?: string;
  name?: string;
  account: () => void;
  back?: () => void;
  notifications?: () => void;
  unread?: number;
  hidden?: boolean;
};

function useListingDetails(pages: { rows: Business[] }[]) {
  const batches = pages.map((page) => page.rows.map((b) => b.$id)).filter((ids) => ids.length);
  useInvalidation('services', undefined, !!batches.length);
  useInvalidation('products', undefined, !!batches.length);
  useInvalidation('reviews', undefined, !!batches.length);
  const results = useQueries({
    queries: batches.map((ids) => ({
      queryKey: ['listingDetails', ids],
      staleTime: 60000,
      retry: 1,
      queryFn: async ({ signal }: { signal: AbortSignal }) => {
        // Only read the public fields needed for filtering, prices and ratings.
        const read = <T extends Row>(tableId: string, fields: string[]) =>
          collectPages<T>(async (cursor) => {
            const page = await tables.listRows<T>({
              databaseId,
              tableId,
              total: false,
              queries: [
                Query.equal('businessId', ids),
                ...(tableId === 'reviews' ? [] : [Query.equal('active', true)]),
                Query.select(['$id', 'businessId', ...fields]),
                Query.orderAsc('$id'),
                Query.limit(pageSize),
                ...(cursor ? [Query.cursorAfter(cursor)] : []),
              ],
            });
            return page.rows;
          }, signal);
        const [services, products, reviews] = await Promise.all([
          read<Offering>('services', ['name', 'priceMinor']),
          read<Offering>('products', ['name', 'priceMinor', 'stock']),
          read<Review>('reviews', ['rating']),
        ]);
        return {summaries:summarize(ids, [...services, ...products], reviews),services,products};
      },
    })),
  });
  return {
    data: new Map(results.flatMap((result) => result.data?.summaries ?? [])),
    Services:results.flatMap(r=>r.data?.services??[]),Products:results.flatMap(r=>r.data?.products??[]),
    pending: results.some((result) => result.isPending),
    errors: results.filter((result) => result.isError),
  };
}

const views: [string, SymbolName][] = [
  ['List', 'list'],
  ['Map', 'map-outline'],
  ['History', 'time-outline'],
  ['Compare', 'git-compare-outline'],
  ['Offers', 'pricetag-outline'],
];

export function Discover({
  open,
  listBusiness,
  explore=false,
  guest = false,
  uid = 'guest',
  initialArea = '',
  name,
  account,
  back,
  notifications,
  unread,
  hidden,
}: Props) {
  const p = usePalette();
  const { dark, t, language } = usePreferences();
  const { width, fontScale } = useWindowDimensions();
  const now = useMinute();
  const searches = useSavedList('search', uid, 8);
  const recent = useSavedList('history', uid);
  const interests = useSavedList('interests', uid, 36);
  const [query, setQuery] = useState('');
  const [search, submit] = useState('');
  const [area, setArea] = useState(initialArea);
  const [category, pick] = useState('');
  const [full, expand] = useState(false);
  const [details, show] = useState(false);
  const [view, select] = useState(explore?'Map':'List');
  const [kind, browse] = useState<'Shops'|'Products'|'Services'>('Shops');
  const defaultSort = guest ? 'Newest' : 'Recommended';
  const [sort, order] = useState(defaultSort);
  const [max, setMax] = useState('');
  const [active, setActive] = useState(false);
  const [openNow, setOpenNow] = useState(false);
  const [rated, setRated] = useState(false);
  const [compare, setCompare] = useState<string[]>([]);
  const [point, center] = useState<Location.LocationObjectCoords>();
  const [radius, setRadius] = useState(10);
  const [locating, setLocating] = useState(false);
  const [locationIssue, setLocationIssue] = useState('');
  const cats = useRows<Category>('categories');
  const items = cats.data?.pages.flatMap((page) => page.rows) ?? [];
  const { hasNextPage, isFetching, isError, fetchNextPage } = cats;
  useEffect(() => {
    if (hasNextPage && !isFetching && !isError) void fetchNextPage();
  }, [hasNextPage, isFetching, isError, fetchNextPage]);
  const categories = new Map(items.map((item) => [item.$id, item]));
  const parent = categories.get(category)?.parentId || category;
  const children = items.filter((i) => i.parentId === parent && Boolean(parent));
  const choices = items.filter((c) => !c.parentId);
  useEffect(() => {
    const task = setTimeout(() => submit(query.trim().toLowerCase()), 200);
    return () => clearTimeout(task);
  }, [query]);
  const ids = category ? [category, ...(category === parent ? children.map((c) => c.$id) : [])] : [];
  const filters = ids.length ? [Query.equal('categoryId', ids)] : [];
  if (point)
    filters.push(
      Query.between(
        'latitude',
        Math.max(-90, point.latitude - radius / 110),
        Math.min(90, point.latitude + radius / 110),
      ),
    );
  const providers = useRows<Business>('businesses', filters);
  const all = providers.data?.pages.flatMap((page) => page.rows) ?? [];
  const info = useListingDetails(providers.data?.pages ?? []);
  const detailsOf = (b: Business) => info.data.get(b.$id);
  const distance = (b: Business) => distanceKm(b, point);
  const matched = all.filter(
    (b) =>
      (!search ||
        matchesSearch(search, [
          b.name,
          b.area,
          b.description,
          categories.get(b.categoryId)?.name,
          ...(detailsOf(b)?.names ?? []),
        ])) &&
      (!area.trim() || matchesSearch(area, [b.area || b.description])) &&
      (!active || b.accepting !== false) &&
      (!max || (detailsOf(b)?.low ?? Infinity) <= Number(max) * 100) &&
      (!openNow || (b.accepting !== false && openStatus(b, now) === 'Open now')) &&
      (!rated || (detailsOf(b)?.rating ?? 0) >= 4) &&
      (!point || distance(b) <= radius) &&
      (view !== 'History' || recent.list.includes(b.$id)) &&
      (view !== 'Compare' || compare.includes(b.$id)),
  );
  matched.sort((a, b) =>
    view === 'History'
      ? recent.list.indexOf(a.$id) - recent.list.indexOf(b.$id)
      : sort === 'Price'
        ? (detailsOf(a)?.low ?? Infinity) - (detailsOf(b)?.low ?? Infinity)
        : sort === 'Rating'
          ? (detailsOf(b)?.rating ?? 0) - (detailsOf(a)?.rating ?? 0)
          : sort === 'Distance'
            ? distance(a) - distance(b)
            : sort === 'Popular' ? (b.completedCount??0)-(a.completedCount??0)||(detailsOf(b)?.count??0)-(detailsOf(a)?.count??0)
              : sort === 'Recommended'
              ? Number(interests.list.includes(b.categoryId)) - Number(interests.list.includes(a.categoryId)) ||
                (detailsOf(b)?.count ?? 0) - (detailsOf(a)?.count ?? 0)
              : 0,
  );
  const data = providers.data && { ...providers.data, pages: [{ ...providers.data.pages[0], rows: matched }] };
  const visible = new Map(matched.map(shop=>[shop.$id,shop]));
  const nearby=kind==='Shops'?[]:info[kind].filter(item=>visible.has(item.businessId)&&(!search||matchesSearch(search,[item.name,visible.get(item.businessId)?.name]))&&(!max||item.priceMinor<=Number(max)*100));
  if(sort==='Price')nearby.sort((a,b)=>a.priceMinor-b.priceMinor);
  else {
    const index=new Map(matched.map((b,i)=>[b.$id,i]));
    nearby.sort((a,b)=>index.get(a.businessId)!-index.get(b.businessId)!);
  }
  const go = (b: Business,tab?:string) => {
    recent.remember(b.$id);
    searches.remember(query.trim());
    open(b,tab);
  };
  const selectCategory = (id: string) => {
    pick(id);
    expand(false);
    setQuery('');
    submit('');
    if (view === 'Offers') select('List');
  };
  const suggestions = !search
    ? []
    : [
        ...new Set([
          ...items.map((c) => c.name),
          ...all.map((b) => b.name),
          ...all.flatMap((b) => detailsOf(b)?.names ?? []),
        ]),
      ]
        .filter((s) => matchesSearch(search, [s]) && s.toLowerCase() !== search)
        .slice(0, 5);
  const reset = () => {
    setArea('');
    setMax('');
    center(undefined);
    setActive(false);
    setOpenNow(false);
    setRated(false);
    order(defaultSort);
    selectCategory('');
    select('List');
    setRadius(10);
    browse('Shops');
  };
  const filtered = !!(
    category ||
    area.trim() ||
    point ||
    max ||
    active ||
    rated ||
    openNow ||
    query.trim() ||
    sort !== defaultSort
  );
  const first = name?.trim().split(/\s+/)[0];
  const rose = dark ? '#293966' : '#EBEEFF';
  const red = p.accent;
  if (hidden) return null;
  return (
    <>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          backgroundColor: p.paper,
          borderColor: p.line,
          borderWidth: 1,
          padding: 5,
          gap: 4,
          borderRadius: 34,
        }}
      >
        {back && <Round label="Back" icon="arrow-back" onPress={back} />}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: details }}
          onPress={() => show(!details)}
          style={{ flex: 1, minHeight: 46, flexDirection: 'row', gap: 10, alignItems: 'center' }}
        >
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 24,
              backgroundColor: rose,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Ionicons name="location-outline" color={red} size={22} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: p.note, fontSize: 12 }}>{t(point ? 'Current location' : 'Search area')}</Text>
            <Text numberOfLines={1} style={{ color: p.ink, fontSize: 15, fontWeight: '600' }}>
              {point ? radius + ' km' : area.trim() || t('All areas')} ⌄
            </Text>
          </View>
        </Pressable>
        {notifications && (
          <View>
            <Round
              label={t('Notifications') + ' ' + (unread ?? 0)}
              icon="notifications-outline"
              onPress={notifications}
            />
            {!!unread && (
              <View
                pointerEvents="none"
                style={{
                  position: 'absolute',
                  top: 3,
                  right: 2,
                  borderRadius: 10,
                  backgroundColor: '#B32D44',
                  paddingHorizontal: 5,
                }}
              >
                <Text style={{ color: 'white', fontSize: 11, fontWeight: '700' }}>
                  {unread > 99 ? '99+' : unread}
                </Text>
              </View>
            )}
          </View>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(guest ? 'Sign in' : 'Profile')}
          onPress={account}
          style={{
            width: 46,
            height: 46,
            borderRadius: 23,
            justifyContent: 'center',
            alignItems: 'center',
            backgroundColor: '#2152B5',
          }}
        >
          {first ? (
            <Text style={{ fontSize: 19, fontWeight: '700', color: '#FFFFFF' }}>
              {Array.from(first)[0].toUpperCase()}
            </Text>
          ) : (
            <Ionicons name="person-outline" color="white" size={22} />
          )}
        </Pressable>
      </View>
      <LinearGradient colors={dark?['#212F68','#354CB2']:['#28377D','#475EDE']} start={{x:0,y:0}} end={{x:1,y:1}}
        style={{padding:18,gap:7,borderRadius:27,overflow:'hidden'}}>
        <View pointerEvents="none" style={{position:'absolute',width:'47%',right:0,top:-6}}>
          <HighStreet/>
        </View>
        <Text style={{color:'#D3E0FF',letterSpacing:1.15,fontWeight:'700',fontSize:11}}>
          {new Date(now).toLocaleDateString(language+'-IN',{month:'short',day:'numeric',weekday:'short'}).toUpperCase()}
        </Text>
        <Text accessibilityRole="header" style={{fontSize:26,fontWeight:'800',color:'white',letterSpacing:-.75,maxWidth:'51%'}}>
          {explore?t('Explore'):t('Hello!')}{'\n'}<Text style={{color:'#FFE198'}}>{explore?t('Nearby'):first||t('Neighbour')}</Text>
        </Text>
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: p.paper,
            alignItems: 'center',
            gap: 6,
            paddingLeft: 15,
            paddingRight: 5,
            borderRadius: 32,
            marginTop: 10,
          }}
        >
          <Ionicons name="search-outline" color={p.ink} size={21} />
          <TextInput
            accessibilityLabel={t('Search shops and services')}
            style={{ flex: 1, minWidth: 0, minHeight: 56, color: p.ink, fontSize: 15 }}
            placeholderTextColor={p.note}
            placeholder={t(width / fontScale < 355 ? 'Search nearby' : 'Search shops and services')}
            value={query}
            maxLength={100}
            onChangeText={(value) => {
              setQuery(value);
              if (view === 'Offers') select('List');
            }}
            returnKeyType="search"
            onSubmitEditing={() => {
              searches.remember(query.trim());
              show(false);
            }}
          />
          {!!query && <Round icon="close" label="Clear search" onPress={() => setQuery('')} />}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('Filters and sorting')}
            accessibilityState={{ expanded: details }}
            onPress={() => show(!details)}
            style={{
              height: 44,
              width: 44,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: filtered || details ? p.tint : p.canvas,
            }}
          >
            <Ionicons name="options-outline" color={filtered || details ? p.accent : p.ink} size={21} />
          </Pressable>
        </View>
      </LinearGradient>
      {search && suggestions.length > 0 ? (
        <Strip>
          {suggestions.map((s) => (
            <Choice
              key={s}
              label={s}
              selected={false}
              choose={() => {
                const cat = items.find((c) => c.name === s);
                if (cat) selectCategory(cat.$id);
                else setQuery(s);
                searches.remember(s);
              }}
            />
          ))}
        </Strip>
      ) : null}
      {details && (
        <Card>
          <Subtitle>Filter and sort</Subtitle>
          <Field
            label="City or service area"
            value={area}
            maxLength={90}
            onChangeText={(v) => {
              setArea(v);
              center(undefined);
              if (sort === 'Distance') order(defaultSort);
            }}
          />
          <Field
            label="Maximum starting price (₹)"
            keyboardType="number-pad"
            value={max}
            onChangeText={(s) => setMax(s.replace(/\D/g, ''))}
          />
          <Strip>
            {['Newest', 'Recommended', 'Popular', 'Price', 'Rating', ...(point ? ['Distance'] : [])].map((i) => (
              <Choice label={i} key={i} selected={sort === i} choose={() => order(i)} />
            ))}
          </Strip>
          <Choice label="Accepting new requests" selected={active} choose={() => setActive(!active)} />
          <Button
            label={locating ? 'Locating…' : point ? 'Show all areas' : 'Use my location'}
            disabled={locating}
            onPress={() => {
              if (point) {
                center(undefined);
                order(defaultSort);
                return;
              }
              setLocating(true);
              setLocationIssue('');
              void (async () => {
                if (!(await Location.hasServicesEnabledAsync()))
                  throw new Error('Location is off. Enable it or use a city instead.');
                if (!(await Location.requestForegroundPermissionsAsync()).granted)
                  throw new Error('Location permission denied. You can still search by city.');
                let timer: ReturnType<typeof setTimeout> | undefined;
                try {
                  const fix = await Promise.race([
                    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
                    new Promise<never>((_, reject) => {
                      timer = setTimeout(() => reject(new Error('Location unavailable. Retry outside or enter a city.')), 18000);
                    }),
                  ]);
                  if (!Number.isFinite(fix.coords.latitude) || !Number.isFinite(fix.coords.longitude))
                    throw new Error('Location unavailable. Retry or enter a city.');
                  center(fix.coords);
                } finally {
                  clearTimeout(timer);
                }
                setArea('');
                order('Distance');
              })().catch((error) => {
                const reason = error instanceof Error ? error.message : '';
                setLocationIssue(reason.startsWith('Location ') ? reason : 'Location unavailable. Retry outside or enter a city.');
              }).finally(() => setLocating(false));
            }}
          />
          {point && (
            <Strip>
              {[1, 2, 5, 10, 20].map((n) => (
                <Choice label={n + ' km'} key={n} selected={n === radius} choose={() => setRadius(n)} />
              ))}
            </Strip>
          )}
          {!!locationIssue && <Copy>{locationIssue}</Copy>}
          {Platform.OS !== 'web' && !!locationIssue && (
            <Button secondary label="Open settings" onPress={() => {
              const task=Platform.OS==='android'&&locationIssue.startsWith('Location is off')
                ? Linking.sendIntent('android.settings.LOCATION_SOURCE_SETTINGS') : Linking.openSettings();
              void task.catch(() => setLocationIssue('Open Settings and select TownTap.'));
            }} />
          )}
          {(searches.list.length > 0 || recent.list.length > 0) && (
            <>
              <Subtitle>Recent searches</Subtitle>
              <Strip>
                {searches.list.map((s) => (
                  <Choice key={s} label={s} selected={s === query} choose={() => setQuery(s)} />
                ))}
              </Strip>
              <Button
                label="Clear history"
                secondary
                onPress={() => {
                  searches.save([]);
                  recent.save([]);
                }}
              />
            </>
          )}
          <Button secondary label="Reset filters" onPress={reset} />
          <Button
            label="View results"
            onPress={() => {
              show(false);
              if (view === 'Offers') select('List');
            }}
          />
        </Card>
      )}

      <View style={[styles.row, { marginVertical: -6 }]}>
        <View style={{ flex: 1 }}>
          <Subtitle>Categories</Subtitle>
        </View>
        {items.length > 0 && (
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ expanded: full }}
            onPress={() => expand(!full)}
            style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}
          >
            <Text style={{ fontWeight: '600', color: p.accent }}>{t(full ? 'Collapse' : 'View all')}</Text>
          </Pressable>
        )}
      </View>
      {cats.isError && <Button label="Retry categories" secondary onPress={() => void cats.refetch()} />}
      {cats.isPending ? (
        <View style={styles.row}>
          {[0, 1, 2, 3].map((i) => (
            <View key={i} style={{ flex: 1, height: 74, borderRadius: 18, backgroundColor: p.line }} />
          ))}
        </View>
      ) : full ? (
        <View style={[styles.row, { alignItems: 'flex-start', justifyContent: 'space-evenly' }]}>
          <CategoryTile all name="All" selected={!category} onPress={() => selectCategory('')} />
          {items.map((c) => (
            <CategoryTile
              key={c.$id}
              name={c.name}
              selected={category === c.$id}
              onPress={() => selectCategory(c.$id)}
            />
          ))}
        </View>
      ) : (
        <Strip>
          <CategoryTile all name="All" selected={!category} onPress={() => selectCategory('')} />
          {choices.map((c) => (
            <CategoryTile
              key={c.$id}
              name={c.name}
              selected={parent === c.$id}
              onPress={() => selectCategory(c.$id)}
            />
          ))}
        </Strip>
      )}
      {children.length > 0 && (
        <Strip>
          {children.map((c) => (
            <Choice
              key={c.$id}
              label={c.name}
              selected={category === c.$id}
              choose={() => selectCategory(c.$id)}
            />
          ))}
        </Strip>
      )}
      {(guest||explore||details||view!=='List')&&<View
        accessibilityRole="tablist"
        style={{ flexDirection: 'row', borderBottomWidth: 1, borderColor: p.line }}
      >
        {views.map(([type, icon]) => {
          const selected = view === type;
          const color = selected ? p.accent : p.note;
          return (
            <Pressable
              key={type}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              accessibilityLabel={t(type)}
              onPress={() => {select(type);browse('Shops');}}
              style={{
                flex: 1,
                minHeight: 55,
                alignItems: 'center',
                gap: 4,
                paddingBottom: 8,
                borderBottomWidth: 2,
                borderColor: selected ? p.accent : 'transparent',
              }}
            >
              <Ionicons name={icon} color={color} size={20} />
              <Text style={{ color, fontSize: 12, textAlign: 'center', fontWeight: selected ? '700' : '500' }}>
                {t(type)}
                {type === 'Compare' && compare.length ? ' (' + compare.length + ')' : ''}
              </Text>
            </Pressable>
          );
        })}
      </View>}
      {view === 'Offers' ? (
        <Coupons />
      ) : (
        <>
          {view==='List'&&<View style={{flexDirection:'row',backgroundColor:p.paper,borderRadius:18,padding:4,gap:4}}>
            {(['Shops','Products','Services'] as const).map(value=><Pressable key={value} accessibilityRole="tab" accessibilityState={{selected:kind===value}} onPress={()=>browse(value)}
              style={{flex:1,paddingVertical:12,borderRadius:15,backgroundColor:kind===value?p.tint:p.paper,alignItems:'center'}}>
              <Text style={{fontWeight:'700',fontSize:14,color:kind===value?p.accent:p.note}}>{t(value)}</Text>
            </Pressable>)}
          </View>}
          <View style={styles.row}>
            <View style={{ flex: 1 }}>
              <Subtitle>
                {kind!=='Shops'?kind:view === 'History'
                  ? 'Recently viewed'
                  : view === 'Compare'
                    ? 'Compare businesses'
                    : point
                      ? 'Nearby businesses'
                      : filtered
                        ? 'Search results'
                        : 'Local businesses'}
              </Subtitle>
            </View>
            {filtered && (
              <Pressable
                accessibilityRole="button"
                onPress={reset}
                style={{ minHeight: 44, justifyContent: 'center' }}
              >
                <Text style={{ color: p.accent, fontWeight: '600' }}>{t('Reset filters')}</Text>
              </Pressable>
            )}
          </View>
          {(guest||explore||details)&&<Strip>
            <Choice label="Open now" icon="time-outline" selected={openNow} choose={() => setOpenNow(!openNow)} />
            <Choice label="4.0+" icon="star" selected={rated} choose={() => setRated(!rated)} />
            <Choice
              label="Top rated"
              icon="trending-up-outline"
              selected={sort === 'Rating'}
              choose={() => order(sort === 'Rating' ? defaultSort : 'Rating')}
            />
          </Strip>}
          {view === 'Map' && <ExploreMap rows={matched} open={go} />}
          {view === 'Compare' && (
            <Copy>Select up to three businesses in the list to compare their current listings.</Copy>
          )}
          {info.errors.length > 0 && (
            <Button
              secondary
              label="Retry prices and ratings"
              onPress={() => info.errors.forEach((q) => void q.refetch())}
            />
          )}
          {providers.hasNextPage && (
            <Copy>Filters and sorting apply to loaded shops. Load more to include the next page.</Copy>
          )}
          {kind!=='Shops' && view==='List'?<>
            {nearby.map(item=><Pressable key={item.$id} accessibilityRole="button" onPress={()=>go(visible.get(item.businessId)!,kind)}>
              <Card><View style={styles.row}>
                <Ionicons name={kind==='Products'?'bag-handle-outline':'calendar-outline'} color={p.accent} size={25}/>
                <View style={{flex:1,gap:4}}><Subtitle>{item.name}</Subtitle><Copy>{visible.get(item.businessId)?.name}</Copy></View>
                <Text style={{color:p.accent,fontWeight:'800'}}>{price(item.priceMinor)}</Text>
              </View>{item.stock!=null&&<Copy>{item.stock>0?item.stock+' in stock':'Out of stock'}</Copy>}</Card>
            </Pressable>)}
            {!nearby.length&&<Copy>{info.pending?'Loading listings…':'No matching listings on these pages.'}</Copy>}
            {providers.hasNextPage&&<Button secondary label="Load more" onPress={()=>void providers.fetchNextPage()}/>}
          </>:providers.isSuccess && !all.length && !filtered && view === 'List' ? (
            <LinearGradient
              colors={['#1D438B', '#3266BE']}
              style={{ paddingTop: 20, borderRadius: 24, overflow: 'hidden' }}
            >
              <View style={{ paddingHorizontal: 20, gap: 10 }}>
                <Text style={{ color: 'white', fontSize: 22, fontWeight: '700' }}>
                  {t('Be the first business here')}
                </Text>
                <Text style={{ color: 'white', fontSize: 15, lineHeight: 22 }}>
                  {t(
                    'There are no published listings yet. Add your shop or service to start taking orders and bookings after approval.',
                  )}
                </Text>
                <Button
                  label={guest ? 'Sign in to list a business' : 'List your business'}
                  secondary
                  onPress={listBusiness}
                />
              </View>
              <HighStreet />
            </LinearGradient>
          ) : (
            <Rows
              query={{ ...providers, data }}
              empty={
                info.pending
                  ? 'Checking prices and ratings…'
                  : info.errors.length
                    ? 'Some listings could not be checked.'
                    : view === 'History'
                      ? 'No recent businesses in these results.'
                      : view === 'Compare'
                        ? 'No selected shops match these filters.'
                        : 'No matching businesses. Try another category or change your filters.'
              }
              render={(b) => {
                const comparing = compare.includes(b.$id);
                return (
                  <StoreCard
                    shop={b}
                    category={categories.get(b.categoryId)?.name}
                    summary={detailsOf(b)}
                    now={now}
                    distance={point ? distance(b) : undefined}
                    onPress={() => go(b)}
                    comparing={comparing}
                    disabled={!comparing && compare.length >= 3}
                    toggle={() =>
                      setCompare((previous) =>
                        previous.includes(b.$id)
                          ? previous.filter((id) => id !== b.$id)
                          : [...previous, b.$id].slice(0, 3),
                      )
                    }
                  />
                );
              }}
            />
          )}
        </>
      )}
    </>
  );
}
