import * as Linking from 'expo-linking';
import { Button, useAction } from './ui';

export default function DeliveryMap({ longitude, latitude }: { longitude: number; latitude: number }) {
  const action = useAction();
  const site = `https://www.openstreetmap.org/?mlat=${latitude}&mlon=${longitude}#map=17/${latitude}/${longitude}`;
  return <>
    <Button label="View location on OpenStreetMap" secondary onPress={() => void action.run(() => Linking.openURL(site))} disabled={action.busy} />
    {action.feedback}
  </>;
}
