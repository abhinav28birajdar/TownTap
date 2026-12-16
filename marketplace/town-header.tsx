import { usePreferences } from './preferences';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';

function HighStreet() {
  return <Svg width="100%" height={120} viewBox="0 0 340 120" preserveAspectRatio="xMidYMax slice">
    <Circle cx="257" cy="43" r="27" fill="#FFE494" />
    <Path d="M0 77h19V51h29v18h27V41h32v17h19V33h28v31h41V47h28v31h48V58h34V39h35v81H0Z" fill="#ADC9FF" opacity={0.34}/>
    <Path d="M12 32h46a8 8 0 0 0-10-8 12 12 0 0 0-23 1 10 10 0 0 0-13 7M171 22h30a7 7 0 0 0-10-6 8 8 0 0 0-15 1q-5 0-5 5" fill="#FFF" opacity={0.75}/>
    <G fill="#99C3FF">
      <Rect x="15" y="79" width="57" height="36" rx="3"/>
      <Rect x="260" y="74" width="60" height="41" rx="3"/>
    </G>
    {[0,1,2].map(i => <G key={i} fill="#2753AA">
      <Rect x={21+16*i} y="86" width="11" height="20" rx="2"/>
      <Rect x={267+17*i} y="81" width="11" height="20" rx="2"/>
    </G>)}
    <Path d="M69 113V62l36-28 36 28v51" fill="#FFD5AD"/>
    <Path d="M65 63l40-31 40 31" fill="none" stroke="#FF8E66" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round"/>
    <Rect x="83" y="70" width="18" height="21" rx="2" fill="#24457B"/>
    <Rect x="108" y="70" width="19" height="43" rx="3" fill="#24457B"/>
    <Rect x="138" y="50" width="106" height="64" rx="4" fill="#F8FAFF"/>
    <Rect x="148" y="73" width="54" height="30" rx="3" fill="#305BAA"/>
    <Path d="M153 96l18-18m-11 21 18-18" stroke="#86B5FC" strokeWidth="3"/>
    <Rect x="209" y="73" width="25" height="40" rx="2" fill="#173E84"/>
    <Circle cx="215" cy="94" r="2" fill="#FFD085"/>
    {Array.from({length: 7}, (_,i) => <Path key={i} fill={i%2 ? '#FFF7E8' : '#FF6B35'}
      d={`M${142+i*14} 38h14l${4*i-10} 20a9 9 0 0 1-18 0Z`}/>)}
    {[47,257,315].map(x=><G key={x}>
      <Circle cx={x} cy={x===315?84:78} r={x===315?14:18} fill="#39CFAA"/>
      <Circle cx={x-5} cy={x===315?81:73} r="10" fill="#68E8BF"/>
      <Path d={`M${x} 83v30`} stroke="#164775" strokeWidth="4" strokeLinecap="round"/>
    </G>)}
    <Path d="M0 112h340v8H0Z" fill="#A6D8FF"/>
  </Svg>;
}

export function TownHeader({ compact }: { compact: boolean }) {
  const { t } = usePreferences();
  return <LinearGradient colors={['#1A1A2E','#46273A','#B04118']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={s.hero}>
    <View style={s.row}>
      <Image source={require('../assets/images/town-splash.png')} style={s.logo} accessible={false} />
      <Text style={s.brand}>TownTap</Text>
    </View>
    {!compact && <>
      <Text style={s.tagline}>{t('Local shops and services, close to home.')}</Text>
      <HighStreet />
    </>}
  </LinearGradient>;
}

const s = StyleSheet.create({
  hero: { borderRadius: 24, overflow: 'hidden' },
  row: { paddingHorizontal: 17, paddingVertical: 14, alignItems: 'center', flexDirection: 'row', gap: 4 },
  logo: { width: 40, height: 40 },
  brand: { color: 'white', fontSize: 30, fontWeight: '800', letterSpacing: -1 },
  tagline: { color: '#E9F3FF', fontSize: 16, lineHeight: 22, fontWeight: '500', marginHorizontal: 24, marginBottom: 6 },
});
