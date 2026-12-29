import {useAdvanced} from './access';
import {usePendingForm} from './changes';
import {useCallback,useEffect,useRef,useState,type PropsWithChildren} from 'react';
import {AppState,Platform,ScrollView,Modal,View} from 'react-native';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import * as LocalAuthentication from 'expo-local-authentication';
import * as SecureStore from 'expo-secure-store';
import * as Browser from 'expo-web-browser';
import * as Crypto from 'expo-crypto';
import {account,client,execute,type Row} from './backend';
import {OAuthProvider,Query} from './sdk';
import {Button,Card,Copy,Field,Rows,Subtitle,Title,useAction} from './ui';
import {useRows} from './realtime';
import {useWorkflows} from './dispatch';
import {stopBackgroundSharing} from './delivery-task';

const native=Platform.OS!=='web';
const lockKey=(uid:string)=>'lock.'+client.config.project+'.'+uid;
const providers=[OAuthProvider.Google,OAuthProvider.Apple].filter(p=>
  process.env.EXPO_PUBLIC_SOCIAL_PROVIDERS?.toLowerCase().split(',').map((s:string)=>s.trim()).includes(p));

export function SocialButtons({refresh,start}:{refresh:()=>Promise<void>;start?:string}){
  const a=useAction();
  const connect=async(provider:OAuthProvider)=>{
    if(!native){
      const home=window.location.origin+'/';
      account.createOAuth2Session({provider,success:home,failure:home+'?signin=1'});
      return;
    }
    const scheme='appwrite-callback-'+client.config.project+'://';
    const path='/'+Crypto.randomUUID();
    const success=scheme+'localhost'+path;
    const url=account.createOAuth2Token({provider,success,failure:scheme+'localhost/failed'});
    if(!url)throw new Error('Sign-in provider unavailable.');
    const result=await Browser.openAuthSessionAsync(url.toString(),scheme);
    if(result.type!=='success')return;
    const response=new URL(result.url);
    const userId=response.searchParams.get('userId'),secret=response.searchParams.get('secret');
    if(response.protocol+'//'!==scheme||response.hostname!=='localhost'||response.pathname!==path||!userId||!secret){
      throw new Error('The provider could not complete sign-in. Use an email code instead.');
    }
    await account.createSession({userId,secret});
    if(start){
      const user=await account.get();
      await account.updatePrefs({prefs:{...user.prefs,townTapStart:start}});
    }
    await refresh();
  };
  if(!providers.length)return null;
  return <>{providers.map(provider=><Button secondary key={provider} disabled={a.busy}
    label={provider===OAuthProvider.Google?'Continue with Google':'Continue with Apple'}
    onPress={()=>void a.run(()=>connect(provider))}/>)}{a.feedback}</>;
}
async function authenticate(){
  if(!(await LocalAuthentication.hasHardwareAsync())||!(await LocalAuthentication.isEnrolledAsync())){
    throw new Error('Set up a fingerprint or face unlock in your device settings first.');
  }
  const result=await LocalAuthentication.authenticateAsync({promptMessage:'Unlock TownTap',cancelLabel:'Cancel',disableDeviceFallback:true});
  if(!result.success)throw new Error('Unlock cancelled. Try again or sign out.');
}
export function LockGate({uid,logout,children}:PropsWithChildren<{uid:string;logout:()=>Promise<void>}>){
  const [locked,lock]=useState<boolean|undefined>(native?undefined:false);
  const enabled=useRef(false);
  const [opened,allow]=useState(!native);
  useEffect(()=>{if(locked===false)allow(true)},[locked]);
  const [notice,note]=useState('');
  const prompting=useRef(false);
  const check=useCallback(async()=>{
    if(!native||prompting.current)return;
    try{enabled.current=(await SecureStore.getItemAsync(lockKey(uid)))==='yes';lock(enabled.current);}
    catch{lock(true);note('Unlock settings unavailable. Sign out to recover access.');}
  },[uid]);
  useEffect(()=>{
    void check();
    const sub=AppState.addEventListener('change',state=>{
      if(!native||prompting.current)return;
      if(state==='background'&&enabled.current)lock(true);
      if(state==='active')void SecureStore.getItemAsync(lockKey(uid)).then(value=>{if(!enabled.current&&value==='yes')lock(true);enabled.current=value==='yes';}).catch(()=>lock(true));
    });
    return ()=>sub.remove();
  },[check,uid]);
  if(!native)return <>{children}</>;
  if(locked==null)return <Card><Copy>Checking device…</Copy></Card>;
  return <>{(opened||!locked)&&children}
  <Modal visible={locked} onRequestClose={()=>{}} presentationStyle="fullScreen">
  <View style={{flex:1,backgroundColor:'#101628',justifyContent:'center',padding:24}}><Card><Title>TownTap is locked</Title>
    <Button label="Unlock" onPress={()=>{if(prompting.current)return;prompting.current=true;
      void authenticate().then(()=>lock(false)).catch(e=>note(e.message)).finally(()=>{prompting.current=false})}}/>
    <Button secondary label="Sign out of this device" onPress={()=>void logout().then(()=>SecureStore.deleteItemAsync(lockKey(uid))).catch(()=>note('Reconnect to sign out.'))}/>
    {!!notice&&<Copy>{notice}</Copy>}
  </Card></View></Modal></>;
}

