import { useEffect, useState, type ReactNode } from 'react';
import { Linking, View } from 'react-native';
import { locationURL, type Point } from './map-model';
import { Button, Copy, styles } from './ui';
import { Skeleton } from './motion';

export type LoadState='loading'|'ready'|'error';
export function MapFrame({point, state, reset,children}:{point:Point;state:LoadState;reset:()=>void;children:ReactNode}){
  const [slow, setSlow] = useState(false);
  const [error, setError]=useState(false);
  useEffect(()=>{
    if(state!=='loading')return;
    const timer=setTimeout(()=>setSlow(true),12000);
    return ()=>clearTimeout(timer);
  },[state]);
  return <View style={{gap:9}}>
    <View style={{borderRadius:22,overflow:'hidden'}}>
      {children}
      {state==='loading'&&!slow&&<View pointerEvents="none" style={{position:'absolute',left:16,right:16,top:16}}><Skeleton count={1}/></View>}
    </View>
    {(state==='error'||(slow&&state==='loading'))&&<>
      <Copy>Map tiles are unavailable. Check your connection or open the selected point in a browser.</Copy>
      <Button secondary label="Reload map" onPress={()=>{setSlow(false);reset();}}/>
    </>}
    <View style={styles.row}>
      <Button secondary label="View location on OpenStreetMap" onPress={()=>void Linking.openURL(locationURL(point)).catch(()=>setError(true))}/>
      {error&&<Copy>Could not open the browser.</Copy>}
    </View>
    <Copy>OpenFreeMap · OpenMapTiles · © OpenStreetMap contributors</Copy>
  </View>;
}
