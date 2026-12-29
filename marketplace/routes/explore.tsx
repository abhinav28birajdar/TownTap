import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { BackHandler, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { configured, type Business } from '../backend';
import { BusinessDetail, Discover } from '../discovery';
import { RealtimeProvider, useConnection } from '../realtime';
import { PlatformNotice } from '../admin';
import { Button, Copy, styles, useCanvas } from '../ui';

const signIn = () => router.replace('/?signin=1');
const exit = () => (router.canGoBack() ? router.back() : router.replace('/'));

function GuestCatalog() {
  const [tab, setTab] = useState<string>();
  const [business, setBusiness] = useState<Business>();
  const scroll = useRef<ScrollView>(null);
  const connection = useConnection();
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [business]);
  useFocusEffect(
    useCallback(() => {
      if (!business) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        setBusiness(undefined);
        return true;
      });
      return () => sub.remove();
    }, [business]),
  );

  return (
    <ScrollView ref={scroll} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.wrap}>
      <PlatformNotice />
      {connection === 'offline' && <Copy>Offline · showing previously loaded shops</Copy>}
      <Discover guest hidden={!!business} open={(shop,t)=>{setBusiness(shop);setTab(t);}} account={signIn} back={exit} listBusiness={signIn} />
      {business && (
        <BusinessDetail
          key={business.$id}
          business={business} initialTab={tab}
          back={() => setBusiness(undefined)}
          signIn={signIn}
          openRecord={signIn}
        />
      )}
    </ScrollView>
  );
}

export default function Explore() {
  const canvas = useCanvas();
  return (
    <SafeAreaView style={canvas}>
      {configured ? (
        <RealtimeProvider>
          <GuestCatalog />
        </RealtimeProvider>
      ) : (
        <>
          <Copy>The marketplace connection is unavailable.</Copy>
          <Button label="Back" onPress={exit} />
        </>
      )}
    </SafeAreaView>
  );
}
