import { useState } from 'react';
import { Image, Modal, Platform, Pressable, ScrollView, View } from 'react-native';
import * as Picker from 'expo-image-picker';
import * as Files from 'expo-file-system/legacy';
import { useQuery } from '@tanstack/react-query';
import { Query } from './sdk';
import { useAdvanced } from './access';
import {usePendingForm} from './changes';
import { useRows } from './realtime';
import { client, execute, type Row, type RecordKind } from './backend';
import { Button, Card, Copy, Rows, styles, Subtitle, useAction } from './ui';

type AlbumKind='draftLogo'|'draftCover'|'draftGallery'|'review'|'courierDoc'|'logo'|'cover'|'gallery'|'services'|'products'|'document'|'ticket'|'reference'|'proof';
type Album = { kind:AlbumKind;recordId:string };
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
async function upload(asset:Picker.ImagePickerAsset,progress:(n:number)=>void,thread?:Thread,album?:Album){
  const {url,headers}=await authorize(album?'record-write':thread?'chat-write':'avatar-write',album??thread??{});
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
export function PhotoPicker({thread,onSaved,album}:{thread?:Thread;album?:Album;onSaved:(id?:string)=>void}){
  const [photo,set]=useState<Picker.ImagePickerAsset>();
  const [progress,report]=useState(0);
  const action=useAction();
  const choose=async(camera:boolean)=>{
    if(camera&&!(await Picker.requestCameraPermissionsAsync()).granted)throw new Error('Camera access denied. Choose an existing photo or enable camera access in Settings.');
    const options:Picker.ImagePickerOptions={mediaTypes:['images'],allowsEditing:true,...(!thread&&(!album||['logo','draftLogo'].includes(album.kind))?{aspect:[1,1] as [number,number]}:{}),quality:0.7};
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
      <Button label={action.busy?'Uploading '+progress+'%':album?'Upload photo':thread?'Attach to message':'Save profile photo'} disabled={action.busy}
        onPress={()=>void action.run(async()=>{
          report(0);
          const result=await upload(photo,report,thread,album);
          if(thread&&!result.photoId)throw new Error('Missing attachment. Try again.');
          set(undefined);onSaved(result.photoId);
          if(result.cleanupPending)throw new Error('Photo saved. A previous private copy needs cleanup.');
        },album?'Photo uploaded.':thread?'Attached. Send your message within 30 minutes.':'Profile photo saved.')}/>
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
    {query.data&&<ZoomPhoto src={query.data} name="Profile photo" round/>}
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
  return <>{url?<ZoomPhoto src={url} name="Private attachment"/>:<Copy>Private photo</Copy>}
    <Button secondary label={url?'Hide photo':'View photo'} disabled={a.busy} onPress={()=>url?set(''):void a.run(async()=>set((await download(thread,messageId))??''))}/>{a.feedback}</>;
}

function ZoomPhoto({src,name,round=false}:{src:string;name:string;round?:boolean}){
  const [open,show]=useState(false);
  const [zoom,scale]=useState(1);
  const [error,fail]=useState(false);
  const save=useAction();
  const share=async()=>{
    if(Platform.OS==='web'){
      const link=document.createElement('a');
      link.download='TownTap-image.webp';
      if(src.startsWith('data:')){link.href=src;link.click();return;}
      const r=await fetch(src,{credentials:'include'});
      if(!r.ok)throw new Error('Image unavailable.');
      const href=URL.createObjectURL(await r.blob());
      link.href=href;link.click();setTimeout(()=>URL.revokeObjectURL(href),15000);
      return;
    }
    const sharing=await import('expo-sharing');
    if(!Files.cacheDirectory||!await sharing.isAvailableAsync())throw new Error('Sharing is unavailable.');
    const path=Files.cacheDirectory+'TownTap-image-'+Date.now()+'.webp';
    try{
      if(src.startsWith('data:'))await Files.writeAsStringAsync(path,src.slice(src.indexOf(',')+1),{encoding:Files.EncodingType.Base64});
      else if((await Files.downloadAsync(src,path)).status!==200)throw new Error('Image unavailable.');
      await sharing.shareAsync(path,{mimeType:'image/webp',dialogTitle:'Save a copy'});
    }finally{await Files.deleteAsync(path,{idempotent:true}).catch(()=>{});}
  };
  if(error)return <Button secondary label="Retry loading photo" onPress={()=>fail(false)}/>;
  return <>
    <Pressable accessibilityLabel={'View '+name} accessibilityRole="button" onPress={()=>{scale(1);show(true);}}>
      <Image accessibilityLabel={name} onError={()=>fail(true)} source={{uri:src}}
        style={round?{width:110,height:110,borderRadius:56,alignSelf:'center'}:{width:'100%',height:185,borderRadius:18}}/>
    </Pressable>
    <Modal visible={open} onRequestClose={()=>show(false)} presentationStyle="fullScreen">
      <View style={{flex:1,backgroundColor:'#070E20',paddingVertical:50}}>
        <ScrollView contentContainerStyle={{height:(zoom*100+'%') as `${number}%`}}>
          <ScrollView horizontal contentContainerStyle={{width:(zoom*100+'%') as `${number}%`}}>
            <Image source={{uri:src}} resizeMode="contain" style={{width:'100%',height:'100%'}}/>
          </ScrollView>
        </ScrollView>
        <View style={[styles.row,{justifyContent:'center'}]}>
          <Button label="Save a copy" disabled={save.busy} onPress={()=>void save.run(share)}/>{save.feedback}
          <Button label="Zoom out" disabled={zoom===1} onPress={()=>scale(zoom-1)}/>
          <Button label="Zoom in" disabled={zoom===4} onPress={()=>scale(zoom+1)}/>
          <Button secondary label="Close" onPress={()=>show(false)}/>
        </View>
      </View>
    </Modal>
  </>;
}

export function Photos({kind,recordId,change=false,label,publish=false}:{publish?:boolean;kind:AlbumKind;recordId:string;change?:boolean;label:string}){
  const [open,show]=useState(false);
  const [remove,ask]=useState('');
  const [sent,done]=useState(false);
  const [chosen,select]=useState('');
  const filter=Query.equal('recordId',recordId);
  const proof=kind==='proof'&&change;
  const photos=useRows<Row>('record_photos',[filter,Query.equal('kind',kind)],open&&!proof,filter);
  const a=useAction();
  const published=['review','logo','cover','gallery','products','services'].includes(kind);
  return <>
    <Button secondary label={open?'Hide · '+label:label} onPress={()=>show(!open)}/>
    {open&&<>
      {!proof&&<Rows query={photos} empty="No photos yet." render={item=><View style={styles.stack}>
        <ZoomPhoto name={label} src={client.config.endpoint+'/storage/buckets/marketplace-media/files/'+item.$id+'/view?project='+encodeURIComponent(client.config.project)+'&v='+encodeURIComponent(item.$createdAt)}/>
        {publish&&<><Button label={chosen===item.$id?'Confirm public sharing':'Publish this image'} disabled={a.busy}
          onPress={()=>chosen===item.$id?void a.send('publishShopImage',{photoId:item.$id},'Published.').then(()=>select('')):select(item.$id)}/>
          {chosen===item.$id&&<><Copy>Anyone can see this photo after publishing. Check it for private information.</Copy>
          <Button secondary label="Keep private" onPress={()=>select('')}/></>}</>}
        {change&&<Button label={remove===item.$id?'Confirm removal':'Remove photo'} secondary disabled={a.busy}
          onPress={()=>remove===item.$id?void a.send('removeRecordPhoto',{photoId:item.$id}):ask(item.$id)}/>}
      </View>}/>}
      {!publish&&change&&(proof?!sent:photos.isSuccess)&&<>
        <Copy>{kind.startsWith('draft')?'Private until you publish it after approval.':kind==='courierDoc'?'Only you and your business owner can view this document.':published?'Public image. Only upload images you have permission to share.':kind==='ticket'||kind==='document'?'Shared privately with TownTap support.':'Only the buyer and business owner can view this image.'}</Copy>
        <PhotoPicker album={{kind,recordId}} onSaved={()=>{if(proof)done(true);else void photos.refetch();}}/>
      </>}
      {sent&&<Copy>Delivery evidence uploaded.</Copy>}
      {a.feedback}
    </>}
  </>;
}
export function ApplicationPhotos({approved=false}:{approved?:boolean}){
  const enabled=useAdvanced();
  const target=useQuery({queryKey:['app-photo-target'],enabled,queryFn:()=>execute<{recordId:string}>('applicationTarget')});
  if(!enabled)return null;
  if(!target.data)return target.isError?<Button label="Retry photo setup" onPress={()=>void target.refetch()}/>:<Copy>Opening private photos…</Copy>;
  const recordId=target.data.recordId;
  return <>
    <Subtitle>{approved?'Unpublished shop photos':'Application photos'}</Subtitle>
    <Photos recordId={recordId} change publish={approved} kind="draftLogo" label="Business logo"/>
    <Photos recordId={recordId} change publish={approved} kind="draftCover" label="Cover image"/>
    <Photos recordId={recordId} change publish={approved} kind="draftGallery" label="Business photos"/>
    {!approved&&<Photos recordId={recordId} change kind="document" label="Verification documents"/>}
  </>;
}

// The client retains the chosen file until the server creates a valid parent record.
export function useQueuedPhoto(label:string){
  const [asset,set]=useState<Picker.ImagePickerAsset>();
  const [pending,retry]=useState<Album>();
  const [sending,wait]=useState(false);
  const [notice,note]=useState('');
  usePendingForm(!!asset);
  const send=async(album:Album)=>{
    if(!asset)return;
    wait(true);retry(album);
    try{
      await upload(asset,()=>{},undefined,album);
      note('Photo uploaded.');set(undefined);retry(undefined);
    }catch{note('The record was saved. Retry the photo here or open the saved record.');}
    finally{wait(false)}
  };
  const choose=async()=>{
    try{
      const res=await Picker.launchImageLibraryAsync({mediaTypes:['images'],quality:0.75,allowsEditing:true});
      if(res.canceled)return;
      if((res.assets[0].fileSize??0)>4194304){note('Choose a photo up to 4 MiB.');return;}
      note('');set(res.assets[0]);
    }catch{note('Photo picker unavailable. Check your permissions.');}
  };
  return {send,asset,busy:sending,pending,fields:<>
    {!pending&&<Button secondary label={label} disabled={sending} onPress={()=>void choose()}/>}
    {asset&&<><Image accessibilityLabel="Selected photo" source={{uri:asset.uri}} resizeMode="contain" style={{width:'100%',height:156}}/>
      {pending&&<Button label={sending?'Uploading…':'Retry photo upload'} disabled={sending} onPress={()=>void send(pending)}/>}
      <Button secondary label="Remove selected photo" disabled={sending} onPress={()=>{set(undefined);retry(undefined);note('')}}/></>}
    {!!notice&&<Copy>{notice}</Copy>}
  </>};
}
