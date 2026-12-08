import 'react-native-url-polyfill/auto';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { Stack } from 'expo-router';
import '../delivery-task';
import { CatalogCache } from '../catalog-cache';

export default function Layout() {
  const [publicQueries] = useState(() => new QueryClient());
  return <QueryClientProvider client={publicQueries}>
    <CatalogCache />
    <Stack screenOptions={{ headerShown: false }} />
  </QueryClientProvider>;
}
