import {SupportEmail} from './support-email';
import inventory from './third-party.json';
import * as Application from 'expo-application';
import { useState } from 'react';
import { Linking, Platform, Share } from 'react-native';
import { Button, Card, Copy, Field, Subtitle, Title } from './ui';
import { Line, type SymbolName } from './elements';

const articles: [string, SymbolName, string, string][] = [
  ['About TownTap','storefront-outline','Local services and shopping','Browse registered businesses, request appointments, place orders and chat with sellers. Businesses decide whether to accept each request.'],
  ['Booking help','calendar-outline','How do I reserve a visit?', 'Choose a service, date and available time. Check the price and hold the time, then request the booking before the timer ends. Check Bookings for confirmation.'],
  ['Frequently asked questions','help-circle-outline','Where are my order and receipt?', 'Find your order under Bookings. The timeline contains status updates. Completion and receipt of cash are separate. A receipt is available after collection is recorded. For a missing order, check the account you used.'],
  ['Messages and alerts','chatbubbles-outline','How do I reach a business?', 'Open the booking or order, then use Messages. You can also find conversations in your inbox. Check Notifications in Profile for updates and device controls.'],
  ['Safety center','shield-checkmark-outline','Protect your account','Never send a password, email sign-in code, bank information or payment PIN to a provider. Report suspicious behavior from Support.'],
  ['Emergency assistance','call-outline','Get urgent help','TownTap support is not an emergency service. If you need urgent help, use your phone to contact local emergency services.'],
  ['Terms and conditions','document-text-outline','Development terms · review pending','Use accurate information and respect the agreed service, price and time. Check shop details, payment and service requirements before confirmation. Requests require acceptance. Sellers set prices, availability and policies. Check the business and the itemized statement before agreeing. A hold expires if you leave checkout. Card checkout, where offered, confirms a reserved appointment only after the server verifies payment. Public terms await owner review.'],
  ['Privacy policy','lock-closed-outline','Your data','When you enable push notifications, Expo and the device notification provider process a delivery token. A card payment uses Stripe. TownTap keeps the payment reference, amount and refund history. Appwrite stores account, business, message, order and appointment information. Recipients see details needed for fulfillment. Location is shared for an active delivery when the assigned courier enables it. Address suggestions, when enabled, send your search to Geoapify. Map tiles are served by OpenFreeMap. When routing is configured, the active courier and destination coordinates are sent to the routing provider. The device can retain preferences, cart, search history and public catalog data. Product and service reviews and chosen review images are public. Delivery feedback is private to the participants. Courier evidence is shared with the shop owner. A professional may share a pin during the home visit. Biometric verification uses the device. TownTap does not receive the fingerprint or face template. Use Profile to export records, pause access or request a deletion review. Financial and dispute records may require separate review.'],
  ['Cancellation policy','calendar-clear-outline','When can I cancel?','You may cancel a pending request before acceptance. Cancelling a pending delivery releases its reserved window. You can also cancel a confirmed appointment before its start time. Contact the business for an accepted product order. A proposal leaves the original appointment in place until changed. End any open card checkout before cancelling. For a paid cancellation, check the refund section separately and contact Support if the seller cannot resolve it.'],
  ['Delivery policy','bicycle-outline','Pickup and delivery','Check coverage before ordering. Review the fee, address pin and selected time before submitting. If a delivery fails, the courier returns the goods to the shop for confirmation. For eligible deliveries, an assigned partner can share location while the order is in transit. A route estimate depends on GPS and road data. Share a handoff code only after receiving your order. Report problems from the order. If you miss the delivery, check the return status and contact the shop before arranging a second attempt.'],
  ['Returns','arrow-undo-outline','Request a return','Open a completed order, request a return and describe the issue. The seller can approve or decline and provide instructions. The shop records receipt separately. If the return controls are unavailable, send Support your order reference and reason.'],
  ['Refund policy','cash-outline','Cash and card refunds','For a card booking, open the completed or cancelled visit and explain the issue. The owner can approve all or part of the balance. Check the returned amount on the receipt. Contact Support with the booking reference if the bank balance differs. For cash, after a completed purchase with an acknowledged receipt, request a refund from its details. The seller records a decision. An approval does not transfer money. The seller records repayment and the customer confirms only after receiving cash. Contact Support if the amount or status is wrong.'],
  ['Community guidelines','people-outline','Respect the community','Post only genuine reviews. Avoid abuse, impersonation, spam and sharing private information. Block unwanted contact from a purchase conversation. Report concerns privately through Support with a relevant record ID. Keep identity documents and personal addresses out of public photos. For a disputed review, send Support the reference, a description and the change requested. Track replies in the original ticket.'],
  ['Permissions','options-outline','Device access','Nearby search uses foreground location. A courier may separately opt in to background access during a delivery. You can stop sharing from the active order or change OS permissions.'],
  ['App version','phone-portrait-outline','TownTap','Check the official repository for release notes and supported devices. Verify the signing identity before installing any update.'],
  ['Open-source licenses','code-slash-outline','Libraries and attribution','TownTap uses React Native, Expo, MapLibre and the Appwrite SDK. Map data © OpenStreetMap contributors. Map tiles by OpenFreeMap and OpenMapTiles.'],
];
const links = [
  ['React Native','https://github.com/facebook/react-native/blob/main/LICENSE'],
  ['Expo','https://github.com/expo/expo/blob/main/LICENSE'],
  ['MapLibre','https://github.com/maplibre/maplibre-react-native/blob/main/LICENSE.md'],
  ['Appwrite','https://github.com/appwrite/sdk-for-react-native'],
  ['OpenStreetMap','https://www.openstreetmap.org/copyright'],
];
function Licences(){
  const [term,change]=useState('');
  const [count,limit]=useState(12);
  const [chosen,pick]=useState('');
  const entries=inventory.filter(item=>(item.name+' '+item.license).toLowerCase().includes(term.trim().toLowerCase()));
  return <>
    <Subtitle>{inventory.length} production dependencies</Subtitle>
    <Field label="Find a package or license" value={term} onChangeText={s=>{change(s);limit(12)}}/>
    {entries.slice(0,count).map(item=>{
      const key=item.name+'@'+item.version;
      return <Card key={key}><Button secondary label={key+' · '+item.license} onPress={()=>pick(key===chosen?'':key)}/>
        {chosen===key&&<><Copy>{item.notices||'See the published package for license details.'}</Copy>
          <Button secondary label="Published package" onPress={()=>void Linking.openURL('https://www.npmjs.com/package/'+item.name+'/v/'+item.version).catch(()=>{})}/></>}
      </Card>;
    })}
    {entries.length>count&&<Button label="More packages" onPress={()=>limit(count+20)}/>}
  </>;
}

