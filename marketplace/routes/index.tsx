import {LockGate,AccountGate,SocialButtons} from '../security';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useCallback, useEffect, useRef, useState } from 'react';
import {SupportEmail} from '../support-email';
import { ScrollView, Share, View } from 'react-native';
import type { Path } from '../account-path';
import { Choice } from '../elements';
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

function Authentication({ refresh, initialPath }: { refresh: () => Promise<void>; initialPath?: Path }) {
  const [mode, setMode] = useState<AuthMode>(initialPath ? 'register' : 'sign-in');
  const [path, choosePath] = useState<Path>(initialPath ?? 'Customer');
  const [confirm, setConfirm] = useState('');
  const [registerWithCode, setRegisterWithCode] = useState(!callbackUrl);
  const creating = mode==='register';
  const codeLogin = mode==='otp' || (creating && registerWithCode);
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
    if (codeLogin) {
      if (!otpId) {
        const token = await account.createEmailToken({ userId: ID.unique(), email: address });
        setClock(Date.now());
        setRetryAt(Date.now() + 60000);
        setOtpId(token.userId);
        return;
      }
      await account.createSession({ userId: otpId, secret: code.trim() });
    } else {
      if (creating) {
        await account.create({ userId: ID.unique(), email: address, password, name: name.trim() });
        setMode('sign-in');
      }
      await account.createEmailPasswordSession({ email: address, password });
    }
    if (creating) {
      try {
        const active = await account.get();
        if (active.email.toLowerCase() !== address) throw new Error('Account changed. Sign in again.');
        // Preferences are navigation hints, never permission grants.
        await account.updatePrefs({ prefs: { ...active.prefs, townTapStart: path } });
        if (!active.name && name.trim()) await account.updateName({name:name.trim()});
      } finally {
        await refresh();
      }
    } else await refresh();
  }, mode === 'recovery' ? 'If the account exists, a recovery link has been requested.' : '');
  const labels = { 'sign-in': 'Sign in', register: 'Create account', recovery: 'Send recovery link', otp: otpId ? 'Verify code' : 'Send email code' };
  return <Card>
    <Title>{otpId?'Check your inbox':creating?path+' account':mode==='otp'?'Sign in by email':mode==='recovery'?'Forgot password?':'Welcome back'}</Title>
    {mode==='otp'&&<Copy>Lost your password? Use an email code to regain access. Your second factor is still required if enabled.</Copy>}
    {creating && !otpId && <>
      <View style={styles.row}>{(['Customer','Business'] as const).map(item=>
        <Choice key={item} label={item} icon={item==='Business'?'storefront-outline':'bag-handle-outline'} selected={path===item} choose={()=>choosePath(item)}/>)}</View>
      <Copy>{path==='Business'?'Create an account, then submit your shop for approval. Staff and delivery partners can accept invitations here.':'Save favourite shops, order products and book local services.'}</Copy>
      <Field label="Name" value={name} onChangeText={setName} maxLength={128} autoComplete="name" />
    </>}
    {!otpId&&(creating||mode==='sign-in')&&<SocialButtons refresh={refresh} start={creating?path:undefined}/>}
    {otpId ? <><Copy>Enter the code sent to {email.trim()}.</Copy>
      <Field label="Email code" value={code} onChangeText={setCode} keyboardType="number-pad" autoComplete="one-time-code" />
    </> : <Field label="Email address" placeholder="you@example.com" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" autoComplete="email" />}
    {!codeLogin && mode!=='recovery' && <>
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete={creating ? 'new-password' : 'current-password'} />
      {creating && <><Field label="Confirm password" value={confirm} onChangeText={setConfirm} secureTextEntry autoComplete="new-password" />
        {!!confirm&&confirm!==password&&<Copy>Passwords do not match.</Copy>}</>}
    </>}
    {codeLogin && !otpId && <Copy>We’ll send a one-time code. If you already have an account, the code signs you in.</Copy>}
    {action.feedback}
    <Button label={action.busy ? 'Please wait…' : codeLogin?labels.otp:labels[mode]} disabled={action.busy || !email.trim() || (creating&&!name.trim()) || (codeLogin ? otpId ? !code.trim() : retryAt>clock : mode!=='recovery'&&(!password || (creating&&(password.length<8||confirm!==password))))} onPress={submit} />
    {codeLogin && retryAt > clock && <Copy>Resend available in {Math.ceil((retryAt - clock) / 1000)} s</Copy>}
    {otpId && <Button secondary label="Change email or request a new code" disabled={action.busy} onPress={() => { setOtpId(''); setCode(''); }} />}
    {creating && !otpId && <Button secondary disabled={action.busy} label={registerWithCode?'Use a password':'Use email code'} onPress={()=>setRegisterWithCode(!registerWithCode)}/>}
    <View style={styles.row}>
      {(['sign-in','register','otp','recovery'] as const).filter(item=>item!==mode && !(creating&&item==='otp') && (item!=='recovery'||(callbackUrl&&!creating))).map(item=>
        <Button key={item} secondary disabled={action.busy} label={item==='recovery'?'Forgot password':item==='otp'?'Use email code':labels[item]} onPress={()=>{setMode(item);setOtpId('');setCode('');setPassword('');setConfirm('');}}/>)}
    </View>
  </Card>;
}

