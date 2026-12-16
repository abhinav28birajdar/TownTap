import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { configured, type Business } from '../backend';
import { BusinessDetail, Discover } from '../discovery';
import { RealtimeProvider } from '../realtime';
import { Button, Copy, styles, useCanvas } from '../ui';

export default function Explore() {
  const [business, setBusiness] = useState<Business>();
  const canvas = useCanvas();
  return <SafeAreaView style={canvas}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.wrap}>
    <Button secondary label="Return to sign in" onPress={() => router.replace('/')} />
    {configured ? <RealtimeProvider>{business
      ? <BusinessDetail business={business} back={() => setBusiness(undefined)} signIn={() => router.replace('/')} openRecord={() => router.replace('/')} />
      : <Discover open={setBusiness} guest listBusiness={() => router.replace('/')} />}</RealtimeProvider> : <Copy>The marketplace connection is unavailable.</Copy>}
  </ScrollView></SafeAreaView>;
}
