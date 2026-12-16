import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import { useState } from 'react';
import { View } from 'react-native';
import type { Business } from './backend';
import { Button, Card, colors, Copy, Subtitle } from './ui';

export default function ExploreMap({ rows, open }: { rows: Business[]; open: (row: Business) => void }) {
  const [focus, setFocus] = useState('');
  const pins = rows.filter(row => row.longitude != null && row.latitude != null).slice(0, 50);
  const active = pins.find(row => row.$id === focus) ?? pins[0];
  if (!active) return <Copy>No map pins in these results. Browse the list or change your filters.</Copy>;
  return <Card>
    <Map style={{ width: '100%', height: 300 }} mapStyle={process.env.EXPO_PUBLIC_OPENFREEMAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/liberty'}>
      <Camera initialViewState={{ zoom: 11, center: [active.longitude!, active.latitude!] }} />
      {pins.map(row => <Marker key={row.$id} id={row.$id} lngLat={[row.longitude!, row.latitude!]} onPress={() => setFocus(row.$id)}>
        <View accessible accessibilityLabel={row.name} style={{ height: 30, width: 30, borderRadius: 15, borderWidth: 3, borderColor: '#fff',
          backgroundColor: row.$id === active.$id ? colors.primary : colors.navy }} />
      </Marker>)}
    </Map>
    <Copy>OpenFreeMap · OpenMapTiles · © OpenStreetMap contributors</Copy>
    <Subtitle>{active.name}</Subtitle>
    <Copy>{active.description}</Copy>
    <Button label="View business" onPress={() => open(active)} />
    <Copy>Showing {pins.length} mapped results from the current list.</Copy>
  </Card>;
}