function Verification({ refresh, logout,uid }: { uid:string; refresh: () => Promise<void>; logout: () => Promise<void> }) {
  const action = useAction();
  const [code,enter]=useState('');
  const [sent,mark]=useState(false);
  return <Card>
    <Title>Verify your email</Title>
    {sent&&<><Field label="Verification code" autoComplete="one-time-code" keyboardType="number-pad" maxLength={6} value={code} onChangeText={enter}/>
      <Button label="Verify code" disabled={code.length!==6||action.busy} onPress={()=>void action.run(async()=>{
        await account.updateEmailVerificationOTP({userId:uid,secret:code.trim()});await refresh();
      })}/></>}
    <Button label={sent?'Resend code':'Send verification code'} secondary={sent} disabled={action.busy} onPress={()=>void action.run(async()=>{await account.createEmailVerificationOTP({});enter('');mark(true);})}/>
    <Copy>{callbackUrl ? 'Open your email verification link, then refresh your account.' : 'If the verification code is unavailable, sign out and sign in by email code.'}</Copy>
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
  return <QueryClientProvider client={query}><CatalogCache /><RealtimeProvider refreshAccount={refreshAccount}><AccountGate uid={user.$id} logout={logout}><Marketplace user={user} logout={logout} /></AccountGate></RealtimeProvider></QueryClientProvider>;
}

function SecondFactor({ refresh, cancel }: { refresh: () => Promise<void>; cancel: () => Promise<void> }) {
  const action = useAction();
  const [challenge, setChallenge] = useState('');
  const [otp, setOtp] = useState('');
  return <Card>
    <Title>Verify your identity</Title>
    <Copy>Use a second factor already enrolled on this account.</Copy>
    {!challenge ? <>
      {([AuthenticationFactor.Totp, AuthenticationFactor.Email, AuthenticationFactor.Recoverycode] as const).map(factor =>
        <Button key={factor} label={factor === AuthenticationFactor.Totp ? 'Authenticator app' : factor===AuthenticationFactor.Recoverycode?'Recovery code':'Send email code'}
          disabled={action.busy} onPress={() => void action.run(async () => {
            const options = await account.listMFAFactors();
            if (!(factor===AuthenticationFactor.Recoverycode?options.recoveryCode:options[factor])) throw new Error('This factor is unavailable. Choose another option.');
            const challenge = await account.createMFAChallenge({ factor });
            setChallenge(challenge.$id);
          })} />)}
    </> : <>
      <Field label="Verification code" value={otp} onChangeText={setOtp} autoComplete="one-time-code" autoCapitalize="none" maxLength={128} />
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
    return <SafeAreaView style={canvas}><LockGate key={user.$id} uid={user.$id} logout={logout}><AccountSession user={user} logout={logout} refreshAccount={refreshAccount} /></LockGate></SafeAreaView>;
  }
  return <SafeAreaView style={canvas}>
    <ScrollView contentContainerStyle={styles.wrap} keyboardShouldPersistTaps="handled">
      {loading ? <Launch /> : challenge ? <SecondFactor refresh={refresh} cancel={logout} />
        : sessionError ? <Card><Title>Connection unavailable</Title><Copy>TownTap could not check your account.</Copy>
          <Button label="Retry" onPress={() => void refresh().catch(() => {})} />
          <Button secondary label="Browse saved catalog data" onPress={() => router.push('/explore')} /></Card>
        : ended ? <Card><Title>{ended === 'expired' ? 'Session expired' : 'Account suspended'}</Title>
          <Copy>{ended === 'expired' ? 'Sign in again to open your private records.' : 'Access to this account is restricted. Contact the operator to request a review.'}</Copy>
          {ended==='suspended'&&<>
            <Copy>Include the date access stopped in a private request to TownTap support. Never include passwords or codes.</Copy>
            <SupportEmail topic="Account review request"/>
            <Button secondary label="Prepare a review request" onPress={()=>void Share.share({message:'TownTap account review request\nPlease review my restricted account. I can verify ownership privately.\nRequest date · '+new Date().toLocaleDateString()}).catch(()=>{})}/>
          </>}
          <Button label="Return to sign in" onPress={() => { setEnded(undefined); router.setParams({ signin: '1' }); }} /></Card>
        : user ? <Verification uid={user.$id} refresh={refresh} logout={logout} />
        : <Welcome initialLogin={signin === '1'} auth={path=><Authentication initialPath={path} refresh={refresh} />} guest={() => router.push('/explore')} />}
    </ScrollView>
  </SafeAreaView>;
}
