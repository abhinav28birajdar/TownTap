import 'react-native-url-polyfill/auto';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import '../delivery-task';
import { Preferences, usePreferences } from '../preferences';
import { ProjectGate } from '../project-gate';
import { CatalogCache } from '../catalog-cache';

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
