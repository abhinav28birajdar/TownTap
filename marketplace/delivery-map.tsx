import { Camera, Map, Marker, type CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useRef } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors } from './ui';

const styleUrl = process.env.EXPO_PUBLIC_OPENFREEMAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/liberty';

export default function DeliveryMap({ longitude, latitude }: { longitude: number; latitude: number }) {
  const camera = useRef<CameraRef>(null);
  useEffect(() => {
    camera.current?.easeTo({ center: [longitude, latitude], duration: 600 });
  }, [longitude, latitude]);
  return <Map style={styles.map} mapStyle={styleUrl}>
    <Camera ref={camera} initialViewState={{ center: [longitude, latitude], zoom: 15 }} />
    <Marker lngLat={[longitude, latitude]}><View accessible accessibilityLabel="Latest delivery position" style={styles.marker} /></Marker>
  </Map>;
}

const styles = StyleSheet.create({
  map: { width: '100%', height: 240, borderRadius: 10 },
  marker: { height: 18, width: 18, backgroundColor: colors.blue, borderColor: colors.white, borderWidth: 3, borderRadius: 9 },
});
