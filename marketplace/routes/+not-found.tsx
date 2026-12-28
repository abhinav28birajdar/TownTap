import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, Copy, Title, useCanvas } from '../ui';

export default function Missing() {
  const canvas = useCanvas();
  return <SafeAreaView style={[canvas, { padding: 22, justifyContent: 'center' }]}>
    <Card><Title>Page not found</Title><Copy>This link may be old or incomplete.</Copy>
      <Button label="Return to TownTap" onPress={() => router.replace('/')} /></Card>
  </SafeAreaView>;
}
