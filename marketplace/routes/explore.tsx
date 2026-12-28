import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { configured, type Business } from '../backend';
import { BusinessDetail, Discover } from '../discovery';
import { RealtimeProvider } from '../realtime';
import { Round } from '../elements';
import { TownHeader } from '../town-header';
import { PlatformNotice } from '../admin';
import { Copy, styles, useCanvas } from '../ui';

export default function Explore() {
  const [business, setBusiness] = useState<Business>();
  const canvas = useCanvas();
  return <SafeAreaView style={canvas}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.wrap}>
    <View style={styles.row}><Round label="Back" icon="arrow-back" onPress={()=>router.back()}/>
      <View style={{flex:1}}><TownHeader compact/></View><Round label="Sign in" icon="person-outline" onPress={()=>router.replace('/?signin=1')}/></View>
    {configured ? <RealtimeProvider><PlatformNotice/>{business
      ? <BusinessDetail business={business} back={() => setBusiness(undefined)} signIn={() => router.replace('/?signin=1')} openRecord={() => router.replace('/?signin=1')} />
      : <Discover open={setBusiness} guest listBusiness={() => router.replace('/?signin=1')} />}</RealtimeProvider> : <Copy>The marketplace connection is unavailable.</Copy>}
  </ScrollView></SafeAreaView>;
}
