import {useEffect,useState} from 'react';
import {AppState,Linking,Platform} from 'react-native';
import * as GPS from 'expo-location';
import * as ImagePicker from 'expo-image-picker';
import * as Auth from 'expo-local-authentication';
import {useQuery} from '@tanstack/react-query';
import {Button,Copy,Subtitle} from './ui';

const status=async (request:Promise<{status:string}>)=>{
  try{return (await request).status}catch{return 'unavailable'}
};
async function read(){
  const notifications=await import('expo-notifications');
  return Promise.all([
    status(GPS.getForegroundPermissionsAsync()),status(GPS.getBackgroundPermissionsAsync()),
    status(ImagePicker.getCameraPermissionsAsync()),status(ImagePicker.getMediaLibraryPermissionsAsync()),
    status(notifications.getPermissionsAsync()),GPS.hasServicesEnabledAsync().then(v=>v?'on':'off'),
    Auth.isEnrolledAsync().then(v=>v?'enrolled':'not enrolled')
  ]);
}
export function Permissions(){
  const [open,show]=useState(false);
  const [error,note]=useState('');
  const {data,isError,isPending,refetch}=useQuery({queryKey:['device-permissions'],enabled:open,networkMode:'always',queryFn:read,staleTime:0});
  useEffect(()=>{
    if(!open)return;
    const listener=AppState.addEventListener('change',s=>{if(s==='active')void refetch()});
    return ()=>listener.remove();
  },[open,refetch]);
  if(Platform.OS==='web')return <Copy>Use your browser’s site controls for camera and location access.</Copy>;
  return <>
    <Button label={open?'Hide app permissions':'App permissions'} secondary onPress={()=>show(!open)}/>
    {open&&<><Subtitle>On this device</Subtitle>
      {isError?<Copy>Could not read device access.</Copy>:isPending?<Copy>Checking access…</Copy>:
        ['Location in use','Background location','Camera','Photo library','Notifications','Location services','Biometrics'].map((label,i)=><Copy key={label}>{label} · {data?.[i]}</Copy>)}
      <Copy>TownTap asks for access when you use the feature. The system photo picker can work without library access.</Copy>
      <Button secondary label="Refresh permissions" onPress={()=>void refetch()}/>
      <Button label="Open device settings" onPress={()=>void Linking.openSettings().catch(()=>note('Open Settings and select TownTap.'))}/>
      {!!error&&<Copy>{error}</Copy>}</>}
  </>;
}
