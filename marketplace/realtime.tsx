import NetInfo from '@react-native-community/netinfo';
import { onlineManager, useInfiniteQuery, useQuery, useQueryClient } from '@tanstack/react-query';
import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { AppState } from 'react-native';
import { client, databaseId, execute, tables, type MarketRecord, type RecordKind, type Row } from './backend';
import { Channel, Query, Realtime } from './sdk';

type Connection = 'connecting' | 'live' | 'offline' | 'reconnecting';
const Context = createContext<{ realtime: Realtime | null; connection: Connection; retry: () => void } | null>(null);
const pageSize = 25;

export function RealtimeProvider({ children, refreshAccount }: PropsWithChildren<{ refreshAccount?: () => Promise<void> }>) {
  const [realtime, setRealtime] = useState<Realtime | null>(null);
  const [connection, setConnection] = useState<Connection>('connecting');
  const [online, setOnline] = useState(true);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const [attempt, setAttempt] = useState(0);
  const query = useQueryClient();
  const retry = useCallback(() => setConnection('reconnecting'), []);

  useEffect(() => {
    const remove = NetInfo.addEventListener(state => {
      const connected = state.isConnected !== false && state.isInternetReachable !== false;
      onlineManager.setOnline(connected);
      setOnline(connected);
    });
    const listener = AppState.addEventListener('change', state => setForeground(state !== 'background'));
    return () => {
      remove();
      listener.remove();
      onlineManager.setOnline(true);
    };
  }, []);

  useEffect(() => {
    if (!online || !foreground) {
      setRealtime(null);
      setConnection(online ? 'reconnecting' : 'offline');
      return;
    }
    const socket = new Realtime(client);
    let active = true;
    setConnection(attempt ? 'reconnecting' : 'connecting');
    socket.onOpen(() => {
      if (!active) return;
      setConnection('live');
      void refreshAccount?.().catch(() => {});
      void query.invalidateQueries({ refetchType: 'active' });
    });
    const disconnected = () => { if (active) retry(); };
    socket.onClose(disconnected);
    socket.onError(disconnected);
    if (refreshAccount) {
      void socket.subscribe(Channel.account(), () => {
        if (active) void refreshAccount().catch(() => {});
      }).catch(disconnected);
    }
    setRealtime(socket);
    return () => {
      active = false;
      void socket.disconnect().catch(() => {});
    };
  }, [attempt, foreground, online, query, refreshAccount, retry]);

  useEffect(() => {
    if (!online || !foreground || connection === 'live') return;
    // Allow SDK reconnects first. Replace a stalled socket and sync active views over HTTPS.
    const timer = setTimeout(() => {
      void query.invalidateQueries({ refetchType: 'active' });
      setAttempt(value => value + 1);
    }, 30000);
    return () => clearTimeout(timer);
  }, [attempt, connection, foreground, online, query]);

  return <Context.Provider value={{ realtime, connection, retry }}>{children}</Context.Provider>;
}

export const useConnection = () => useContext(Context)?.connection;

export function useInvalidation(table: string, rowId?: string, enabled = true, filter?: string) {
  const { realtime, retry } = useContext(Context) ?? {};
  const query = useQueryClient();
  useEffect(() => {
    if (!realtime || !enabled) return;
    let cancelled = false;
    let debounce: ReturnType<typeof setTimeout> | undefined;
    let close: (() => Promise<void>) | undefined;
    const channel = Channel.tablesdb(databaseId).table(table).row(rowId);
    const invalidate = () => {
      void query.invalidateQueries({ queryKey: ['rows', table] });
      if (['services','products','reviews'].includes(table)) {
        void query.invalidateQueries({queryKey:['listingDetails']});
      }
      if (table === 'bookings' || table === 'orders') {
        void query.invalidateQueries({ queryKey: ['managed', table] });
        void query.invalidateQueries({ queryKey: ['managed', 'activity'] });
      }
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
      if (!cancelled) { retry?.(); invalidate(); }
    });
    return () => {
      cancelled = true;
      clearTimeout(debounce);
      if (close) void close().catch(() => {});
    };
  }, [enabled, query, realtime, retry, rowId, table, filter]);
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
