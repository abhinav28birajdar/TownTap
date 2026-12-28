import 'react-native-url-polyfill/auto';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { Stack, type ErrorBoundaryProps } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import '../delivery-task';
import { Preferences, usePreferences } from '../preferences';
import { ProjectGate } from '../project-gate';
import { CatalogCache } from '../catalog-cache';

import { Pressable, Text, View } from 'react-native';

export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  return <View style={{ flex: 1, padding: 30, gap: 18, justifyContent: 'center', backgroundColor: '#F0F2FF' }}>
    <Text accessibilityRole="header" style={{ fontSize: 26, color: '#142441', fontWeight: '700' }}>Something went wrong</Text>
    <Text style={{ color: '#34445D' }}>Reopen your bookings to check the latest status before retrying a purchase.</Text>
    <Pressable accessibilityRole="button" onPress={() => void retry()} style={{ backgroundColor: '#265DC5', padding: 16, borderRadius: 26 }}>
      <Text style={{ textAlign: 'center', color: 'white' }}>Try again</Text></Pressable>
  </View>;
}
export default function Layout() {
  return <Preferences><Content /></Preferences>;
}

function Content() {
  const { dark } = usePreferences();
  const [publicQueries] = useState(() => new QueryClient());
  return <QueryClientProvider client={publicQueries}>
    <StatusBar style={dark ? "light" : "dark"} />
    <ProjectGate>
      <CatalogCache />
      <Stack screenOptions={{ headerShown: false }} />
    </ProjectGate>
  </QueryClientProvider>;
}
