import { useEffect, useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, Image, ScrollView, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { configured, connectCloud, restoreCloud } from './backend';
import { Button, Card, Copy, Field, styles, Title } from './ui';

export function ProjectGate({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(configured);
  const [busy, setBusy] = useState(!configured);
  const [endpoint, setEndpoint] = useState('');
  const [project, setProject] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!__DEV__ || configured) return;
    let active = true;
    void restoreCloud().then(() => {
      if (active) setReady(configured);
    }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, []);

  async function connect() {
    setBusy(true);
    setError('');
    try {
      await connectCloud(endpoint, project);
      setReady(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Connection failed. Try again.');
    } finally {
      setBusy(false);
    }
  }

  if (ready) return children;
  if (!__DEV__) return <SafeAreaView style={styles.main}><Text accessibilityRole="alert">This build is missing its TownTap connection settings. Install an updated build.</Text></SafeAreaView>;
  return <SafeAreaView style={styles.main}>
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <Card>
        <Image source={require('../assets/images/town-icon.png')} style={{ width: 60, height: 60, borderRadius: 16 }} accessibilityIgnoresInvertColors />
        <Title>Connect TownTap</Title>
        <Copy>Use the public settings for your permanent TownTap project. Setup is saved on this device.</Copy>
        <Field label="Appwrite Cloud endpoint" autoCapitalize="none" autoCorrect={false} keyboardType="url"
          placeholder="https://region.cloud.appwrite.io/v1" value={endpoint} onChangeText={setEndpoint} editable={!busy} />
        <Field label="Project ID" autoCapitalize="none" autoCorrect={false} maxLength={36}
          value={project} onChangeText={setProject} editable={!busy} />
        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {busy ? <ActivityIndicator accessibilityLabel="Checking project" /> :
          <Button label="Connect to marketplace" disabled={!endpoint.trim() || !project.trim()} onPress={() => void connect()} />}
      </Card>
    </ScrollView>
  </SafeAreaView>;
}
