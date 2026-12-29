import { Ionicons } from '@expo/vector-icons';
import { ProgressDots, Skeleton } from './motion';
import { passwordScore } from './account-path';
import { usePalette } from './elements';
import { usePreferences } from './preferences';
import { useQueryClient } from '@tanstack/react-query';
import * as Crypto from 'expo-crypto';
import { useRef, useState, type PropsWithChildren } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';
import { execute, type Row } from './backend';
import { useConnection } from './realtime';

export const colors = { primary: '#4054D7', pressed: '#1447AA', light: '#76A3F1', accent: '#18A78D', blue: '#275CB5', navy: '#162845', ink: '#131D39', gray: '#53617A', background: '#F5F7FC', border: '#DFE6F6', white: '#FFFFFF', danger: '#A62032', success: '#178363', warning: '#B7620C', error: '#B52236', info: '#3B82F6' };
const night = { backgroundColor: '#101628' };
const darkText = { color: '#F9FAFF' };
const darkCard = { backgroundColor: '#1A233A', borderColor: '#354362' };
export function useCanvas() {
  const { dark } = usePreferences();
  return [styles.main, dark && night];
}
export function DisplaySettings({ expanded = false }: {expanded?:boolean} = {}) {
  const { theme, language, save } = usePreferences();
  const [open, setOpen] = useState(expanded);
  return <>
    <Button secondary label={open ? 'Back' : 'Language and theme'} onPress={() => setOpen(!open)} />
    {open && <Card>
      <View style={styles.row}>{(['en', 'hi', 'mr'] as const).map((lang, i) =>
        <Button key={lang} label={['English', 'हिन्दी', 'मराठी'][i]} secondary={lang !== language} onPress={() => save({ language: lang, theme })} />)}</View>
      <View style={styles.row}>{(['System','Light','Dark'] as const).map(item =>
        <Button key={item} label={item} secondary={theme !== item} onPress={() => save({ language, theme: item })} />)}</View>
    </Card>}
  </>;
}
export type Payload = Record<string, string | number | boolean>;

export function requestMessage(cause:unknown,fallback='Something went wrong. Try again.'){
  const code=Number((cause as {code?:number})?.code);
  const message=cause instanceof Error?cause.message:'';
  if(code===408||code===504||/timed? ?out|timeout/i.test(message))return 'This took too long. Refresh your records before trying again to avoid a duplicate.';
  if(code===403)return 'Access denied. Check your role or switch to the account that owns this item.';
  if(code===429)return 'Too many requests. Wait a moment and try again.';
  if(code>=500)return 'TownTap could not reach the service. Check for saved changes before retrying.';
  if(/network request failed|failed to fetch/i.test(message))return 'Could not sync. Check your connection and try again.';
  return message||fallback;
}

