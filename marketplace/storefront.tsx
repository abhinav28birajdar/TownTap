import { Ionicons } from '@expo/vector-icons';
import { useEffect, useState } from 'react';
import { AppState, Pressable, StyleSheet, Text, View } from 'react-native';
import type { Business } from './backend';
import { clockTime, openStatus, parseHours, type Summary } from './catalog';
import { usePalette, type SymbolName } from './elements';
import { usePreferences } from './preferences';
import { price, styles } from './ui';

export function useMinute() {
  const [now, set] = useState(Date.now);
  useEffect(() => {
    const tick = () => set(Date.now());
    const timer = setInterval(tick, 30000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return now;
}

const icons: [RegExp, SymbolName, string, string][] = [
  [/beauty|hair|salon|tailor|barber/i, 'cut-outline', '#FFEBEF', '#AE3757'],
  [/electric/i, 'flash-outline', '#FFF2D6', '#9B5803'],
  [/plumb|water/i, 'water-outline', '#E1F5FF', '#0762A3'],
  [/vehicle|auto|mechanic/i, 'car-sport-outline', '#E6EAFE', '#3950A7'],
  [/mobile|computer|cctv/i, 'hardware-chip-outline', '#E6F4FA', '#13617D'],
  [/fitness|health|yoga/i, 'fitness-outline', '#FFE9E9', '#B72E47'],
  [/pet care/i, 'paw-outline', '#FFF1D5', '#885327'],
  [/tutor|education/i, 'school-outline', '#EDE7FF', '#7140BF'],
  [/clean|laundry|pest/i, 'sparkles-outline', '#DDF6F4', '#14736D'],
  [/bakery|food|tiffin|cater/i, 'restaurant-outline', '#FFEEDE', '#B84C12'],
  [/tea|milk/i, 'cafe-outline', '#FFE9D5', '#92491A'],
  [/carpenter|mason|repair|welder|renovation/i, 'construct-outline', '#E5EDFF', '#2955AF'],
  [/moving|delivery|transport/i, 'bicycle-outline', '#E2F4FF', '#135D96'],
  [/florist|garden|vegetable/i, 'leaf-outline', '#E2F5E7', '#186A48'],
  [/paint|photograph/i, 'color-palette-outline', '#F4E8FF', '#723B99'],
  [/grocery|shopkeeper/i, 'basket-outline', '#FFF0DD', '#A34716'],
];
export function categoryIcon(name: string): SymbolName {
  return icons.find(([pattern]) => pattern.test(name))?.[1] ?? 'storefront-outline';
}

export function CategoryTile({
  name,
  selected,
  onPress,
  all,
}: {
  name: string;
  selected: boolean;
  onPress: () => void;
  all?: boolean;
}) {
  const p = usePalette();
  const { t, dark } = usePreferences();
  const match = icons.find(([pattern]) => pattern.test(name));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => ({ alignItems: 'center', gap: 7, width: 82, opacity: pressed ? 0.65 : 1 })}
    >
      <View
        style={[
          s.tile,
          {
            backgroundColor: selected ? p.tint : dark ? p.paper : (match?.[2] ?? '#EDF1FA'),
            borderColor: selected ? p.accent : 'transparent',
          },
        ]}
      >
        <Ionicons
          name={all ? 'grid-outline' : categoryIcon(name)}
          size={27}
          color={selected || dark ? p.accent : (match?.[3] ?? p.accent)}
        />
      </View>
      <Text
        style={{
          color: selected ? p.accent : p.ink,
          textAlign: 'center',
          fontSize: 13,
          fontWeight: selected ? '700' : '500',
        }}
      >
        {t(name)}
      </Text>
    </Pressable>
  );
}

export function Stars({ value }: { value: number }) {
  return (
    <View
      accessible
      accessibilityLabel={value.toFixed(1) + ' out of 5 stars'}
      style={{ flexDirection: 'row', gap: 2 }}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Ionicons
          key={n}
          size={17}
          color="#E49012"
          name={value >= n ? 'star' : value >= n - 0.5 ? 'star-half' : 'star-outline'}
        />
      ))}
    </View>
  );
}

export function Status({ shop, now }: { shop: Business; now: number }) {
  const { dark, t } = usePreferences();
  const label = shop.accepting === false ? 'Requests paused' : openStatus(shop, now);
  if (!label) return null;
  const open = label === 'Open now';
  const color = open ? (dark ? '#7AE3BE' : '#096947') : dark ? '#FFC995' : '#94410D';
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: color }} />
      <Text style={{ fontWeight: '600', fontSize: 13, color }}>{t(label)}</Text>
    </View>
  );
}

