import {AppState} from 'react-native';
import {useState,useEffect} from 'react';
import * as GPS from 'expo-location';
import {useQuery} from '@tanstack/react-query';
import {execute,type MarketRecord} from './backend';
import {useAdvanced} from './access';
import {Button,Card,Copy,Subtitle,useAction} from './ui';
import {coordinate} from './map-model';
import PinMap from './pin-map';

type Update={latitude:number;longitude:number;at:string};
export function VisitTracking({row,customer,staff}:{row:MarketRecord;customer:boolean;staff:boolean}){
  const available=useAdvanced();
  const [sharing,start]=useState(false);
  const [error,note]=useState('');
  const a=useAction();
  const active=available&&row.visit==='home'&&!!row.staffId&&['confirmed','in_progress'].includes(row.status);
  const recordId=row.$id;
  const query=useQuery({queryKey:['visit-position',recordId],queryFn:()=>execute<Update|null>('visitPosition',{recordId}),enabled:active&&customer,refetchInterval:20000,retry:false,gcTime:0});
  const [now,tick]=useState(Date.now());
  useEffect(()=>{
    if(!active||!customer)return;
    const timer=setInterval(()=>tick(Date.now()),1000);
    return ()=>clearInterval(timer);
  },[active,customer]);
  useEffect(()=>{
    if(!active||!staff||!sharing)return;
    let stopped=false;
    let pending:Promise<unknown>|undefined;
    let timer:ReturnType<typeof setTimeout>;
    const update=async()=>{
      try{
        const point=await GPS.getCurrentPositionAsync({accuracy:GPS.Accuracy.Balanced});
        if(stopped)return;
        pending=execute('visitUpdate',{recordId,latitude:point.coords.latitude,longitude:point.coords.longitude,capturedAt:point.timestamp});
        await pending;
        if(!stopped)timer=setTimeout(()=>void update(),30000);
      }catch{if(!stopped){note('Sharing stopped. Check location and your connection.');start(false)}}
    };
    const listener=AppState.addEventListener('change',state=>{if(state!=='active'){stopped=true;start(false)}});
    void update();
    return ()=>{
      listener.remove();stopped=true;clearTimeout(timer);
      void Promise.resolve(pending).catch(()=>{}).then(()=>execute('visitStop',{recordId})).catch(()=>{});
    };
  },[active,staff,sharing,recordId]);
  if(!active||!(customer||staff))return null;
  const position=query.data;
  const valid=!query.isError&&position&&Math.max(Date.now(),now)-Date.parse(position.at)<90000?coordinate(position.longitude,position.latitude):undefined;
  return <Card><Subtitle>Visit tracking</Subtitle>
    {staff?<><Copy>Share your location with this customer while this visit is open on screen. The last pin expires in 90 seconds.</Copy>
      <Button disabled={a.busy} secondary={sharing} label={sharing?'Stop visit sharing':'Share trip to customer'} onPress={()=>{
        if(sharing){start(false);return}
        void a.run(async()=>{
          if(!(await GPS.requestForegroundPermissionsAsync()).granted)throw new Error('Location permission is required.');
          note('');start(true);
        });
      }}/>{!!error&&<Copy>{error}</Copy>}{a.feedback}</>:
      valid?<><PinMap pins={[{id:'staff',point:valid,name:row.staffName||'Professional'}]} height={215}/>
        <Copy>Updated {new Date(position!.at).toLocaleTimeString()}</Copy></>:<Copy>Waiting for a current location from your professional.</Copy>}
    {customer&&<Button secondary label="Refresh visit" onPress={()=>void query.refetch()}/>}
  </Card>;
}
