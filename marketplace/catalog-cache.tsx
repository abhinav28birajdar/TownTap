import AsyncStorage from '@react-native-async-storage/async-storage';
import { dehydrate, hydrate, useQueryClient, type DehydratedState } from '@tanstack/react-query';
import { useEffect } from 'react';

const publicTables = new Set(['categories', 'businesses', 'products', 'services', 'reviews']);
const lifetime = 24 * 60 * 60 * 1000;
const key = ['towntap.catalog.1', process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT,
  process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID, process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID || 'marketplace'].join('|');

export function CatalogCache() {
  const client = useQueryClient();
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    let remove: (() => void) | undefined;
    const cache = client.getQueryCache();
    async function start() {
      if (!process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID) return;
      try {
        const saved = await AsyncStorage.getItem(key);
        if (active && saved) {
          const state = JSON.parse(saved) as DehydratedState;
          const fresh = state.queries.filter(query => query.state.dataUpdatedAt > Date.now() - lifetime &&
            query.queryKey[0] === 'rows' && publicTables.has(String(query.queryKey[1])));
          hydrate(client, { queries: fresh, mutations: [] });
        }
      } catch { /* A missing or obsolete cache is rebuilt from server reads. */ }
      if (!active) return;
      remove = cache.subscribe(event => {
        if (event.type !== 'updated' || event.action.type !== 'success' || event.query.queryKey[0] !== 'rows' ||
          !publicTables.has(String(event.query.queryKey[1]))) return;
        clearTimeout(timer);
        timer = setTimeout(() => {
          const snapshot = dehydrate(client, { shouldDehydrateMutation: () => false, shouldDehydrateQuery: query =>
            query.state.status === 'success' && query.state.dataUpdatedAt > Date.now() - lifetime &&
            query.queryKey[0] === 'rows' && publicTables.has(String(query.queryKey[1])) &&
            !JSON.stringify(query.queryKey).includes('latitude') });
          snapshot.queries.sort((a, b) => b.state.dataUpdatedAt - a.state.dataUpdatedAt);
          snapshot.queries = snapshot.queries.slice(0, 35);
          let data = JSON.stringify(snapshot);
          while (data.length > 384000 && snapshot.queries.length) { snapshot.queries.pop(); data = JSON.stringify(snapshot); }
          void AsyncStorage.setItem(key, data).catch(() => {});
        }, 350);
      });
    }
    void start();
    return () => { active = false; clearTimeout(timer); remove?.(); };
  }, [client]);
  return null;
}