export function AccountGate({children,uid,logout}:PropsWithChildren<{uid:string;logout:()=>Promise<void>}>){
  const enabled=useWorkflows();
  const access=useQuery({queryKey:['access-state',uid],queryFn:()=>execute<{paused:boolean}>('accessState'),enabled,retry:1});
  const a=useAction();
  useEffect(()=>{if(enabled&&access.data?.paused===false)void execute('recordLogin').catch(()=>{});},[enabled,access.data?.paused]);
  if(enabled&&access.isPending)return <Card><Copy>Opening your profile…</Copy></Card>;
  if(enabled&&access.isError)return <Card><Copy>Could not check account status.</Copy><Button label="Retry" onPress={()=>void access.refetch()}/></Card>;
  if(enabled&&access.data?.paused)return <ScrollView><Card><Title>Your profile is paused</Title>
    <Copy>Restore your account to place orders and manage work.</Copy>
    <Button label="Restore profile" disabled={a.busy} onPress={()=>void a.send('accountRequest',{kind:'restore'})}/>
    <Button label="Sign out" secondary onPress={()=>void a.run(logout)}/>{a.feedback}</Card></ScrollView>;
  return <>{children}</>;
}
export function AccountSecurity({uid}:{uid:string}){
  const a=useAction();
  const enabled=useWorkflows();
  const [view,history]=useState(false);
  const filter=Query.equal('userId',uid);
  const events=useRows<Row&{device:string;provider:string;started:string}>('session_events',[filter],enabled&&view,filter);
  const setting=useQuery({queryKey:['app-lock',uid],queryFn:()=>SecureStore.getItemAsync(lockKey(uid)),enabled:native});
  return <>
    {native&&<Card><Subtitle>Biometric app lock</Subtitle>
      <Copy>Require fingerprint or face unlock on this device when returning to TownTap.</Copy>
      <Button label={setting.data==='yes'?'Turn off app lock':'Enable biometric lock'} disabled={a.busy||!setting.isSuccess}
        onPress={()=>void a.run(async()=>{await authenticate();await SecureStore.setItemAsync(lockKey(uid),setting.data==='yes'?'no':'yes');await setting.refetch()},'Device setting saved.')}/>{a.feedback}
    </Card>}
    {enabled&&<Card><Button secondary label={view?'Hide login history':'Login history'} onPress={()=>history(!view)}/>
      {view&&<><Copy>Verified sessions opened in TownTap since sign-in history was enabled.</Copy>
        <Rows query={events} empty="No recent sign-ins." render={e=><Card><Subtitle>{e.device}</Subtitle><Copy>{e.provider} · {new Date(e.started).toLocaleString()}</Copy></Card>}/></>}
    </Card>}
  </>;
}
export function PrivacyAction({businessId,logout}:{businessId?:string;logout?:()=>Promise<void>}){
  const [mode,choose]=useState('');
  const [value,set]=useState('');
  const a=useAction();
  const q=useQueryClient();
  const enabled=useWorkflows();
  const advanced=useAdvanced(enabled);
  usePendingForm(!!value);
  const [confirm,ask]=useState(false);
  const request=useQuery({queryKey:['privacy-status',businessId??'account'],enabled:advanced,
    queryFn:()=>execute<{status:string;kind:string;requestedAt:string;ticketId?:string;revision:string}|null>('privacyStatus',businessId?{businessId}:{}),retry:false});
  if(!enabled)return null;
  if(advanced&&request.isPending)return <Card><Copy>Checking open requests…</Copy></Card>;
  if(advanced&&request.isError)return <Button label="Retry request status" onPress={()=>void request.refetch()}/>;
  const item=request.data;
  if(advanced&&item&&['delete','close_shop'].includes(item.kind)&&!['withdrawn','denied'].includes(item.status))return <Card>
    <Subtitle>{businessId?'Shop closure':'Account deletion'} · {item.status}</Subtitle>
    <Copy>{new Date(item.requestedAt).toLocaleString()}</Copy>
    {item.ticketId&&<Copy>Follow up in Support · {item.ticketId}</Copy>}
    {businessId&&<Copy>Withdrawing keeps the shop paused. You can resume requests under Availability.</Copy>}
    {item.status==='requested'&&<Button label={confirm?'Confirm withdrawal':'Withdraw request'} disabled={a.busy} onPress={()=>{
      if(!confirm)return ask(true);
      void a.send('withdrawPrivacy',{...(businessId?{businessId}:{}),revision:item.revision},'Request withdrawn.').then(ok=>{if(ok){ask(false);void request.refetch()}});
    }}/>}
    {confirm&&<Button label="Keep request" secondary onPress={()=>ask(false)}/>}{a.feedback}
  </Card>;
  const keyword=mode==='deactivate'?'PAUSE':mode==='close_shop'?'CLOSE':'DELETE';
  return <Card>
    {!mode?businessId?<Button label="Close business account" secondary onPress={()=>choose('close_shop')}/>:<>
      <Button secondary label="Deactivate account" onPress={()=>choose('deactivate')}/>
      <Button secondary label="Request permanent deletion" onPress={()=>choose('delete')}/>
    </>:<>
      <Subtitle>{mode==='deactivate'?'Pause your profile':businessId?'Close your shop':'Request account deletion'}</Subtitle>
      <Copy>{mode==='deactivate'?'This pauses TownTap actions and signs you out. Sign in again to restore access. Finish your assignments first.':
        businessId?'New requests will stop immediately. Support reviews existing bookings and settlements before closure.':
        'Download your data first. Support will review pending purchases and retained records. This request does not erase your account immediately.'}</Copy>
      <Field label={'Type '+keyword+' to confirm'} value={value} onChangeText={set} autoCapitalize="characters"/>
      <Button label="Confirm request" disabled={a.busy||value!==keyword} onPress={()=>void a.run(async()=>{
        await execute('accountRequest',{kind:mode,...(businessId?{businessId}:{})});
        if(mode==='deactivate'){await stopBackgroundSharing().catch(()=>{});await logout?.();}
        await q.invalidateQueries();choose('');set('');
      },'Request saved.')}/>
      <Button label="Cancel" disabled={a.busy} secondary onPress={()=>{choose('');set('')}}/>
    </>}{a.feedback}
  </Card>;
}
