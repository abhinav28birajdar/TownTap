import { useEffect, useState, type ReactNode } from 'react';
import { Animated, Image, Linking, Platform, Pressable, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import * as GPS from 'expo-location';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { Path } from './account-path';
import { ProgressDots, usePulse } from './motion';
import { HighStreet } from './town-header';
import { Badge, Choice, Heading, Line, Round, Strip, usePalette, type SymbolName } from './elements';
import { Button, Card, Copy, DisplaySettings, Field, styles, Subtitle, Title } from './ui';
import { usePreferences } from './preferences';
import { Library } from './library';

export function Launch() {
  const value = usePulse();
  return <View style={{ alignItems: 'center', gap: 16, paddingTop: 125 }}>
    <Animated.Image source={require('../assets/images/town-icon.png')} style={{ height: 88, width: 88, borderRadius: 25, transform: [{ scale: value.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) }] }} />
    <Title>TownTap</Title><ProgressDots/><Copy>Restoring session</Copy></View>;
}

const tour: [string, string, string, SymbolName][] = [
  ['Your town,', 'one tap away.', 'Search local shops, compare providers and find a time that works.', 'storefront-outline'],
  ['Find help', 'near you.', 'Browse by category, search a business or choose a radius around you.', 'location-outline'],
  ['Choose your', 'professional.', 'Read purchase reviews, check prices and reserve an available time.', 'calendar-outline'],
  ['Follow every', 'update.', 'See the latest booking status and message the business from your booking.', 'chatbubble-ellipses-outline'],
  ['Pay in person.', 'Share a review.', 'Check the total before you book. Only completed purchases can be reviewed.', 'star-outline'],
];
export const intentKey = 'towntap.first.intent.1';
export function Welcome({ auth, guest, initialLogin = false }: { auth: (role?: Path) => ReactNode; guest: () => void; initialLogin?: boolean }) {
  const [page, go] = useState(initialLogin ? 9 : 0);
  useEffect(()=>{if(initialLogin){setRole(undefined);go(9);}},[initialLogin]);
  const [role, setRole] = useState<Path>();
  const [city, setCity] = useState('');
  const [notice, setNotice] = useState('');
  const [working, setWorking] = useState(false);
  const p = usePalette();
  const { t, dark, save, theme, language } = usePreferences();
  const next = (n: number) => { go(n); setNotice(''); };
  async function finish() {
    if (!role) setRole('Customer');
    try { await AsyncStorage.setItem(intentKey, JSON.stringify({ city: city.trim() })); next(9); }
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
  const languageOptions = <>
    {(['en','hi','mr'] as const).map((lang,i) => <Line key={lang} icon={language === lang ? 'checkmark-circle' : 'language-outline'}
      label={['English','हिन्दी','मराठी'][i]} onPress={() => save({ language: lang, theme })} />)}
    <Strip>{(['System','Light','Dark'] as const).map(value => <Choice key={value} label={value} selected={value === theme} choose={() => save({ theme: value, language })} />)}</Strip>
  </>;
  if (page === 11) return <>
    <View style={styles.row}><Round label="Back" icon="arrow-back" onPress={()=>next(0)}/><Subtitle>Language and theme</Subtitle></View>
    {languageOptions}
  </>;
  if (page === 0) return <>
    <View style={{flexDirection:'row',alignItems:'center',gap:9}}>
      <Image source={require('../assets/images/town-icon.png')} style={{width:39,height:39,borderRadius:13}} accessible={false}/>
      <Text style={{flex:1,color:p.ink,fontSize:23,fontWeight:'800',letterSpacing:-1}}>TownTap</Text>
      <Round label="Language and theme" icon="language-outline" onPress={()=>next(11)}/>
    </View>
    <View style={{overflow:'hidden',borderRadius:28,backgroundColor:p.tint}}>
      <Image accessible={false} resizeMode="cover" source={require('../assets/images/neighbourhood.webp')} style={{width:'100%',height:202}}/>
    </View>
    <Text accessibilityRole="header" style={{color:p.ink,fontSize:34,fontWeight:'800',letterSpacing:-1.35}}>
      {t('Your town,')}{'\n'}<Text style={{color:p.accent}}>{t('one tap away.')}</Text>
    </Text>
    <View style={{gap:11}}>
      {(['Customer','Business'] as const).map((path,i)=><Pressable key={path} accessibilityRole="button"
        accessibilityLabel={path+' · Create account'} onPress={()=>{setRole(path);next(9);}}
        style={({pressed})=>({opacity:pressed?.8:1,transform:[{scale:pressed?.985:1}]})}>
        <LinearGradient colors={i ? (dark?['#163937','#163039']:['#E0F8F2','#D5F3EB']) : (dark?['#2B3967','#24325B']:['#E9EFFF','#DCE6FF'])}
          style={{flexDirection:'row',alignItems:'center',padding:16,gap:13,borderRadius:24}}>
          <View style={{backgroundColor:i?'#087D6E':'#4054D7',width:52,height:52,borderRadius:18,alignItems:'center',justifyContent:'center'}}>
            <Ionicons name={i?'storefront-outline':'bag-handle-outline'} color="white" size={26}/>
          </View>
          <View style={{flex:1,gap:3}}>
            <Text style={{fontSize:11,fontWeight:'800',letterSpacing:1.35,color:i?(dark?'#80E3CD':'#056958'):p.accent}}>{t(path).toUpperCase()}</Text>
            <Text style={{color:p.ink,fontSize:20,fontWeight:'800',letterSpacing:-.45}}>{t(i?'Run a business':'Shop & book')}</Text>
            <Text style={{fontSize:13,lineHeight:18,color:p.note}}>{t(i?'List a shop and manage orders':'Find products and book services')}</Text>
          </View>
          <Ionicons name="arrow-forward" color={p.ink} size={20}/>
        </LinearGradient>
      </Pressable>)}
    </View>
    <Button label="Sign in" onPress={()=>{ setRole(undefined);next(9); }}/>
    <Pressable accessibilityRole="button" onPress={guest} style={{minHeight:44,flexDirection:'row',justifyContent:'center',alignItems:'center',gap:8}}>
      <Ionicons name="compass-outline" size={21} color={p.accent}/><Text style={{fontSize:16,fontWeight:'700',color:p.accent}}>{t('Explore as a guest')}</Text>
    </Pressable>
    <View style={{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:8}}>
      <Pressable accessibilityRole="button" style={{justifyContent:'center',minHeight:44}} onPress={()=>next(1)}>
        <Text style={{color:p.accent,fontWeight:'600'}}>{t('How it works')}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" style={{justifyContent:'center',minHeight:44}} onPress={()=>next(10)}>
        <Text style={{color:p.note}}>{t('About and policies')}</Text>
      </Pressable>
    </View>
  </>;
  if (page === 10) return <Library back={() => next(0)} />;
  if (page === 9) return <>
    <View style={styles.row}><Round icon="arrow-back" label="Back" onPress={() => next(0)} /><Subtitle>TownTap</Subtitle></View>
    {auth(role)}<Button label="Explore as a guest" secondary onPress={guest} /><DisplaySettings />
  </>;
  const item = tour[page];
  return <>
    <View style={styles.row}>
      <Round icon="arrow-back" label="Back" onPress={() => next(page - 1)} />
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
      {languageOptions}
    </> : page === 6 ? <>
      <Title>How will you use TownTap?</Title>
      <Line label="Customer" icon={role !== 'Business' ? 'checkmark-circle' : 'bag-outline'} hint="Find services and shop nearby" onPress={() => setRole('Customer')} />
      <Line label="Business" icon={role === 'Business' ? 'checkmark-circle' : 'storefront-outline'} hint="Apply to offer services or sell products" onPress={() => setRole('Business')} />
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
    <Button label={page === 8 ? 'Continue to sign in' : 'Continue'} disabled={working} onPress={() => page === 8 ? void finish() : next(page + 1)} />
    <Button secondary label="Skip to sign in" onPress={() => next(9)} />
  </>;
}
