import type { PushDestination } from './push';

export function createPushNavigation() {
  let revision = 0;
  let active = true;
  return {
    begin: () => ++revision,
    isCurrent: (token: number) => active && token === revision,
    dispose: () => {
      active = false;
      revision++;
    },
  };
}

export async function loadPushRecord<T extends { $id: string }, M extends { threadId: string }>(
  destination: Extract<PushDestination, { screen: 'record' | 'message' }>,
  getRecord: (kind: 'bookings' | 'orders', id: string) => Promise<T>,
  getMessage: (id: string) => Promise<M>,
) {
  const row = await getRecord(destination.kind, destination.recordId);
  if (row.$id !== destination.recordId) throw new Error('The linked record is unavailable.');
  const result: { row: T; messageId?: string } = { row };
  if (destination.screen !== 'message') return result;
  const message = await getMessage(destination.messageId);
  if (message.threadId !== row.$id) throw new Error('The linked message is unavailable.');
  result.messageId = destination.messageId;
  return result;
}

export async function resolvePushRecord<T>(
  load: () => Promise<T>,
  isCurrent: () => boolean,
  open: (record: T) => void,
  fallback: (cause: unknown) => void,
) {
  let record: T;
  try {
    record = await load();
  } catch (cause) {
    if (isCurrent()) fallback(cause);
    return;
  }
  if (isCurrent()) open(record);
}
