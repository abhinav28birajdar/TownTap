import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { Launch, Welcome } from '../welcome';
import { router, useLocalSearchParams } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { Models } from 'react-native-appwrite';
import { account, callbackUrl, configured, execute } from '../backend';
import { stopBackgroundSharing } from '../delivery-task';
import { disablePush } from '../push';
import { CatalogCache } from '../catalog-cache';
import { AuthenticationFactor, ID } from '../sdk';
import { Marketplace } from '../workspace';
import { RealtimeProvider } from '../realtime';
import { Button, Card, Copy, Field, useCanvas, styles, Title, useAction } from '../ui';

type User = Models.User<Models.Preferences>;
type AuthMode = 'sign-in' | 'register' | 'recovery' | 'otp';

function Authentication({ refresh }: { refresh: () => Promise<void> }) {
  const [mode, setMode] = useState<AuthMode>('otp');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [retryAt, setRetryAt] = useState(0);
  const [clock, setClock] = useState(Date.now);
  useEffect(() => {
    if (!retryAt) return;
    const timer = setInterval(() => {
      setClock(Date.now());
      if (Date.now() >= retryAt) setRetryAt(0);
    }, 1000);
    return () => clearInterval(timer);
  }, [retryAt]);
  const [otpId, setOtpId] = useState('');
  const [code, setCode] = useState('');
  const action = useAction();
  const submit = () => void action.run(async () => {
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) throw new Error('Enter a valid email address.');
    if (mode === 'recovery') {
      if (!callbackUrl) throw new Error('Set the TownTap account callback URL to enable email recovery.');
      try {
        const recovery = new URL(callbackUrl);
        recovery.searchParams.set('flow', 'recover');
        await account.createRecovery({ email: address, url: recovery.toString() });
      } catch (error) {
        if ((error as { code?: number }).code !== 404) throw error;
      }
      return;
    }
    if (mode === 'otp') {
      if (!otpId) {
        const token = await account.createEmailToken({ userId: ID.unique(), email: address });
        setClock(Date.now());
        setRetryAt(Date.now() + 60000);
        setOtpId(token.userId);
        return;
      }
      await account.createSession({ userId: otpId, secret: code.trim() });
    } else {
      if (mode === 'register') await account.create({ userId: ID.unique(), email: address, password, name: name.trim() });
      await account.createEmailPasswordSession({ email: address, password });
    }
    await refresh();
  }, mode === 'recovery' ? 'If the account exists, a recovery link has been requested.' : '');
  const labels = { 'sign-in': 'Sign in', register: 'Create account', recovery: 'Send recovery link', otp: otpId ? 'Verify code' : 'Send email code' };
  return <Card>
    <Title>{mode === 'otp' ? (otpId ? 'Check your inbox' : 'Welcome to TownTap') : labels[mode]}</Title>
    {mode === 'otp' && <Copy>{otpId ? `Enter the code sent to ${email.trim()}.` : 'Sign in or create an account with your email.'}</Copy>}
    {mode === 'register' && <Field label="Name" value={name} onChangeText={setName} autoComplete="name" />}
    {!otpId && <Field label="Email address" placeholder="you@example.com" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />}
    {(mode === 'sign-in' || mode === 'register') && <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={mode === 'register' ? 'new-password' : 'current-password'} />}
    {mode === 'otp' && otpId && <Field label="Email code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" />}
    {action.feedback}
    <Button label={action.busy ? 'Please wait…' : labels[mode]} disabled={action.busy || (mode === 'otp' && !otpId && retryAt > clock) || !email.trim() || Boolean(otpId && !code.trim())} onPress={submit} />
    {mode === 'otp' && !otpId && retryAt > clock && <Copy>Resend available in {Math.ceil((retryAt - clock) / 1000)} s</Copy>}
    {otpId && <Button secondary label="Change email or request a new code" disabled={action.busy} onPress={() => { setOtpId(''); setCode(''); }} />}
    <View style={styles.row}>
      {(['sign-in', 'register', 'otp', 'recovery'] as const).filter(item => item !== mode && (callbackUrl || item === 'otp' || item === 'sign-in')).map(item =>
        <Button key={item} secondary disabled={action.busy} label={item === 'recovery' ? 'Forgot password' : item === 'otp' ? 'Use email code' : item === 'sign-in' ? 'Use a password' : labels[item]} onPress={() => { setMode(item); setOtpId(''); setCode(''); setPassword(''); }} />)}
    </View>
  </Card>;
}

function Verification({ refresh, logout }: { refresh: () => Promise<void>; logout: () => Promise<void> }) {
  const action = useAction();
  return <Card>
    <Title>Verify your email</Title>
    <Copy>{callbackUrl ? 'Open your email verification link, then refresh your account.' : 'Sign out and use an email code to verify this address.'}</Copy>
    {callbackUrl && <Button label="Send verification email" disabled={action.busy} onPress={() => void action.run(async () => {
      if (!callbackUrl) throw new Error('Set the TownTap account callback URL to enable email verification.');
      const url = new URL(callbackUrl);
      url.searchParams.set('flow', 'verify');
      await account.createVerification({ url: url.toString() });
    }, 'Verification email requested.')} />}
    <Button label="Refresh account" secondary disabled={action.busy} onPress={() => void action.run(refresh)} />
    <Button label="Sign out" secondary disabled={action.busy} onPress={() => void action.run(logout)} />
    {action.feedback}
  </Card>;
}

