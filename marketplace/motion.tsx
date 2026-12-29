import { useEffect, useRef } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, View } from 'react-native';
import { usePreferences } from './preferences';

export function usePulse() {
  const pulse = useRef(new Animated.Value(0)).current;
  const { reducedMotion } = usePreferences();
  useEffect(() => {
    let active = true;
    const runner = Animated.loop(Animated.sequence([1, 0].map(toValue =>
      Animated.timing(pulse, { toValue, duration: 760, easing: Easing.inOut(Easing.quad),
        isInteraction: false, useNativeDriver: Platform.OS !== 'web' })
    )));
    const update = (reduce: boolean) => {
      if (!active) return;
      runner.stop();
      pulse.setValue(0);
      if (!reduce && !reducedMotion) { runner.reset(); runner.start(); }
    };
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', update);
    void AccessibilityInfo.isReduceMotionEnabled().then(update).catch(() => {});
    return () => { active = false; sub.remove(); runner.stop(); };
  }, [pulse, reducedMotion]);
  return pulse;
}

export function Skeleton({count = 2}: {count?:number}) {
  const value = usePulse();
  const {dark} = usePreferences();
  const backgroundColor = dark ? '#424E70' : '#D7E0F4';
  return <Animated.View accessibilityLabel="Loading" accessibilityRole="progressbar" style={{ gap: 12, opacity: value.interpolate({ inputRange:[0,1], outputRange:[0.56,1] }) }}>
    {Array.from({length:count},(_,i)=><View key={i} style={{ borderRadius:22, backgroundColor:dark?'#19213A':'#FFFFFF',padding:18,flexDirection:'row',gap:15,alignItems:'center' }}>
      <View style={{borderRadius:17,width:52,height:52,backgroundColor}}/>
      <View style={{flex:1,gap:10}}>
        <View style={{height:14,borderRadius:8,width:i%2?'55%':'73%',backgroundColor}}/>
        <View style={{height:10,borderRadius:5,width:'88%',backgroundColor}}/>
      </View>
    </View>)}
  </Animated.View>;
}

export function ProgressDots(){
  const pulse = usePulse();
  return <View accessibilityRole="progressbar" accessibilityLabel="Working" style={{flexDirection:'row',justifyContent:'center',padding:7,gap:7}}>
    {[0,1,2].map(i=><Animated.View key={i} style={{width:9,height:9,borderRadius:6,backgroundColor:['#5363F4','#31BDA4','#F69548'][i],
      transform:[{translateY:pulse.interpolate({inputRange:[0,0.25+i*.25,1],outputRange:[1,-6,1]})}]}}/>)}
  </View>;
}
