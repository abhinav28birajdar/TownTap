import { useState } from 'react';
import type { Business } from './backend';
import DeliveryMap from './delivery-map.web';
import { Choice, Strip } from './elements';
import { Button, Card, Copy } from './ui';

export default function ExploreMap({ rows, open }: { rows: Business[]; open: (row: Business) => void }) {
  const [focus, setFocus] = useState('');
  const pins = rows.filter((row) => row.latitude != null && row.longitude != null);
  const current = pins.find((row) => row.$id === focus) ?? pins[0];
  if (!current) return <Copy>No map pins in these results. Browse the list or change your filters.</Copy>;
  return (
    <Card>
      <Strip>
        {pins.map((row) => (
          <Choice
            key={row.$id}
            selected={current === row}
            label={row.name}
            icon="location-outline"
            choose={() => setFocus(row.$id)}
          />
        ))}
      </Strip>
      <DeliveryMap latitude={current.latitude!} longitude={current.longitude!} />
      <Button label="View business" onPress={() => open(current)} />
    </Card>
  );
}
