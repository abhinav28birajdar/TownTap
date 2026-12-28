import { useEffect, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Image, Linking, Platform, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as GPS from 'expo-location';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { HighStreet } from './town-header';
import { Badge, Choice, Heading, Line, Round, Strip, usePalette, type SymbolName } from './elements';
import { Button, Card, Copy, DisplaySettings, Field, styles, Subtitle, Title } from './ui';
import { usePreferences } from './preferences';
import { Library } from './library';

export function Launch() {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const pulse = Animated.loop(Animated.sequence([1, 0].map(toValue => Animated.timing(value, { toValue, duration: 900, useNativeDriver: Platform.OS !== 'web' }))));
    let active = true;
    void AccessibilityInfo.isReduceMotionEnabled().then(reduce => { if (!reduce && active) pulse.start(); }).catch(() => {});
    return () => { active = false; pulse.stop(); };
  }, [value]);
  return <View style={{ alignItems: 'center', gap: 16, paddingTop: 125 }}>
    <Animated.Image source={require('../assets/images/town-icon.png')} style={{ height: 88, width: 88, borderRadius: 25, transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }} />
    <Title>TownTap</Title><Copy>Restoring session</Copy></View>;
}

const tour: [string, string, string, SymbolName][] = [
  ['Your town,', 'one tap away.', 'Search local shops, compare providers and find a time that works.', 'storefront-outline'],
  ['Find help', 'near you.', 'Browse by category, search a business or choose a radius around you.', 'location-outline'],
  ['Choose your', 'professional.', 'Read purchase reviews, check prices and reserve an available time.', 'calendar-outline'],
  ['Follow every', 'update.', 'See the latest booking status and message the business from your booking.', 'chatbubble-ellipses-outline'],
  ['Pay in person.', 'Share a review.', 'Check the total before you book. Only completed purchases can be reviewed.', 'star-outline'],
];
export const intentKey = 'towntap.first.intent.1';
export function Welcome({ auth, guest, initialLogin = false }: { auth: ReactNode; guest: () => void; initialLogin?: boolean }) {
  const [page, go] = useState(initialLogin ? 9 : 0);
  useEffect(()=>{if(initialLogin)go(9);},[initialLogin]);
  const [role, setRole] = useState<'Customer' | 'Provider'>('Customer');
  const [city, setCity] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(false);
  const p = usePalette();
  const { t, dark, save, theme, language } = usePreferences();
  const next = (n: number) => { go(n); setNotice(''); };
  async function finish() {
    try { await AsyncStorage.setItem(intentKey, JSON.stringify({ role, city: city.trim() })); next(9); }
    catch { setNotice('Could not save your preference. Sign in directly or retry.'); }
  }
  async function allow() {
    setWorking(true);
    try {
      const granted = page === 7 ? (await GPS.requestForegroundPermissionsAsync()).granted
        : (await Notifications.requestPermissionsAsync()).granted;
      setNotice(granted ? 'Permission granted.' : 'Permission denied. You can continue without it.');
    } catch { setNotice('Permission unavailable on this device.'); }
    finally { setWorking(false); }
  }
  if (page === 10) return <Library back={() => next(0)} />;
  if (page === 9) return <>
    <View style={styles.row}><Round icon="arrow-back" label="Back" onPress={() => next(0)} /><Subtitle>TownTap</Subtitle></View>
    {auth}<Button label="Explore as a guest" secondary onPress={guest} /><DisplaySettings />
  </>;
  const item = tour[page];
  return <>
    <View style={styles.row}>
      {page > 0 ? <Round icon="arrow-back" label="Back" onPress={() => next(page - 1)} /> :
        <Image source={require('../assets/images/town-icon.png')} style={{ width: 43, height: 43, borderRadius: 14 }} />}
      <Text style={{ color: p.ink, fontSize: 22, fontWeight: '800', letterSpacing: -0.8 }}>TownTap</Text>
      <View style={{ flex: 1 }} />
      {page !== 5 && <Round label="Language" icon="language-outline" onPress={() => next(5)} />}
      <Round label="Sign in" icon="person-outline" onPress={() => next(9)} />
    </View>
    {item ? <>
      <Heading first={item[0]} accent={item[1]} />
      <LinearGradient colors={dark ? ['#233961','#395994'] : ['#568DE6','#C9E6FF']} style={{ borderRadius: 32, paddingTop: 27, overflow: 'hidden' }}>
        <View style={{ alignSelf: 'center', padding: 14, borderRadius: 60, borderWidth: 1, borderColor: '#FFFFFF59', backgroundColor: '#FFFFFF26' }}>
          <View style={{ backgroundColor: '#FFFFFFEB', padding: 17, borderRadius: 44, transform: [{ rotate: '-9deg' }] }}>
            <Ionicons name={item[3]} size={44} color="#255BBA" />
          </View>
        </View>
        <HighStreet />
      </LinearGradient>
      <View style={{ alignSelf: 'center', flexDirection: 'row', gap: 6 }}>{tour.map((slide, i) =>
        <View key={slide[0]} style={{ height: 6, borderRadius: 5, width: i === page ? 24 : 6, backgroundColor: i === page ? p.accent : p.line }} />)}</View>
      <Text style={{ color: p.note, textAlign: 'center', lineHeight: 24, fontSize: 16, paddingHorizontal: 10 }}>{t(item[2])}</Text>
    </> : page === 5 ? <>
      <Title>Choose your language</Title>
      {(['en','hi','mr'] as const).map((lang,i) => <Line key={lang} icon={language === lang ? 'checkmark-circle' : 'language-outline'}
        label={['English','हिन्दी','मराठी'][i]} onPress={() => save({ language: lang, theme })} />)}
      <Strip>{(['System','Light','Dark'] as const).map(value => <Choice key={value} label={value} selected={value === theme} choose={() => save({ theme: value, language })} />)}</Strip>
    </> : page === 6 ? <>
      <Title>How will you use TownTap?</Title>
      <Line label="Customer" icon={role === 'Customer' ? 'checkmark-circle' : 'bag-outline'} hint="Find services and shop nearby" onPress={() => setRole('Customer')} />
      <Line label="Provider" icon={role === 'Provider' ? 'checkmark-circle' : 'storefront-outline'} hint="Apply to offer services or sell products" onPress={() => setRole('Provider')} />
      <Copy>You can switch later. Business access requires approval.</Copy>
    </> : <Card>
      <Badge size={64} icon={page === 7 ? 'navigate-outline' : 'notifications-outline'} />
      <Title>{page === 7 ? 'Choose your area' : 'Stay up to date'}</Title>
      {page === 7 ? <><Copy>Nearby search uses your location only when requested. You can also search by area.</Copy>
        <Field label="City or area" value={city} onChangeText={setCity} maxLength={90} /></> :
        <Copy>Allow alerts for messages and booking changes. Enabling delivery also requires registering this device in Notifications.</Copy>}
      {Platform.OS !== 'web' && <Button secondary label={page === 7 ? 'Allow location' : 'Allow notifications'} disabled={working} onPress={() => void allow()} />}
      {notice && Platform.OS !== 'web' && <Button secondary label="Open device settings" onPress={() => void Linking.openSettings().catch(() => setNotice('Open Settings on your device.'))} />}
    </Card>}
    {notice ? <Copy>{notice}</Copy> : null}
    <Button label={page === 0 ? 'Get started' : page === 8 ? 'Continue to sign in' : 'Continue'} disabled={working} onPress={() => page === 8 ? void finish() : next(page + 1)} />
    {page === 0 ? <>
      <View style={styles.row}><View style={{ flex: 1 }}><Button secondary label="Sign in" onPress={() => next(9)} /></View>
        <View style={{ flex: 1.5 }}><Button secondary label="Explore as a guest" onPress={guest} /></View></View>
      <Line icon="information-circle-outline" label="About and policies" onPress={() => next(10)} /></>
      : <Button secondary label="Skip to sign in" onPress={() => next(9)} />}
  </>;
}
