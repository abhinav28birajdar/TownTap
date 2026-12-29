import { coordinate, type Point } from './map-model';
import PinMap from './pin-map';
import { Copy } from './ui';

export default function DeliveryMap({ longitude,latitude,select }: {longitude:number;latitude:number;select?:(point:Point)=>void}) {
  const point=coordinate(longitude,latitude);
  if(!point)return <Copy>Location unavailable. Check the coordinates.</Copy>;
  return <PinMap pins={[{id:'destination',name:'Map location',point}]} select={select} height={246}/>;
}
