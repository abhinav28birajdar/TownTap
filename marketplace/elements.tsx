import { Ionicons } from '@expo/vector-icons';
import type { ComponentProps, PropsWithChildren } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { usePreferences } from './preferences';

export type SymbolName = ComponentProps<typeof Ionicons>['name'];
export function usePalette() {
  const { dark, contrast } = usePreferences();
  return dark
    ? { paper: '#1A233A', canvas: '#101628', ink: '#F6F8FF', note: contrast ? '#EDF4FF' : '#B4C2DF', accent: '#AEBBFF', tint: '#2D3962', line: contrast ? '#71809D' : '#303E5D' }
    : { paper: '#FFFFFF', canvas: '#F5F7FC', ink: '#131D39', note: contrast ? '#243352' : '#52617E', accent: '#394CCA', tint: '#EBEEFF', line: contrast ? '#8191AD' : '#DFE5F3' };
}
export function Badge({ icon, size = 44 }: { icon: SymbolName; size?: number }) {
  const p = usePalette();
  return <View style={{ width: size, height: size, borderRadius: size * .35, backgroundColor: p.tint, alignItems: 'center', justifyContent: 'center' }}>
    <Ionicons name={icon} color={p.accent} size={size * 0.51} />
  </View>;
}
export function Line({ label, icon, hint, onPress, danger }: { label: string; icon: SymbolName; hint?: string; onPress: () => void; danger?: boolean }) {
  const p = usePalette();
  const { t, dark } = usePreferences();
  return <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.67 : 1, backgroundColor: p.paper, padding: 12, borderRadius: 20, flexDirection: 'row', alignItems: 'center', gap: 12 })}>
    <Badge icon={icon} size={40} />
    <View style={{ flex: 1, gap: 3 }}><Text style={{ fontWeight: '600', fontSize: 16, color: danger ? dark ? '#FFA6B9' : '#AD1B38' : p.ink }}>{t(label)}</Text>
      {hint ? <Text style={{ color: p.note, fontSize: 13 }}>{t(hint)}</Text> : null}</View>
    <Ionicons name="chevron-forward" color={p.note} size={18} />
  </Pressable>;
}
export function Strip({ children }: PropsWithChildren) {
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}
    contentContainerStyle={{ flexDirection: 'row', gap: 8, paddingVertical: 2 }}>{children}</ScrollView>;
}
export function Choice({ label, selected, choose, icon }: { label: string; selected: boolean; choose: () => void; icon?: SymbolName }) {
  const p = usePalette();
  const { t } = usePreferences();
  return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={choose}
    style={({ pressed }) => ({ minHeight: 44, borderRadius: 24, backgroundColor: selected ? '#4054D7' : p.paper, borderWidth: 1, borderColor: selected ? '#4054D7' : p.line, paddingHorizontal: 15, gap: 7, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', opacity: pressed ? .7 : 1 })}>
    {icon && <Ionicons name={icon} color={selected ? '#fff' : p.accent} size={18} />}
    <Text style={{ flexShrink: 1, fontWeight: '600', color: selected ? '#fff' : p.ink }}>{t(label)}</Text>
  </Pressable>;
}
export function Heading({ first, second, accent }: { first: string; second?: string; accent: string }) {
  const p = usePalette();
  const { t } = usePreferences();
  return <Text accessibilityRole="header" style={{ fontSize: 35, fontWeight: '600', letterSpacing: -1.2, color: p.ink }}>
    {t(first)}{'\n'}<Text style={{ color: p.accent, fontWeight: '800' }}>{t(accent)}</Text>{second ? ' ' + t(second) : ''}
  </Text>;
}
export function Round({ label, icon, onPress }: { label: string; icon: SymbolName; onPress: () => void }) {
  const p = usePalette();
  const { t } = usePreferences();
  return <Pressable accessibilityRole="button" accessibilityLabel={t(label)} onPress={onPress} style={({ pressed }) => ({ backgroundColor: p.paper, width: 46, height: 46, borderRadius: 23, justifyContent: 'center', alignItems: 'center', opacity: pressed ? .6 : 1 })}>
    <Ionicons name={icon} color={p.ink} size={22} />
  </Pressable>;
}
export function Dock<T extends string>({ tabs, current, onSelect }: { tabs: readonly (readonly [T, SymbolName])[]; current: string; onSelect: (tab: T) => void }) {
  const p = usePalette();
  const { t } = usePreferences();
  return <View accessibilityRole="tablist" style={{ alignSelf: 'center', width: '100%', maxWidth: 760, flexDirection: 'row', paddingVertical: 7, paddingHorizontal: 6, backgroundColor: p.paper, borderRadius: 32, borderColor: p.line, borderWidth: 1 }}>
    {tabs.map(([name, icon]) => {
      const selected = name === current;
      return <Pressable accessibilityRole="tab" key={name} accessibilityState={{ selected }} onPress={() => onSelect(name)}
        style={{ flex: 1, gap: 4, paddingVertical: 7, borderRadius: 25, justifyContent: 'center', alignItems: 'center', backgroundColor: selected ? p.tint : p.paper }}>
        <Ionicons name={icon} size={21} color={selected ? p.accent : p.note} />
        <Text style={{ fontSize: 11, textAlign: 'center', color: selected ? p.accent : p.note, fontWeight: selected ? '700' : '500' }}>{t(name === 'Bookings' ? 'Activity' : name === 'Messages' ? 'Inbox' : name)}</Text>
      </Pressable>;
    })}
  </View>;
}
