import { Camera, Map, Marker, type CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useRef } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors } from './ui';

const styleUrl = process.env.EXPO_PUBLIC_OPENFREEMAP_STYLE_URL || 'https://tiles.openfreemap.org/styles/liberty';

export default function DeliveryMap({ longitude, latitude, select }: { longitude: number; latitude: number; select?: (position: number[]) => void }) {
  const camera = useRef<CameraRef>(null);
  useEffect(() => {
    camera.current?.easeTo({ center: [longitude, latitude], duration: 600 });
  }, [longitude, latitude]);
  return <View><Map onPress={select ? event => select([...event.nativeEvent.lngLat]) : undefined} style={styles.map} mapStyle={styleUrl}>
    <Camera ref={camera} initialViewState={{ center: [longitude, latitude], zoom: 15 }} />
    <Marker lngLat={[longitude, latitude]}><View accessible accessibilityLabel="Map location" style={styles.marker} /></Marker>
  </Map><Text style={{ backgroundColor: colors.white, color: colors.ink }}>OpenFreeMap · OpenMapTiles · © OpenStreetMap contributors</Text></View>;
}

const styles = StyleSheet.create({
  map: { width: '100%', height: 240, borderRadius: 10 },
  marker: { height: 18, width: 18, backgroundColor: colors.blue, borderColor: colors.white, borderWidth: 3, borderRadius: 9 },
});
