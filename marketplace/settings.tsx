import {usePendingForm} from './changes';
import {OAuthProvider} from './sdk';
import {UpdatesPanel} from './updates';
import {Permissions} from './permissions';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { AppState, Linking, Platform, Share, Text, View } from 'react-native';
import { account, catalogKey } from './backend';
import { usePreferences } from './preferences';
import { Choice, Line, usePalette } from './elements';
import { Button, Card, Copy, DisplaySettings, Field, styles, Subtitle, useAction } from './ui';

export function Settings({go}:{go:(name:string)=>void}){
  const {contrast,largeText,reducedMotion,language,theme,save}=usePreferences();
  const [confirm,ask]=useState(false);
  const [message,set]=useState('');
  const options=[['High contrast',contrast,'contrast'],['Larger text',largeText,'largeText'],['Reduce motion',reducedMotion,'reducedMotion']] as const;
  return <>
    <Subtitle>Appearance & language</Subtitle><DisplaySettings expanded/>
    <Card><Subtitle>Accessibility</Subtitle>
      {options.map(([name,value,key])=><Choice key={name} label={name+(value?' · On':' · Off')} selected={Boolean(value)} choose={()=>save({theme,language,[key]:!value})}/>)}
    </Card>
    <Card><Subtitle>Privacy & device</Subtitle>
      <Line icon="location-outline" label="Saved addresses" onPress={()=>go('Addresses')}/>
      <Line icon="notifications-outline" label="Notifications" onPress={()=>go('Notifications')}/>
      <Line icon="ban-outline" label="Blocked accounts" onPress={()=>go('Blocked')}/>
      <Permissions/>
      <Copy>Clearing the offline catalogue keeps your saved addresses, carts and account. Browsing online will cache new results.</Copy>
      <Button secondary label={confirm?'Confirm clear cache':'Clear offline catalogue'} onPress={()=>{
        if(!confirm)return ask(true);
        void AsyncStorage.removeItem(catalogKey()).then(()=>{ask(false);set('Offline catalogue cleared.');}).catch(()=>set('Unable to clear the catalogue.'));
      }}/>
      {confirm&&<Button secondary label="Cancel" onPress={()=>ask(false)}/>}
      {!!message&&<Copy>{message}</Copy>}
    </Card>
    <Card>
      <UpdatesPanel/>
      <Line icon="information-circle-outline" label="About TownTap" hint="Help, policies, updates and licences" onPress={()=>go('Help')}/>
      {Platform.OS==='android'&&process.env.EXPO_PUBLIC_STORE_LISTED==='true'&&<Line icon="logo-google-playstore" label="Review on Google Play" onPress={()=>void Linking.openURL('https://play.google.com/store/apps/details?id=com.towntap.app').catch(()=>set('Store unavailable.'))}/>}
      <Line icon="star-outline" label="Rate TownTap" hint="Send a private rating to the TownTap team" onPress={()=>go('Rate TownTap')}/>
      <Line icon="share-outline" label="Share TownTap" onPress={()=>void Share.share({message:'TownTap · https://github.com/abhinav28birajdar/TownTap'}).catch(()=>set('Sharing is unavailable on this device.'))}/>
    </Card>
  </>;
}

export function ContactSettings({uid,phone}:{uid:string;phone?:string}){
  const [mode,edit]=useState<'phone'|'email'>();
  const [pw,password]=useState('');
  const [next,enter]=useState('');
  const [challenge,verify]=useState(false);
  const [code,otp]=useState('');
  const a=useAction();
  usePendingForm(!!(pw||next||code));
  const close=()=>{password('');enter('');edit(undefined);verify(false);otp('');};
  return <Card><Subtitle>Contact details</Subtitle>
    {!mode?<><Copy>{phone||'No mobile number added.'}</Copy>
      <Button secondary label="Change email address" onPress={()=>edit('email')}/>
      <Button secondary label="Change mobile number" onPress={()=>edit('phone')}/></>:<>
      {challenge?<><Field label="SMS verification code" value={code} onChangeText={otp} keyboardType="number-pad" autoComplete="one-time-code"/>
        <Button label="Verify number" disabled={!code.trim()||a.busy} onPress={()=>void a.run(async()=>{await account.updatePhoneVerification({userId:uid,secret:code.trim()});close();},'Mobile number verified.')}/></>:<>
        <Copy>{mode==='phone'?'Include the country code. SMS verification depends on the configured provider.':'You will need to verify the new email before using the marketplace again.'}</Copy>
        <Field label={mode==='phone'?'New mobile number':'New email address'} value={next} onChangeText={enter} keyboardType={mode==='phone'?'phone-pad':'email-address'} autoCapitalize="none"/>
        <Field label="Current password" secureTextEntry value={pw} onChangeText={password} autoComplete="current-password"/>
        <Button label="Save changes" disabled={!pw||!next.trim()||a.busy} onPress={()=>void a.run(async()=>{
          if(mode==='email'){
            await account.updateEmail({email:next.trim().toLowerCase(),password:pw});close();
          }else{
            if(!/^\+[1-9]\d{6,14}$/.test(next.trim()))throw new Error('Enter a phone number with a country code.');
            await account.updatePhone({phone:next.trim(),password:pw});
            password('');
            if(process.env.EXPO_PUBLIC_SMS_VERIFICATION==='1'){await account.createPhoneVerification();verify(true);}else close();
          }
        },'Contact details updated.')}/>
      </>}
      <Button label="Cancel" secondary disabled={a.busy} onPress={close}/>
    </>}
    {a.feedback}
  </Card>;
}

