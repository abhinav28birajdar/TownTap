import 'react-native-url-polyfill/auto';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import '../delivery-task';
import { ProjectGate } from '../project-gate';
import { CatalogCache } from '../catalog-cache';

export default function Layout() {
  const [publicQueries] = useState(() => new QueryClient());
  return <QueryClientProvider client={publicQueries}>
    <StatusBar style="dark" />
    <ProjectGate>
      <CatalogCache />
      <Stack screenOptions={{ headerShown: false }} />
    </ProjectGate>
  </QueryClientProvider>;
}
