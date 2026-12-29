import { useState } from 'react';
import type { Business } from './backend';
import { coordinate } from './map-model';
import PinMap from './pin-map';
import { Choice, Strip } from './elements';
import { Button, Card, Copy, Subtitle } from './ui';
import { Directions } from './personal';

export default function ExploreMap({rows,open}:{rows:Business[];open:(row:Business)=>void}){
  const [focus,choose]=useState('');
  const pins=rows.flatMap(row=>{
    const point=coordinate(row.longitude,row.latitude);
    return point?[{point,id:row.$id,name:row.name,row}]:[];
  });
  const active=pins.find(pin=>pin.id===focus)??pins[0];
  if(!active)return <Copy>No map pins in these results. Browse the list or change your filters.</Copy>;
  return <Card>
    <Strip><Choice label={'All · '+pins.length} selected={!pins.some(pin=>pin.id===focus)} choose={()=>choose('')}/>
      {pins.map(pin=><Choice key={pin.id} icon="location-outline" label={pin.name} selected={pin.id===focus} choose={()=>choose(pin.id)}/>)}</Strip>
    <PinMap pins={pins.map(({id,point,name})=>({id,point,name}))} focus={focus} onPin={choose}/>
    <Subtitle>{active.name}</Subtitle><Copy>{active.row.area||active.row.description}</Copy>
    <Button label="View business" onPress={()=>open(active.row)}/>
    <Directions destination={active.point[1]+','+active.point[0]}/>
  </Card>;
}