export function RecoveryCodes(){
  const [codes,set]=useState<string[]>([]);
  const [confirm,ask]=useState(false);
  const a=useAction();
  const p=usePalette();
  useEffect(()=>{
    const handler=AppState.addEventListener('change',s=>{if(s!=='active')set([]);});
    const timer=setTimeout(()=>set([]),60000);
    return ()=>{handler.remove();clearTimeout(timer);};
  },[codes.length]);
  return <Card><Subtitle>Recovery codes</Subtitle>
    <Copy>Save each one-time code privately. Codes disappear after one minute or when you leave this screen.</Copy>
    {codes.length?<><Text selectable style={{fontSize:18,lineHeight:28,color:p.ink}}>{codes.join('\n')}</Text>
      <Button label="Hide codes" onPress={()=>set([])}/></>:<>
      <Button secondary label="View existing codes" disabled={a.busy} onPress={()=>void a.run(async()=>set((await account.getMFARecoveryCodes()).recoveryCodes))}/>
      {confirm&&<Copy>Generating codes invalidates the previous set.</Copy>}
      <Button label={confirm?'Confirm new codes':'Generate recovery codes'} disabled={a.busy} onPress={()=>{
        if(!confirm)return ask(true);
        void a.run(async()=>{
          const factors=await account.listMFAFactors();
          const result=factors.recoveryCode?await account.updateMFARecoveryCodes():await account.createMFARecoveryCodes();
          ask(false);set(result.recoveryCodes);
        });
      }}/>
      {confirm&&<Button secondary label="Cancel" onPress={()=>ask(false)}/>}
    </>}
    {a.feedback}
  </Card>;
}
export function LinkedAccounts({uid}:{uid:string}){
  const configured=process.env.EXPO_PUBLIC_SOCIAL_PROVIDERS?.toLowerCase().split(',').map((x:string)=>x.trim());
  const a=useAction();
  const [removing,ask]=useState('');
  const identities=useQuery({queryKey:['linked-identities',uid],queryFn:()=>account.listIdentities()});
  return <Card><Subtitle>Connected accounts</Subtitle>
    {identities.data&&[OAuthProvider.Google,OAuthProvider.Apple].filter(provider=>
      configured?.includes(provider)&&!identities.data.identities.some(i=>i.provider===provider)
    ).map(provider=>Platform.OS==='web'?<Button secondary key={provider} disabled={a.busy}
      label={provider===OAuthProvider.Google?'Link Google':'Link Apple'} onPress={()=>void a.run(async()=>{
        if((await account.get()).$id!==uid)throw new Error('Your session changed. Sign in again.');
        const home=window.location.origin+'/';
        account.createOAuth2Session({provider,success:home,failure:home+'?linkFailed=1'});
      })}/>:<Copy key={provider}>Sign in to TownTap on the web to link {provider}. Keep your email sign-in available.</Copy>)}
    {identities.isError?<Button label="Retry" onPress={()=>void identities.refetch()}/>:identities.isPending?<Copy>Loading accounts…</Copy>:
      !identities.data.identities.length?<Copy>No social accounts linked.</Copy>:
        identities.data.identities.map(item=><View style={styles.row} key={item.$id}><Copy>{item.provider} · {item.providerEmail}</Copy>
        <Button secondary label={removing===item.$id?'Confirm unlink':'Unlink account'} disabled={a.busy} onPress={()=>{
          if(removing!==item.$id){ask(item.$id);return}
          void a.run(async()=>{await account.deleteIdentity({identityId:item.$id});ask('');await identities.refetch()},'Unlinked.')
        }}/>
        {removing===item.$id&&<><Copy>Check your email sign-in before removing this provider.</Copy><Button secondary label="Keep linked" onPress={()=>ask('')}/></>}
      </View>)}
    {a.feedback}
  </Card>;
}