export function StoreCard({
  shop,
  category,
  summary,
  now,
  distance,
  onPress,
  comparing,
  toggle,
  disabled,
}: {
  shop: Business;
  category?: string;
  summary?: Summary;
  now: number;
  distance?: number;
  onPress: () => void;
  comparing: boolean;
  toggle: () => void;
  disabled: boolean;
}) {
  const p = usePalette();
  const { t } = usePreferences();
  const location = [shop.area, distance != null && Number.isFinite(distance) ? distance.toFixed(1) + ' km' : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <View style={[s.store, { backgroundColor: p.paper, borderColor: p.line }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityHint={t('View details')}
        onPress={onPress}
        style={({ pressed }) => ({ gap: 11, padding: 16, opacity: pressed ? 0.7 : 1 })}
      >
        <View style={s.line}>
          <View style={[s.mark, { backgroundColor: p.tint }]}>
            <Ionicons name={categoryIcon(category ?? '')} size={25} color={p.accent} />
          </View>
          <View style={{ flex: 1, gap: 3 }}>
            <Text style={{ color: p.ink, fontSize: 18, fontWeight: '700', letterSpacing: -0.4 }}>{shop.name}</Text>
            <Text style={{ color: p.note, fontSize: 13 }}>
              {[category, location].filter(Boolean).join(' · ') || t('Local business')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={19} color={p.note} />
        </View>
        <View style={styles.row}>
          {summary?.rating != null ? (
            <View style={{ flexDirection: 'row', gap: 4, alignItems: 'center' }}>
              <Ionicons name="star" size={16} color="#E49012" />
              <Text style={{ color: p.ink, fontWeight: '700' }}>{summary.rating.toFixed(1)}</Text>
              <Text style={{ color: p.note, fontSize: 13 }}>({summary.count})</Text>
            </View>
          ) : (
            summary && <Text style={{ color: p.note, fontSize: 13 }}>{t('No reviews yet')}</Text>
          )}
          <Status shop={shop} now={now} />
          {shop.experience != null && shop.experience > 0 && (
            <Text style={{ color: p.note, fontSize: 13 }}>{shop.experience} yr</Text>
          )}
        </View>
        {!!shop.description && (
          <Text numberOfLines={2} style={{ color: p.note, fontSize: 14, lineHeight: 20 }}>
            {shop.description}
          </Text>
        )}
      </Pressable>
      <View style={[s.line, { borderTopWidth: 1, borderColor: p.line, paddingHorizontal: 16 }]}>
        <Pressable
          accessibilityRole="button"
          onPress={onPress}
          style={{ flex: 1, minHeight: 46, justifyContent: 'center' }}
        >
          <Text style={{ fontWeight: '700', color: p.accent }}>
            {summary?.low != null ? t('From') + ' ' + price(summary.low) : t('View details')}
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={t('Compare') + ' ' + shop.name}
          disabled={disabled}
          accessibilityState={{ checked: comparing, disabled }}
          onPress={toggle}
          style={[s.line, { minHeight: 46, opacity: disabled ? 0.5 : 1 }]}
        >
          <Ionicons name={comparing ? 'checkbox' : 'square-outline'} color={p.accent} size={18} />
          <Text style={{ color: p.ink, fontWeight: '500' }}>{t('Compare')}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function OpeningHours({ shop }: { shop: Business }) {
  const [expanded, set] = useState(false);
  const p = usePalette();
  const { t } = usePreferences();
  const hours = parseHours(shop.hours);
  if (!hours || (shop.timeZone && shop.timeZone !== 'Asia/Kolkata')) return null;
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        onPress={() => set(!expanded)}
        style={[s.line, { minHeight: 44 }]}
      >
        <Ionicons name="time-outline" size={19} color={p.accent} />
        <Text style={{ flex: 1, fontWeight: '600', color: p.ink }}>{t('Opening hours')} · IST</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={p.note} />
      </Pressable>
      {expanded && (
        <>
          {hours.map((range, i) => (
            <View style={styles.row} key={i}>
              <Text style={{ flex: 1, color: p.note }}>
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][i]}
              </Text>
              <Text style={{ color: p.ink }}>
                {range ? range.map(clockTime).join(' – ') + (range[1] < range[0] ? ' (+1)' : '') : t('Closed')}
              </Text>
            </View>
          ))}
          {shop.breakStart != null && shop.breakEnd != null && (
            <Text style={{ color: p.note }}>
              Break · {clockTime(shop.breakStart)} – {clockTime(shop.breakEnd)}
            </Text>
          )}
        </>
      )}
    </>
  );
}

const s = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  mark: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  tile: {
    width: 68,
    height: 64,
    borderRadius: 21,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  store: { borderWidth: 1, borderRadius: 22, overflow: 'hidden' },
});
