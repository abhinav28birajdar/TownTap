import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { account, configured } from '../backend';
import { Button, Card, Copy, Field, styles, useCanvas, Title, useAction } from '../ui';

export default function AccountCallback() {
  const { userId, secret, flow } = useLocalSearchParams<{ userId: string; secret: string; flow?: string }>();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [done, setDone] = useState(false);
  const action = useAction();
  const verify = flow === 'verify';
  const valid = configured && (verify || flow === 'recover') && typeof userId === 'string' && !!userId.trim() && typeof secret === 'string' && !!secret.trim();
  const canvas = useCanvas();
  return <SafeAreaView style={canvas}>
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      <Card>
        <Title>{verify ? 'Verify email' : 'Reset password'}</Title>
        {!valid ? <Copy>This account link is incomplete. Request a new one from TownTap.</Copy>
          : !done && <>
            {!verify && <>
              <Field label="New password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
              <Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" />
            </>}
            <Button label={verify ? 'Verify email' : 'Save password'} disabled={action.busy || (!verify && (password.length < 8 || confirm !== password))} onPress={() => void action.run(async () => {
              if (verify) await account.updateVerification({ userId, secret });
              else await account.updateRecovery({ userId, secret, password });
              setDone(true);
            }, verify ? 'Email verified.' : 'Password updated.')} />
          </>}
        {action.feedback}
        <Button secondary label="Return to TownTap" disabled={action.busy} onPress={() => router.replace('/')} />
      </Card>
    </ScrollView>
  </SafeAreaView>;
}