export function useAction() {
  const { dark, t } = usePreferences();
  const query = useQueryClient();
  const connection = useConnection();
  const last = useRef<{ signature: string; requestId: string } | null>(null);
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  async function run<T>(work: () => Promise<T>, success = '') {
    if (running.current) return undefined;
    if (connection === 'offline') {
      setFailed(true);
      setMessage('Reconnect to continue.');
      return undefined;
    }
    running.current = true;
    setBusy(true);
    setMessage('');
    try {
      const result = await work();
      setFailed(false);
      setMessage(success);
      void query.invalidateQueries({ refetchType: 'active' });
      return result;
    } catch (cause) {
      setFailed(true);
      setMessage(requestMessage(cause));
      return undefined;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  async function send<T>(action: string, input: Payload, success = 'Saved.') {
    return run(async () => {
      const signature = JSON.stringify([action, input]);
      if (last.current?.signature !== signature) last.current = { signature, requestId: Crypto.randomUUID() };
      const result = await execute<T>(action, { ...input, requestId: last.current.requestId });
      last.current = null;
      return result;
    }, success);
  }
  return { busy, run, send, feedback: busy ? <ProgressDots /> : message ? <Text accessibilityLiveRegion="polite" style={[failed ? styles.error : styles.muted, dark && { color: failed ? '#FFADAB' : '#D3D4E7' }]}>{t(message)}</Text> : null };
}

export function Button({ label, onPress, disabled = false, secondary = false }: { label: string; onPress: () => void; disabled?: boolean; secondary?: boolean }) {
  const { dark, t } = usePreferences();
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress}
    style={({ pressed }) => [styles.button, secondary && styles.secondary, secondary && dark && darkCard, disabled && styles.disabled, pressed && { opacity: 0.81, transform: [{scale: .98}] }]}>
    <Text style={[styles.buttonLabel, secondary && styles.secondaryLabel, secondary && dark && { color: '#A2C8FF' }]}>{t(label)}</Text>
  </Pressable>;
}

export function Field({ label, ...props }: TextInputProps & { label: string }) {
  const { dark, t, largeText } = usePreferences();
  const p = usePalette();
  const [visible, reveal] = useState(false);
  const [focused, focus] = useState(false);
  const score = passwordScore(props.value || '');
  return <View style={styles.field}>
    <Text style={[styles.label, dark && darkText]}>{t(label)}</Text>
    <View style={{justifyContent:'center'}}>
      <TextInput accessibilityLabel={t(label)} placeholderTextColor={p.note} {...props}
        secureTextEntry={props.secureTextEntry && !visible}
        onFocus={event=>{focus(true);props.onFocus?.(event);}} onBlur={event=>{focus(false);props.onBlur?.(event);}}
        style={[styles.input,{backgroundColor:p.canvas,color:p.ink,borderColor:focused ? p.accent : p.line,
          fontSize: largeText ? 18 : 16, paddingRight:props.secureTextEntry?50:14},props.style]}/>
      {props.secureTextEntry && <Pressable accessibilityRole="button" accessibilityLabel={(visible?'Hide ':'Show ')+t(label)}
        onPress={()=>reveal(!visible)} style={{position:'absolute',right:0,padding:13}}>
        <Ionicons name={visible?'eye-off-outline':'eye-outline'} color={p.note} size={21}/>
      </Pressable>}
    </View>
    {props.autoComplete==='new-password' && !/confirm/i.test(label) && score>0 && <>
      <View style={{flexDirection:'row',gap:5,marginTop:4}}>{[1,2,3,4].map(i=>
        <View key={i} style={{flex:1,height:4,borderRadius:4,backgroundColor:i>score?p.line:score===1?'#E56764':score===2?'#E5A12B':'#1CA483'}}/>)}</View>
      <Text style={{color:p.note,fontSize:13}}>{['','At least 8 characters','Fair','Good','Strong'][score]}</Text>
    </>}
  </View>;
}

export function Card({ children }: PropsWithChildren) {
  const { dark } = usePreferences();
  return <View style={[styles.card, dark && darkCard]}>{children}</View>;
}

function Label({ children, variant }: PropsWithChildren<{ variant: 'title' | 'subtitle' | 'copy' }>) {
  const { t, largeText, contrast, dark } = usePreferences();
  return <Text accessibilityRole={variant === 'title' ? 'header' : undefined} style={[styles[variant], dark && darkText, variant==='copy' && { color: dark ? (contrast?'#FFFFFF':'#C1CEE6') : (contrast?'#131D39':'#52617E') }, largeText && {fontSize: styles[variant].fontSize + 3}]}>
    {typeof children === 'string' ? t(children) : children}
  </Text>;
}
export const Title = ({ children }: PropsWithChildren) => <Label variant="title">{children}</Label>;
export const Subtitle = ({ children }: PropsWithChildren) => <Label variant="subtitle">{children}</Label>;
export const Copy = ({ children }: PropsWithChildren) => <Label variant="copy">{children}</Label>;

type RowQuery<T> = {
  data?: { pages: { rows: T[] }[] };
  error: unknown;
  isPending: boolean;
  fetchStatus?: string;
  hasNextPage: boolean;
  isFetchingNextPage: boolean;
  fetchNextPage: () => unknown;
  refetch: () => unknown;
};

export function Rows<T extends Row>({ query, empty, render }: { query: RowQuery<T>; empty: string; render: (row: T) => React.ReactNode }) {
  const entries = query.data?.pages.flatMap(page => page.rows) ?? [];
  const rows = [...new Map(entries.map(entry => [entry.$id, entry])).values()];
  if (query.isPending && query.fetchStatus === 'paused') return <Copy>Reconnect to load this list for the first time.</Copy>;
  if (query.isPending) return <Skeleton />;
  return <>
    {query.error ? <View style={styles.field}>
      <Copy>{requestMessage(query.error,'Could not refresh this list.')}</Copy>
      <Button secondary label="Retry" onPress={() => { void query.refetch(); }} />
    </View> : null}
    {rows.length ? rows.map(row => <View key={row.$id}>{render(row)}</View>) : !query.error && <View style={{alignItems:'center',paddingVertical:20,paddingHorizontal:12,gap:9}}>
      <Ionicons name="file-tray-outline" color="#8094CC" size={30}/><Copy>{empty}</Copy></View>}
    {query.hasNextPage && <Button secondary label="Load more" disabled={query.isFetchingNextPage} onPress={() => { void query.fetchNextPage(); }} />}
  </>;
}

export const price = (minor: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(minor / 100);

export const styles = StyleSheet.create({
  navRail: { gap: 6, paddingVertical: 4, alignItems: 'stretch' },
  navItem: { alignItems: 'center', justifyContent: 'center', gap: 5, paddingVertical: 10, paddingHorizontal: 14, backgroundColor: colors.white, borderRadius: 16, borderWidth: 1, borderColor: colors.border },
  navSelected: { backgroundColor: colors.navy, borderColor: colors.navy },
  navText: { color: colors.white },
  main: { flex: 1, backgroundColor: colors.background },
  wrap: { width: '100%', maxWidth: 760, alignSelf: 'center', padding: 16, gap: 16, paddingBottom: 48 },
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  stack: { gap: 10 },
  title: { fontSize: 28, fontWeight: '800', color: colors.ink, letterSpacing: -0.8 },
  subtitle: { fontSize: 18, fontWeight: '700', color: colors.ink },
  copy: { color: colors.gray, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.gray, fontSize: 14 },
  error: { color: colors.danger, fontSize: 14 },
  label: { color: colors.ink, fontSize: 14, fontWeight: '600' },
  field: { gap: 5 },
  input: { minHeight: 50, fontSize: 16, backgroundColor: '#F8FAFE', borderWidth: 1, borderColor: colors.border, borderRadius: 14, color: colors.ink, paddingHorizontal: 12, paddingVertical: 10 },
  card: { backgroundColor: colors.white, borderColor: colors.border, borderWidth: 1, borderRadius: 24, padding: 18, gap: 14, shadowColor: colors.navy, shadowOpacity: 0.05, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 2 },
  button: { minHeight: 48, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 13, backgroundColor: colors.primary, borderRadius: 17 },
  buttonLabel: { color: colors.white, fontSize: 15, fontWeight: '700', textAlign: 'center' },
  secondary: { backgroundColor: '#EBEEFF' },
  secondaryLabel: { color: '#3547BB' },
  disabled: { opacity: 0.5 },
});
