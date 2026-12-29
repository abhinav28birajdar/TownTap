import { useEffect, useRef, useState } from 'react';
import type { Map as WebMap } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import { MapFrame, type LoadState } from './map-frame';
import { coordinate, routeData, styleUrl, viewport, type MapProps } from './map-model';
import { usePreferences } from './preferences';

export default function PinMap(props:MapProps) {
  const container=useRef<HTMLDivElement>(null);
  const stateRef=useRef(props);
  stateRef.current=props;
  const map=useRef<WebMap | null>(null);
  const {reducedMotion}=usePreferences();
  const [state,setState]=useState<LoadState>('loading');
  const [version,reload]=useState(0);
  const {pins,focus,height=298,zoom=15}=props;
  const data=JSON.stringify({pins,focus,route:props.route});
  const hasPins=!!pins.length;
  useEffect(()=>{
    if(!hasPins)return;
    let disposed=false;
    void import('maplibre-gl').then(gl=>{
      const root=container.current;
      if(!root||disposed)return;
      const m=map.current=new gl.Map({container:root, style:styleUrl,center:stateRef.current.pins[0].point,zoom,attributionControl:{compact:true}});
      m.addControl(new gl.NavigationControl({showCompass:false}));
      m.on('click',event=>{
        const point=coordinate(event.lngLat.wrap().lng,event.lngLat.lat);
        if(point)stateRef.current.select?.(point);
      });
      m.on('load',()=>{if(!disposed)setState('ready');});
      m.on('error',event=>{if(!disposed && !('sourceId' in event) && !m.isStyleLoaded())setState('error');});
    }).catch(()=>{if(!disposed)setState('error');});
    return ()=>{disposed=true;map.current?.remove();map.current=null;};
  },[version,hasPins,zoom]);
  useEffect(()=>{
    const m=map.current;
    if(!m||state!=='ready')return;
    let disposed=false;
    const cleanup:(()=>void)[]=[];
    void import('maplibre-gl').then(gl=>{
      if(disposed)return;
      const {pins,focus,onPin,route,select}=stateRef.current;
      const view=viewport(pins,focus);
      const duration=reducedMotion?0:360;
      if(view?.bounds)m.fitBounds(view.bounds,{padding:42,maxZoom:16,duration});
      else if(view?.center)m.easeTo({center:view.center,...(!select&&{zoom}),duration});
      if(route && route.length>1){
        m.addSource('route',{type:'geojson',data:routeData(route)});
        m.addLayer({id:'route-line',source:'route',type:'line',paint:{'line-color':'#4255DD','line-width':5}});
        cleanup.push(()=>{if(map.current===m){m.removeLayer('route-line');m.removeSource('route');}});
      }
      for(const pin of pins){
        const marker=new gl.Marker({color:pin.tone??(pin.id===focus?'#E45931':'#4054D7')}).setLngLat(pin.point).addTo(m);
        const element=marker.getElement();
        element.setAttribute('aria-label',pin.name);
        if(onPin){
          element.setAttribute('role','button');element.tabIndex=0;element.style.cursor='pointer';
          element.onclick=e=>{e.stopPropagation();stateRef.current.onPin?.(pin.id);};
          element.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();element.click();}};
        }
        cleanup.push(()=>marker.remove());
      }
    }).catch(()=>{if(!disposed)setState('error');});
    return ()=>{disposed=true;cleanup.forEach(fn=>fn());};
  },[data,reducedMotion,state,zoom]);
  if(!hasPins)return null;
  return <MapFrame state={state} point={(pins.find(pin=>pin.id===focus)??pins[0]).point} reset={()=>{setState('loading');reload(n=>n+1);}}>
    <div aria-label="Interactive map" ref={container} style={{height,width:'100%'}}/>
  </MapFrame>;
}