function AccountSession({ user, logout, refreshAccount }: { user: User; refreshAccount: () => Promise<void>; logout: (all?: boolean) => Promise<void> }) {
  const [query] = useState(() => new QueryClient({ defaultOptions: { queries: { staleTime: 10000, retry: 1 } } }));
  useEffect(() => () => query.clear(), [query]);
  return <QueryClientProvider client={query}><CatalogCache /><RealtimeProvider refreshAccount={refreshAccount}><Marketplace user={user} logout={logout} /></RealtimeProvider></QueryClientProvider>;
}

function SecondFactor({ refresh, cancel }: { refresh: () => Promise<void>; cancel: () => Promise<void> }) {
  const action = useAction();
  const [challenge, setChallenge] = useState('');
  const [otp, setOtp] = useState('');
  return <Card>
    <Title>Verify your identity</Title>
    <Copy>Use a second factor already enrolled on this account.</Copy>
    {!challenge ? <>
      {([AuthenticationFactor.Totp, AuthenticationFactor.Email] as const).map(factor =>
        <Button key={factor} label={factor === AuthenticationFactor.Totp ? 'Authenticator app' : 'Send email code'}
          disabled={action.busy} onPress={() => void action.run(async () => {
            const options = await account.listMFAFactors();
            if (!options[factor]) throw new Error('This factor is unavailable. Choose another option.');
            const challenge = await account.createMFAChallenge({ factor });
            setChallenge(challenge.$id);
          })} />)}
    </> : <>
      <Field label="Verification code" value={otp} onChangeText={setOtp} autoComplete="one-time-code" keyboardType="number-pad" maxLength={10} />
      <Button label="Verify code" disabled={action.busy || !otp.trim()} onPress={() => void action.run(async () => {
        await account.updateMFAChallenge({ challengeId: challenge, otp: otp.trim() });
        setOtp('');
        await refresh();
      })} />
      <Button label="Choose another method" secondary onPress={() => { setOtp(''); setChallenge(''); }} />
    </>}
    <Button label="Sign out" secondary disabled={action.busy} onPress={() => void action.run(cancel)} />
    {action.feedback}
  </Card>;
}

export default function Home() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(configured);
  const [sessionError, setSessionError] = useState(false);
  const [challenge, setChallenge] = useState(false);
  const { signin } = useLocalSearchParams<{ signin?: string }>();
  const [ended, setEnded] = useState<'expired' | 'suspended'>();
  const hadSession = useRef(false);
  const sessionRevision = useRef(0);
  const refresh = useCallback(async (quiet = false) => {
    const revision = ++sessionRevision.current;
    try {
      const current = await account.get();
      if (revision !== sessionRevision.current) return;
      if (!current.status) void stopBackgroundSharing().catch(() => {});
      setEnded(current.status ? undefined : 'suspended');
      hadSession.current = current.status;
      setUser(current.status ? current : null);
      setChallenge(false);
      setSessionError(false);
    } catch (cause) {
      if (revision !== sessionRevision.current) return;
      if ((cause as { type?: string }).type === 'user_more_factors_required') {
        void stopBackgroundSharing().catch(() => {});
        setUser(null);
        setChallenge(true);
        setSessionError(false);
      } else if ((cause as { code?: number }).code === 401 || (cause as { type?: string }).type === 'user_blocked') {
        if ((cause as { type?: string }).type === 'user_blocked') setEnded('suspended');
        else if (hadSession.current) setEnded('expired');
        hadSession.current = false;
        setChallenge(false);
        void stopBackgroundSharing().catch(() => {});
        setUser(null);
        setSessionError(false);
      } else if (!quiet) {
        setSessionError(true);
        throw cause;
      }
    } finally {
      if (revision === sessionRevision.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (configured) void refresh().catch(() => {});
  }, [refresh]);
  const refreshAccount = useCallback(() => refresh(true), [refresh]);
  const logout = async (all = false) => {
    try {
      if (all && user?.emailVerification) await execute('disableAllPush');
      await disablePush();
      if (all) await account.deleteSessions();
      else await account.deleteSession({ sessionId: 'current' });
    } catch (cause) {
      if ((cause as { code?: number }).code !== 401) throw cause;
    }
    try {
      await stopBackgroundSharing();
    } finally {
      sessionRevision.current++;
      hadSession.current = false;
      setEnded(undefined);
      setChallenge(false);
      setUser(null);
    }
  };
  const canvas = useCanvas();
  if (!loading && !challenge && !sessionError && user?.emailVerification) {
    return <SafeAreaView style={canvas}><AccountSession key={user.$id} user={user} logout={logout} refreshAccount={refreshAccount} /></SafeAreaView>;
  }
  return <SafeAreaView style={canvas}>
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      {loading ? <Launch /> : challenge ? <SecondFactor refresh={refresh} cancel={logout} />
        : sessionError ? <Card><Title>Connection unavailable</Title><Copy>TownTap could not check your account.</Copy>
          <Button label="Retry" onPress={() => void refresh().catch(() => {})} />
          <Button secondary label="Browse saved catalog data" onPress={() => router.push('/explore')} /></Card>
        : ended ? <Card><Title>{ended === 'expired' ? 'Session expired' : 'Account suspended'}</Title>
          <Copy>{ended === 'expired' ? 'Sign in again to open your private records.' : 'Access to this account is restricted. Contact the operator to request a review.'}</Copy>
          <Button label="Return to sign in" onPress={() => { setEnded(undefined); router.setParams({ signin: '1' }); }} /></Card>
        : user ? <Verification refresh={refresh} logout={logout} />
        : <Welcome initialLogin={signin === '1'} auth={<Authentication refresh={refresh} />} guest={() => router.push('/explore')} />}
    </ScrollView>
  </SafeAreaView>;
}
