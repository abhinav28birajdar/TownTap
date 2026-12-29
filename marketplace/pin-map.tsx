import { Camera, GeoJSONSource, Layer, Map, Marker, type CameraRef } from '@maplibre/maplibre-react-native';
import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MapFrame, type LoadState } from './map-frame';
import { coordinate, routeData, styleUrl, viewport, type MapProps } from './map-model';
import { usePreferences } from './preferences';

export default function PinMap({pins,focus,onPin,select,zoom=15,height=298,route}:MapProps) {
  const camera = useRef<CameraRef>(null);
  const [state, setState]=useState<LoadState>('loading');
  const [version,reload]=useState(0);
  const { reducedMotion }=usePreferences();
  const choosing=!!select;
  const view=JSON.stringify(viewport(pins,focus)) || '';
  useEffect(()=>{
    if(!view||state!=='ready')return;
    const frame=JSON.parse(view), duration=reducedMotion?0:360;
    if(frame.bounds)camera.current?.fitBounds(frame.bounds,{padding:{top:48,bottom:48,left:40,right:40},duration});
    else camera.current?.easeTo({center:frame.center, ...(!choosing && {zoom}), duration});
  },[state,view,zoom,reducedMotion,choosing]);
  if(!pins.length)return null;
  const current=pins.find(p=>p.id===focus)??pins[0];
  return <MapFrame state={state} point={current.point} reset={()=>{setState('loading');reload(v=>v+1);}}>
    <Map key={version} mapStyle={styleUrl} style={{width:'100%',height}}
      onDidFinishLoadingMap={()=>setState('ready')} onDidFailLoadingMap={()=>setState('error')}
      onPress={select?event=>{const [lng,lat]=event.nativeEvent.lngLat;const p=coordinate(lng,lat);if(p)select(p);}:undefined}>
      <Camera ref={camera} initialViewState={{center:current.point,zoom}}/>
      {route && route.length>1 && <GeoJSONSource id="delivery-route" data={routeData(route)}>
        <Layer type="line" id="route-line" paint={{'line-width':5,'line-color':'#4255DD'}}/>
      </GeoJSONSource>}
      {pins.map(pin=><Marker key={pin.id} id={pin.id} lngLat={pin.point} onPress={()=>onPin?.(pin.id)}>
        <View accessible accessibilityLabel={pin.name} style={{width:34,height:34,borderRadius:18,alignItems:'center',justifyContent:'center',
          borderWidth:3,borderColor:'#fff',backgroundColor:pin.tone??(focus===pin.id?'#E45931':'#4054D7')}}>
          <Ionicons name={pin.id==='courier'?'bicycle':pin.id==='home'?'home':'location'} size={18} color="#fff"/>
        </View>
      </Marker>)}
    </Map>
  </MapFrame>;
}
