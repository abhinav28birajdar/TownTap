import NetInfo from '@react-native-community/netinfo';
import { onlineManager, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { client, databaseId, execute, tables, type MarketRecord, type RecordKind, type Row } from './backend';
import { Channel, Query, Realtime } from './sdk';

type Connection = 'connecting' | 'live' | 'offline' | 'reconnecting';
const Context = createContext<{ realtime: Realtime; connection: Connection } | null>(null);
const pageSize = 25;

export function RealtimeProvider({ children }: PropsWithChildren) {
  const [realtime] = useState(() => new Realtime(client));
  const [connection, setConnection] = useState<Connection>('connecting');
  const query = useQueryClient();
  useEffect(() => {
    let active = true;
    let online = true;
    let opened = false;
    const refresh = () => {
      if (active) void query.invalidateQueries({ refetchType: 'active' });
    };
    realtime.onOpen(() => {
      if (!active) return;
      if (online) setConnection('live');
      if (opened) refresh();
      opened = true;
    });
    const disconnected = () => {
      if (active) setConnection(online ? 'reconnecting' : 'offline');
    };
    realtime.onClose(disconnected);
    realtime.onError(disconnected);
    const removeNetListener = NetInfo.addEventListener(state => {
      const previous = online;
      online = state.isConnected !== false && state.isInternetReachable !== false;
      onlineManager.setOnline(online);
      if (!online) setConnection('offline');
      else if (!previous) {
        setConnection('reconnecting');
        refresh();
      }
    });
    const appState = AppState.addEventListener('change', state => {
      if (state === 'active') refresh();
    });
    return () => {
      active = false;
      removeNetListener();
      appState.remove();
      onlineManager.setOnline(true);
      void realtime.disconnect();
    };
  }, [query, realtime]);
  return <Context.Provider value={{ realtime, connection }}>{children}</Context.Provider>;
}

export const useConnection = () => useContext(Context)?.connection;

export function useInvalidation(table: string, rowId?: string, enabled = true, filter?: string) {
  const realtime = useContext(Context)?.realtime;
  const query = useQueryClient();
  useEffect(() => {
    if (!realtime || !enabled) return;
    let cancelled = false;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    let close: (() => Promise<void>) | undefined;
    const channel = Channel.tablesdb(databaseId).table(table).row(rowId);
    const invalidate = () => {
      void query.invalidateQueries({ queryKey: ['rows', table] });
      if (table === 'bookings' || table === 'orders') void query.invalidateQueries({ queryKey: ['managed', table] });
      if (table === 'business_updates') void query.invalidateQueries({ queryKey: ['managed'] });
    };
    void realtime.subscribe(channel, () => {
      if (cancelled) return;
      clearTimeout(debounce);
      debounce = setTimeout(invalidate, 250);
    }, filter ? [filter] : undefined).then(subscription => {
      close = () => subscription.unsubscribe();
      if (cancelled) void close().catch(() => {});
      else invalidate();
    }).catch(() => {
      if (!cancelled) invalidate();
    });
    return () => {
      cancelled = true;
      clearTimeout(debounce);
      if (close) void close().catch(() => {});
    };
  }, [enabled, query, realtime, rowId, table, filter]);
}

export function useRows<T extends Row>(tableId: string, filters: string[] = [], enabled = true, realtimeFilter?: string) {
  useInvalidation(tableId, undefined, enabled, realtimeFilter);
  return useInfiniteQuery({
    queryKey: ['rows', tableId, filters], enabled, initialPageParam: '',
    queryFn: ({ pageParam }) => tables.listRows<T>({
      databaseId, tableId, total: false,
      queries: [...filters, Query.orderDesc('$createdAt'), Query.limit(pageSize), ...(pageParam ? [Query.cursorAfter(pageParam)] : [])],
    }),
    getNextPageParam: last => last.rows.length === pageSize ? last.rows.at(-1)?.$id : undefined,
  });
}

export function useRow<T extends Row>(tableId: string, rowId: string, enabled = true) {
  useInvalidation(tableId, rowId, enabled);
  return useQuery({
    queryKey: ['rows', tableId, rowId], enabled,
    queryFn: async () => {
      try {
        return await tables.getRow<T>({ databaseId, tableId, rowId });
      } catch (cause) {
        if ((cause as { code?: number }).code === 404) return null;
        throw cause;
      }
    },
  });
}

export function useManagedRecords(businessId: string, kind: RecordKind) {
  useInvalidation(kind, undefined, true, Query.equal('businessId', businessId));
  useInvalidation('business_updates', undefined, true, Query.equal('businessId', businessId));
  return useInfiniteQuery({
    queryKey: ['managed', kind, businessId], initialPageParam: '',
    queryFn: ({ pageParam }) => execute<{ rows: MarketRecord[] }>('listBusinessRecords', { businessId, kind, cursor: pageParam }),
    getNextPageParam: page => page.rows.length === pageSize ? page.rows.at(-1)?.$id : undefined,
  });
}

export function useManagedRecord(businessId: string, kind: RecordKind, recordId: string, enabled: boolean) {
  useInvalidation('business_updates', undefined, enabled, Query.equal('businessId', businessId));
  return useQuery({
    queryKey: ['managed', kind, businessId, recordId], enabled,
    queryFn: () => execute<MarketRecord>('getBusinessRecord', { kind, recordId }),
  });
}