export function Library({ back }: { back: () => void }) {
  const [index, select] = useState(-1);
  const [search, setSearch] = useState('');
  const [failure, setFailure] = useState('');
  const item = articles[index];
  const launch = (url: string) => void Linking.openURL(url).catch(() => setFailure('Could not open this link.'));
  if (!item) return <>
    <Button label="Back" secondary onPress={back} /><Title>Help center</Title>
    <Field label="Find an answer" value={search} onChangeText={setSearch} />
    {!articles.some(a => a.join(' ').toLowerCase().includes(search.trim().toLowerCase())) && <Copy>No results. Try a different search.</Copy>}
    {articles.map(([name, icon],i) => articles[i].join(' ').toLowerCase().includes(search.trim().toLowerCase()) ?
      <Line key={name} label={name} icon={icon} onPress={() => { select(i); setFailure(''); }} /> : null)}
  </>;
  return <><Button secondary label="Help center" onPress={() => select(-1)} />
    <Card><Title>{item[0]}</Title><Subtitle>{item[2]}</Subtitle><Copy>{item[3]}</Copy>
      {index>=6&&index<=12&&<>
        <Copy>Policy draft · revision 23 · operator review pending</Copy>
        <SupportEmail topic={item[0]}/>
        <Button label="Share this policy" secondary onPress={()=>void Share.share({message:['TownTap · '+item[0],'Draft 23',item[3]].join('\n')}).catch(()=>setFailure('Sharing unavailable.'))}/>
      </>}
      {item[0] === 'Permissions' && Platform.OS !== 'web' && <Button label="Open device settings" onPress={() => void Linking.openSettings().catch(() => setFailure('Open your device settings manually.'))} />}
      {item[0] === 'App version' && <><Copy>{Application.nativeApplicationVersion ?? 'Web'} · {Application.nativeBuildVersion ?? 'Browser'}</Copy>
        <Button label="Check releases" onPress={() => launch('https://github.com/abhinav28birajdar/TownTap/releases')} /></>}
      {item[0] === 'Open-source licenses' && <Licences/>}
      {item[0] === 'Open-source licenses' && links.map(([name,url]) => <Button secondary key={name} label={name} onPress={() => launch(url)} />)}
      {failure ? <Copy>{failure}</Copy> : null}</Card></>;
}
