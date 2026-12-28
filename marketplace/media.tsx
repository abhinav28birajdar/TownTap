import { useState } from 'react';
import { Image, Platform, View } from 'react-native';
import * as Picker from 'expo-image-picker';
import * as Files from 'expo-file-system/legacy';
import { useQuery } from '@tanstack/react-query';
import { execute, type RecordKind } from './backend';
import { Button, Card, Copy, styles, Subtitle, useAction } from './ui';

type Thread = { kind:RecordKind;recordId:string };
async function authorize(purpose:string,details:Record<string,string>){
  const {origin,ticket}=await execute<{origin:string;ticket:string}>('mediaTicket',{purpose,...details});
  if(!/^https:\/\/[a-z0-9-]+(?:\.[a-z0-9-]+)?\.appwrite\.run$/.test(origin)||!/^[a-f0-9]{64}$/.test(ticket))
    throw new Error('Invalid photo service configuration.');
  return {url:origin+'/',headers:{'X-TownTap-Ticket':ticket,'Content-Type':'application/octet-stream'}};
}
async function download(thread?:Thread,messageId?:string){
  const {url,headers}=await authorize(thread?'chat-read':'avatar-read',thread&&messageId?{...thread,messageId}:{});
  const response=await fetch(url,{method:'POST',headers,credentials:'omit',redirect:'error',signal:AbortSignal.timeout(30000)});
  if(response.status===204)return null;
  if(!response.ok||!response.headers.get('content-type')?.startsWith('image/webp'))throw new Error('Photo unavailable.');
  const data=await response.blob();
  return new Promise<string>((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(String(reader.result));
    reader.onerror=()=>reject(new Error('Cannot display photo.'));
    reader.readAsDataURL(data);
  });
}
async function upload(asset:Picker.ImagePickerAsset,progress:(n:number)=>void,thread?:Thread){
  const {url,headers}=await authorize(thread?'chat-write':'avatar-write',thread??{});
  const error=new Error('Photo upload failed. Retry with a JPEG, PNG or WebP up to 4 MiB.');
  if(Platform.OS==='web'){
    if(!asset.file)throw error;
    const response=await fetch(url,{method:'POST',headers,body:asset.file,credentials:'omit',redirect:'error'});
    if(!response.ok)throw error;
    return response.json() as Promise<{photoId?:string;cleanupPending?:boolean}>;
  }
  const task=Files.createUploadTask(url,asset.uri,{httpMethod:'POST',uploadType:Files.FileSystemUploadType.BINARY_CONTENT,headers},
    ({totalBytesSent,totalBytesExpectedToSend})=>{if(totalBytesExpectedToSend>0)progress(Math.floor(totalBytesSent*100/totalBytesExpectedToSend));});
  const result=await task.uploadAsync();
  if(!result||result.status!==200)throw error;
  return JSON.parse(result.body) as {photoId?:string;cleanupPending?:boolean};
}
export function PhotoPicker({thread,onSaved}:{thread?:Thread;onSaved:(id?:string)=>void}){
  const [photo,set]=useState<Picker.ImagePickerAsset>();
  const [progress,report]=useState(0);
  const action=useAction();
  const choose=async(camera:boolean)=>{
    if(camera&&!(await Picker.requestCameraPermissionsAsync()).granted)throw new Error('Camera access denied. Choose an existing photo or enable camera access in Settings.');
    const options:Picker.ImagePickerOptions={mediaTypes:['images'],allowsEditing:true,...(!thread?{aspect:[1,1] as [number,number]}:{}),quality:0.7};
    const selected=camera?await Picker.launchCameraAsync(options):await Picker.launchImageLibraryAsync(options);
    if(selected.canceled)return;
    const asset=selected.assets[0];
    if((asset.fileSize??0)>4194304)throw new Error('Choose a smaller photo (4 MiB or less).');
    set(asset);
  };
  return <>
    <View style={styles.row}>
      <Button secondary label="Choose photo" disabled={action.busy} onPress={()=>void action.run(()=>choose(false))}/>
      {Platform.OS!=='web'&&<Button secondary label="Camera" disabled={action.busy} onPress={()=>void action.run(()=>choose(true))}/>}
    </View>
    {photo&&<>
      <Image accessibilityLabel="Photo preview" style={{width:'100%',height:180,borderRadius:18}} resizeMode="contain" source={{uri:photo.uri}}/>
      <Button label={action.busy?'Uploading '+progress+'%':thread?'Attach to message':'Save profile photo'} disabled={action.busy}
        onPress={()=>void action.run(async()=>{
          report(0);
          const result=await upload(photo,report,thread);
          if(thread&&!result.photoId)throw new Error('Missing attachment. Try again.');
          set(undefined);onSaved(result.photoId);
          if(result.cleanupPending)throw new Error('Photo saved. A previous private copy needs cleanup.');
        },thread?'Attached. Send your message within 30 minutes.':'Profile photo saved.')}/>
      <Button secondary disabled={action.busy} label="Cancel" onPress={()=>set(undefined)}/>
    </>}
    {action.feedback}
  </>;
}
export function Avatar({uid}:{uid:string}){
  const query=useQuery({queryKey:['avatar',uid],queryFn:()=>download(),retry:false,staleTime:60000});
  const [confirm,ask]=useState(false);
  const action=useAction();
  return <Card><Subtitle>Private profile photo</Subtitle>
    {query.data&&<Image accessibilityLabel="Profile photo" style={{width:110,height:110,borderRadius:56,alignSelf:'center'}} source={{uri:query.data}}/>}
    {query.isError&&<Button secondary label="Retry loading photo" onPress={()=>void query.refetch()}/>}
    <PhotoPicker onSaved={()=>{ask(false);void query.refetch();}}/>
    {query.data&&<Button secondary label={confirm?'Confirm photo removal':'Remove photo'} disabled={action.busy}
      onPress={()=>{if(!confirm)ask(true);else void action.send('removeAvatar',{}).then(ok=>{if(ok){ask(false);void query.refetch();}});}}/>}
    {confirm&&<Button secondary label="Keep photo" onPress={()=>ask(false)}/>}{action.feedback}
  </Card>;
}
export function Attachment({thread,messageId}:{thread:Thread;messageId:string}){
  const [url,set]=useState('');
  const a=useAction();
  return <>{url?<Image source={{uri:url}} style={{width:'100%',height:250,borderRadius:15}} accessibilityLabel="Private attachment" resizeMode="contain"/>:<Copy>Private photo</Copy>}
    <Button secondary label={url?'Hide photo':'View photo'} disabled={a.busy} onPress={()=>url?set(''):void a.run(async()=>set((await download(thread,messageId))??''))}/>{a.feedback}</>;
}
