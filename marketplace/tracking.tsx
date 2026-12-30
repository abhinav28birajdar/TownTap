import * as Speech from 'expo-speech';
import {AppState,Platform} from 'react-native';
import {useEffect,useRef,useState} from 'react';
import { useQuery } from '@tanstack/react-query';
import { execute, type Business, type Location, type MarketRecord } from './backend';
import { distanceKm } from './catalog';
import { useRow } from './realtime';
import { coordinate, type Pin, type Point } from './map-model';
import PinMap from './pin-map';
import { Button, Copy, Subtitle } from './ui';
import { Directions, Report } from './personal';

type Route = { steps?:{action:string;road:string;meters:number}[];points:Point[];distance:number;seconds:number;recordedAt:string };
export function Tracking({row,position,fresh,driver}:{row:MarketRecord;position?:Location|null;fresh:boolean;driver:boolean}) {
  const [spoken,voice]=useState(false);
  const [warning,warn]=useState('');
  const last=useRef('');
  const [show,toggle]=useState(false);
  const shop=useRow<Business>('businesses',row.businessId);
  const pickup=coordinate(shop.data?.longitude,shop.data?.latitude);
  const drop=coordinate(row.deliveryLongitude,row.deliveryLatitude);
  const courier=coordinate(position?.longitude,position?.latitude);
  const pins:Pin[]=[];
  if(pickup)pins.push({point:pickup,id:'shop',name:'Shop',tone:'#4054D7'});
  if(drop)pins.push({point:drop,id:'home',name:'Delivery',tone:'#05886E'});
  if(courier)pins.push({point:courier,id:'courier',name:'Courier',tone:fresh?'#DD5023':'#646D84'});
  const server=useQuery({queryKey:['capabilities'],queryFn:()=>execute<{deliveryRoutes?:boolean}>('capabilities'),staleTime:300000,retry:false});
  const route=useQuery({queryKey:['deliveryRoute',row.$id,position?.recordedAt],
    enabled:Boolean(fresh&&courier&&drop&&server.data?.deliveryRoutes),
    queryFn:()=>execute<Route>('deliveryRoute',{recordId:row.$id}), gcTime:0, retry:false, staleTime:30000});
  const current=fresh&&route.data?.recordedAt===position?.recordedAt?route.data:undefined;
  const valid=current&&current.points.every(([lng,lat])=>coordinate(lng,lat))?current:undefined;
  const first=valid?.steps?.[0], next=valid?.steps?.[1];
  useEffect(()=>{
    if(!spoken||!driver)return;
    const pause=AppState.addEventListener('change',state=>{if(state!=='active')voice(false)});
    return ()=>{pause.remove();last.current='';void Speech.stop().catch(()=>{});};
  },[spoken,driver]);
  useEffect(()=>{
    if(!spoken||!driver)return;
    if(!fresh||!first||!next){
      if(!fresh||route.isError){last.current='';void Speech.stop().catch(()=>{});}
      return;
    }
    const bucket=first.meters<=50?1:first.meters<=200?2:3;
    const key=[next.action,next.road,bucket].join('|');
    if(last.current===key)return;
    last.current=key;
    const fail=()=>{voice(false);warn('Voice unavailable. Open external navigation for guidance.')};
    const phrase='In '+Math.max(10,Math.round(first.meters/10)*10)+' metres, '+next.action+(next.road?' onto '+next.road:'');
    let current=true;
    void Speech.stop().then(()=>{if(current)Speech.speak(phrase,{language:'en-IN',onError:fail})}).catch(fail);
    return ()=>{current=false};
  },[first,next,spoken,fresh,driver,route.isError]);
  return <>
    {!!pins.length&&<>
      <PinMap pins={pins} route={valid?.points}/>
      <Copy>{[pickup?'Blue · pickup':'',drop?'Green · destination':'',courier?(fresh?'Orange · courier':'Grey · last seen'):''].filter(Boolean).join('   ')}</Copy>
    </>}
    {valid?<Subtitle>{(valid.distance/1000).toFixed(1)} km · about {Math.max(1,Math.round(valid.seconds/60))} min</Subtitle>
      :drop&&courier&&fresh?<Copy>{distanceKm({latitude:drop[1],longitude:drop[0]},position!).toFixed(1)} km in a straight line · Road ETA unavailable</Copy>:null}
    {!drop&&<Copy>This order has a written delivery address only.</Copy>}
    {!!warning&&<Copy>{warning}</Copy>}
    {driver&&Platform.OS!=='web'&&(spoken||!!next)&&<>
      <Button secondary label={spoken?'Mute directions':'Speak upcoming turns'} onPress={()=>{warn('');voice(!spoken)}}/>
      {spoken&&<Copy>Voice uses periodic route updates while this screen is open. Follow road signs and use navigation for continuous guidance.</Copy>}
    </>}
    {driver&&valid?.steps?.length?<><Button secondary label={show?'Hide route steps':'Show driving directions'} onPress={()=>toggle(!show)}/>
      {show&&<><Copy>Updated from the last shared location. Pull over to check directions.</Copy>
        {valid.steps.map((s,i)=><Copy key={i}>{i+1}. {s.action}{s.road?' · '+s.road:''} · {Math.round(s.meters)} m</Copy>)}</>}</>:null}
    {route.isError&&fresh&&<Button label="Retry directions" secondary onPress={()=>void route.refetch()}/>}
    {driver&&drop&&<Directions destination={drop[1]+','+drop[0]}/>}
    <Report subject={'Delivery issue '+row.$id}/>
  </>;
}
