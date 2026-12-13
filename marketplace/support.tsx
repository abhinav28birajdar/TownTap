import { useState } from 'react';
import type { Row } from './backend';
import { useRows } from './realtime';
import { Query } from './sdk';
import { Button, Card, Copy, Field, Rows, Subtitle, Title, useAction } from './ui';

type Ticket = Row & { subject: string; detail: string; status: 'open' | 'resolved'; response?: string };

function TicketDetail({ ticket, reviewing }: { ticket: Ticket; reviewing: boolean }) {
  const [response, setResponse] = useState('');
  const action = useAction();
  return <Card>
    <Subtitle>{ticket.subject}</Subtitle>
    <Copy>{ticket.status} · {new Date(ticket.$createdAt).toLocaleDateString()}</Copy>
    <Copy>{ticket.detail}</Copy>
    {ticket.response && <><Subtitle>Support response</Subtitle><Copy>{ticket.response}</Copy></>}
    {reviewing && ticket.status === 'open' && <>
      <Field label="Response to requester" value={response} onChangeText={setResponse} maxLength={1500} multiline />
      <Button label="Send response and resolve" disabled={action.busy || !response.trim()}
        onPress={() => void action.send('resolveSupportTicket', { ticketId: ticket.$id, response })} />
    </>}
    {action.feedback}
  </Card>;
}

export function Support({ uid, admin }: { uid: string; admin: boolean }) {
  const [reviewing, setReviewing] = useState(false);
  const [subject, setSubject] = useState('');
  const [detail, setDetail] = useState('');
  const action = useAction();
  const queue = admin && reviewing;
  const filter = queue ? Query.equal('status', 'open') : Query.equal('userId', uid);
  const tickets = useRows<Ticket>('support_tickets', [filter], true, filter);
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
      <Field label="Subject" value={subject} onChangeText={setSubject} maxLength={100} />
      <Field label="What happened?" value={detail} onChangeText={setDetail} maxLength={1500} multiline />
      <Button label="Submit ticket" disabled={action.busy || !subject.trim() || !detail.trim()} onPress={() => void submit()} />
      {action.feedback}
    </Card>}
    <Subtitle>{queue ? 'Open tickets' : 'My tickets'}</Subtitle>
    <Rows query={tickets} empty={queue ? 'No tickets awaiting a response.' : 'You have no support tickets.'}
      render={ticket => <TicketDetail ticket={ticket} reviewing={queue} />} />
  </>;
}
