import * as Application from 'expo-application';
import { useState } from 'react';
import { Linking, Platform } from 'react-native';
import { Button, Card, Copy, Field, Subtitle, Title } from './ui';
import { Line, type SymbolName } from './elements';

const articles: [string, SymbolName, string, string][] = [
  ['About TownTap','storefront-outline','Local services and shopping','Browse registered businesses, request appointments, place orders and chat with sellers. Businesses decide whether to accept each request.'],
  ['Booking help','calendar-outline','How do I reserve a visit?', 'Choose a service, date and available time. Check the price and hold the time, then request the booking before the timer ends. Check Bookings for confirmation.'],
  ['Frequently asked questions','help-circle-outline','Where are my order and receipt?', 'Find your order under Bookings. The timeline contains status updates. Completion and receipt of cash are separate. A receipt is available after collection is recorded. For a missing order, check the account you used.'],
  ['Messages and alerts','chatbubbles-outline','How do I reach a business?', 'Open the booking or order, then use Messages. You can also find conversations in your inbox. Check Notifications in Profile for updates and device controls.'],
  ['Safety center','shield-checkmark-outline','Protect your account','Never send a password, email sign-in code, bank information or payment PIN to a provider. Report suspicious behavior from Support.'],
  ['Emergency assistance','call-outline','Get urgent help','TownTap support is not an emergency service. If you need urgent help, use your phone to contact local emergency services.'],
  ['Terms and conditions','document-text-outline','Development terms · review pending','Use accurate information and respect the agreed service, price and time. Requests require acceptance. Providers are responsible for their services and in-person payments. Public terms await owner review.'],
  ['Privacy policy','lock-closed-outline','Your data','Appwrite stores account, business, message, order and appointment information. Recipients see details needed for fulfillment. Location is shared for an active delivery when the assigned courier enables it. Address suggestions, when enabled, send your search to Geoapify. Map tiles are served by OpenFreeMap. When routing is configured, the active courier and destination coordinates are sent to the routing provider. The device can retain preferences, cart, search history and public catalog data. Use Profile to export data or contact support about deletion.'],
  ['Cancellation policy','calendar-clear-outline','When can I cancel?','Cancel a pending request for free. You can also cancel a confirmed appointment before its start time. Contact the business for an accepted product order. A proposal leaves the original appointment in place until changed.'],
  ['Delivery policy','bicycle-outline','Pickup and delivery','Check coverage before ordering. For eligible deliveries, an assigned partner can share location while the order is in transit. A route estimate depends on GPS and road data. Share a handoff code only after receiving your order. Report problems from the order.'],
  ['Returns','arrow-undo-outline','Request a return','Use Support to send a return request with the order reference and reason. Check My tickets for responses and arrange the return directly with the shop.'],
  ['Refund policy','cash-outline','Cash refunds','After a completed purchase with an acknowledged receipt, request a refund from its details. The seller records a decision. An approval does not transfer money. Arrange any cash return with the business.'],
  ['Community guidelines','people-outline','Respect the community','Post only genuine reviews. Avoid abuse, impersonation, spam and sharing private information. Include a relevant record ID when reporting a problem.'],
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
      {item[0] === 'Permissions' && Platform.OS !== 'web' && <Button label="Open device settings" onPress={() => void Linking.openSettings().catch(() => setFailure('Open your device settings manually.'))} />}
      {item[0] === 'App version' && <><Copy>{Application.nativeApplicationVersion ?? 'Web'} · {Application.nativeBuildVersion ?? 'Browser'}</Copy>
        <Button label="Check releases" onPress={() => launch('https://github.com/abhinav28birajdar/TownTap/releases')} /></>}
      {item[0] === 'Open-source licenses' && links.map(([name,url]) => <Button secondary key={name} label={name} onPress={() => launch(url)} />)}
      {failure ? <Copy>{failure}</Copy> : null}</Card></>;
}
