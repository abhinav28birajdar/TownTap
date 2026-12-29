import { useState } from 'react';
import * as GPS from 'expo-location';
import { coordinate, type Point } from './map-model';
import PinMap from './pin-map';
import { Button, Copy, Field, styles } from './ui';
import { Linking, Platform, View } from 'react-native';

export function Place({value,change,initial}:{value?:Point;change:(p?:Point)=>void;initial?:Point}){
  const [open,setOpen]=useState(!!value);
  const [notice,show]=useState('');
  const [working,wait]=useState(false);
  const [lat,setLat]=useState('');
  const [lng,setLng]=useState('');
  const choose=(point?:Point)=>{
    change(point);
    setLat('');setLng('');
    show('');
  };
  async function locate(){
    wait(true);
    try {
      if(Platform.OS==='android'&&!await GPS.hasServicesEnabledAsync()){
        await GPS.enableNetworkProviderAsync().catch(()=>{});
      }
      if(!await GPS.hasServicesEnabledAsync())throw new Error('Location is off. Turn it on or choose a point on the map.');
      if(!(await GPS.requestForegroundPermissionsAsync()).granted)throw new Error('Permission denied. You can place a pin manually.');
      let timer: ReturnType<typeof setTimeout> | undefined;
      const {coords}=await Promise.race([GPS.getCurrentPositionAsync({accuracy:GPS.Accuracy.High}),
        new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('Location timed out. Move near a window, retry or place a pin.')),18000);})])
        .finally(()=>clearTimeout(timer));
      const point=coordinate(coords.longitude,coords.latitude);
      if(!point)throw new Error('No valid GPS reading. Choose the point manually.');
      choose(point);setOpen(true);
    }catch(error){show(error instanceof Error?error.message:'Could not locate you.');}
    finally{wait(false);}
  }
  return <View style={styles.stack}>
    <View style={styles.row}>
      <Button secondary disabled={working} label={working?'Locating…':'Use my location'} onPress={()=>void locate()}/>
      <Button secondary label={open?'Hide map':'Choose on map'} onPress={()=>setOpen(!open)}/>
    </View>
    {!!notice&&<><Copy>{notice}</Copy>{Platform.OS!=='web'&&<Button secondary label="Open device settings" onPress={()=>void Linking.openSettings().catch(()=>show('Open device settings to check location permission.'))}/>}</>}
    {open&&<>
      <Copy>{value?'Tap to move your pin.':'Pan and zoom, then tap your exact location. The blue marker is only a starting point.'}</Copy>
      <PinMap select={choose} height={245} zoom={value?16:initial?13:4}
        pins={[{id:'pin',name:'Location',point:value??initial??[78.9,22.6],tone:value?'#E45931':'#4054D7'}]}/>
      <View style={styles.row}>
        <View style={{flex:1}}><Field label="Latitude" value={lat} placeholder={value?.[1].toFixed(5)} onChangeText={setLat} keyboardType="numbers-and-punctuation"/></View>
        <View style={{flex:1}}><Field label="Longitude" value={lng} placeholder={value?.[0].toFixed(5)} onChangeText={setLng} keyboardType="numbers-and-punctuation"/></View>
      </View>
      {(lat||lng)?<Button secondary label="Set coordinates" disabled={!lat.trim()||!lng.trim()} onPress={()=>{
        const point=coordinate(Number(lng),Number(lat));
        if(point)choose(point);else show('Check both coordinates.');
      }}/>:null}
    </>}
    {value&&<><Copy>Selected · {value[1].toFixed(5)}, {value[0].toFixed(5)}</Copy>
      <Button secondary label="Remove pin" onPress={()=>choose()}/></>}
  </View>;
}
