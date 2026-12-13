import { useEffect, useRef, useState } from 'react';
import { execute, type MarketRecord, type RecordKind, type Row } from './backend';
import { useConnection, useRows } from './realtime';
import { Query } from './sdk';

type Activity = Row & { typing: boolean };

export function useChatActivity(row: MarketRecord, uid: string, kind: RecordKind) {
  const peer = uid === row.customerId ? row.ownerId : row.customerId;
  const live = useConnection() === 'live' && peer !== uid;
  const thread = Query.equal('threadId', row.$id);
  const participant = Query.equal('userId', peer);
  const activity = useRows<Activity>('chat_activity', [thread, participant], live, thread);
  const latest = activity.data?.pages[0].rows[0];
  const [now, setNow] = useState(Date.now);
  const lastInput = useRef(0);

  useEffect(() => {
    if (!live) return;
    let pending = false;
    let lastSent = 0;
    let wasTyping = false;
    const tick = () => {
      const time = Date.now();
      setNow(time);
      const typing = time - lastInput.current < 4500;
      // Limit typing writes while keeping an idle conversation visible to the other participant.
      const interval = typing ? 4000 : 30000;
      const elapsed = time - lastSent;
      if (pending || elapsed < 3000 || (typing === wasTyping && elapsed < interval)) return;
      pending = true;
      wasTyping = typing;
      lastSent = time;
      void execute('chatActivity', { recordId: row.$id, kind, typing })
        .catch(() => { /* Expired activity disappears even when the network drops. */ })
        .finally(() => { pending = false; });
    };
    tick();
    const timer = setInterval(tick, 1000);
    return () => {
      clearInterval(timer);
      lastInput.current = 0;
    };
  }, [kind, live, row.$id]);

  const age = latest ? now - Date.parse(latest.$updatedAt) : Infinity;
  let peerStatus = '';
  if (live && latest && age >= -5000 && age < 45000) {
    peerStatus = latest.typing && age < 7000 ? 'Typing…' : 'Recently active in this chat';
  }
  return { peerStatus, typing: (active: boolean) => { lastInput.current = active ? Date.now() : 0; } };
}
