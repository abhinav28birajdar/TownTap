import { useEffect, useRef, useState } from 'react';
import { Photos } from './media';
import type { Row } from './backend';
import { useRow, useRows } from './realtime';
import { Query } from './sdk';
import { Button, Card, Copy, Field, Rows, Subtitle, Title, useAction } from './ui';

type Ticket = Row & { subject: string; detail: string; status: 'open' | 'resolved'; response?: string };

function Replies({ticket}:{ticket: Ticket}) {
  const [body,set]=useState('');
  const filter=Query.equal('ticketId',ticket.$id);
  const rows=useRows<Row & {authorId:string;operator:boolean;body:string}>('ticket_replies',[filter],true,filter);
  const a=useAction();
  return <><Rows query={rows} empty="No replies yet." render={row=><Card><Subtitle>{row.operator?'Support':'Requester'}</Subtitle>
    <Copy>{new Date(row.$createdAt).toLocaleString()}</Copy><Copy>{row.body}</Copy></Card>}/>
    {ticket.status==='open'&&<><Field label="Follow up" multiline value={body} onChangeText={set} maxLength={1500}/>
      <Button label="Send reply" disabled={a.busy||!body.trim()} onPress={()=>void a.send('ticketReply',{ticketId:ticket.$id,body}).then(ok=>{if(ok)set('');})}/>{a.feedback}</>}</>;
}
function TicketDetail({ ticket, reviewing, openOnMount = false }: { ticket: Ticket; reviewing: boolean; openOnMount?: boolean }) {
  const [show,toggle]=useState(openOnMount);
  const [response, setResponse] = useState('');
  const action = useAction();
  useEffect(() => { if (openOnMount) toggle(true); }, [openOnMount]);
  return <Card>
    <Subtitle>{ticket.subject}</Subtitle>
    <Copy>{ticket.status} · {new Date(ticket.$createdAt).toLocaleDateString()}</Copy>
    <Copy>{ticket.detail}</Copy>
    {!reviewing&&<Photos label="Attach screenshots or evidence" kind="ticket" recordId={ticket.$id} change={ticket.status==='open'}/>}
    <Button secondary label={show?'Hide replies':'Ticket conversation'} onPress={()=>toggle(!show)}/>
    {show && <Replies ticket={ticket}/>}
    {ticket.response && <><Subtitle>Support response</Subtitle><Copy>{ticket.response}</Copy></>}
    {reviewing && ticket.status === 'open' && <>
      <Field label="Response to requester" value={response} onChangeText={setResponse} maxLength={1500} multiline />
      <Button label="Send response and resolve" disabled={action.busy || !response.trim()}
        onPress={() => void action.send('resolveSupportTicket', { ticketId: ticket.$id, response })} />
    </>}
    {action.feedback}
  </Card>;
}

export function Support({ uid, admin, selectedTicketId, onSelectedTicketFailure }: {
  uid: string; admin: boolean; selectedTicketId?: string; onSelectedTicketFailure?: () => void;
}) {
  const [reviewing, setReviewing] = useState(false);
  const [subject, setSubject] = useState('');
  const [detail, setDetail] = useState('');
  const action = useAction();
  const queue = admin && reviewing;
  const filter = queue ? Query.equal('status', 'open') : Query.equal('userId', uid);
  const tickets = useRows<Ticket>('support_tickets', [filter], true, filter);
  const selectedTicket = useRow<Ticket>('support_tickets', selectedTicketId ?? '', Boolean(selectedTicketId) && !queue);
  const ticketFailure = useRef(onSelectedTicketFailure);
  ticketFailure.current = onSelectedTicketFailure;
  useEffect(() => {
    if (selectedTicketId && !queue && (selectedTicket.isError || selectedTicket.data === null)) {
      ticketFailure.current?.();
    }
  }, [queue, selectedTicket.data, selectedTicket.isError, selectedTicketId]);
  const visibleTickets = tickets.data && selectedTicketId ? {
    ...tickets,
    data: { ...tickets.data, pages: tickets.data.pages.map(page => ({
      ...page, rows: page.rows.filter(ticket => ticket.$id !== selectedTicketId),
    })) },
  } : tickets;
  async function submit() {
    if (await action.send('openSupportTicket', { subject, detail }, 'Ticket submitted.')) {
      setSubject('');
      setDetail('');
    }
  }
  return <>
    <Title>Support</Title>
    {admin && <Button secondary label={queue ? 'View my tickets' : 'Review open tickets'} onPress={() => setReviewing(!queue)} />}
    {!queue && <Card>
      <Subtitle>Contact TownTap</Subtitle>
      {['Booking dispute','Return request','Report a bug','Delivery issue','Suggest a category','Feedback'].map(s=><Button key={s} secondary={subject!==s} label={s} onPress={()=>setSubject(s)}/>)}
      <Field label="Subject" value={subject} onChangeText={setSubject} maxLength={100} />
      <Field label="What happened?" value={detail} onChangeText={setDetail} maxLength={1500} multiline />
      <Button label="Submit ticket" disabled={action.busy || !subject.trim() || !detail.trim()} onPress={() => void submit()} />
      {action.feedback}
    </Card>}
    <Subtitle>{queue ? 'Open tickets' : 'My tickets'}</Subtitle>
    {selectedTicketId && selectedTicket.data && <TicketDetail ticket={selectedTicket.data} reviewing={queue} openOnMount />}
    {selectedTicketId && selectedTicket.isLoading && <Copy>Loading selected support ticket…</Copy>}
    {selectedTicketId && selectedTicket.isError && <><Copy>{selectedTicket.error.message}</Copy>
      <Button label="Retry opening support ticket" onPress={() => void selectedTicket.refetch()} /></>}
    {selectedTicketId && selectedTicket.data === null && <Copy>This support ticket is unavailable to this account.</Copy>}
    <Rows query={visibleTickets} empty={queue ? 'No tickets awaiting a response.' : 'You have no support tickets.'}
      render={ticket => <TicketDetail ticket={ticket} reviewing={queue} />} />
  </>;
}
