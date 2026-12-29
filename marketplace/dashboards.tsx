import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { usePalette, type SymbolName } from './elements';
import { usePreferences } from './preferences';
import { Subtitle, styles } from './ui';

export function Persona({name,email,role,edit}:{name:string;email:string;role:string;edit:()=>void}){
  return <LinearGradient colors={['#202E68','#3E59CA']} start={{x:0,y:0}} end={{x:1,y:1}}
    style={{borderRadius:27,padding:22,overflow:'hidden',gap:17}}>
    <View style={{position:'absolute',right:-26,bottom:-78,width:215,height:215,borderRadius:110,borderColor:'#FFFFFF17',borderWidth:36}}/>
    <View style={{flexDirection:'row',alignItems:'center',gap:15}}>
      <View style={{width:58,height:58,borderRadius:20,backgroundColor:'#FFE1BC',justifyContent:'center',alignItems:'center'}}>
        <Text style={{fontSize:24,fontWeight:'800',color:'#332B4E'}}>{Array.from(name||email||'T')[0].toUpperCase()}</Text>
      </View>
      <View style={{flex:1,gap:4}}>
        <Text style={{fontSize:23,letterSpacing:-.6,fontWeight:'800',color:'white'}}>{name||'Your profile'}</Text>
        <Text style={{fontSize:14,color:'#E0E9FF'}}>{email}</Text>
      </View>
    </View>
    <View style={[styles.row,{justifyContent:'space-between'}]}>
      <Text style={{color:'#B3F8DE',fontWeight:'700',textTransform:'capitalize'}}>{role}</Text>
      <Pressable accessibilityRole="button" onPress={edit} style={{padding:13,borderRadius:17,backgroundColor:'#FFFFFF22'}}>
        <Text style={{color:'white',fontWeight:'700'}}>Edit profile  ↗</Text>
      </Pressable>
    </View>
  </LinearGradient>;
}

const icons:Record<string,SymbolName>={
  Requests:'file-tray-full-outline',Schedule:'calendar-outline', Listings:'pricetags-outline',Availability:'time-outline',
  'Business profile':'storefront-outline', Customers:'people-outline', Earnings:'wallet-outline', Reviews:'star-outline',
  Coupons:'ticket-outline',Team:'person-add-outline',Quotes:'documents-outline', Inventory:'cube-outline',
  Saved:'heart-outline',Bookings:'calendar-outline',Transactions:'receipt-outline',Messages:'chatbubbles-outline',
  Business:'storefront-outline',Deliveries:'bicycle-outline', Notifications:'notifications-outline', Account:'person-outline',
  'My reviews':'star-outline', Addresses:'location-outline', Orders:'bag-handle-outline',
};
export function Shortcuts({items,go}:{items:string[];go:(name:string)=>void}){
  const p=usePalette();
  const {dark,t}=usePreferences();
  return <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
    {items.map((item,i)=>{
      const tone=i%4;
      return <Pressable key={item} accessibilityRole="button" onPress={()=>go(item)}
        style={({pressed})=>({width:'48%',minHeight:84,borderWidth:1,borderColor:p.line,borderRadius:21,backgroundColor:p.paper,padding:13,
          justifyContent:'space-between',gap:10,opacity:pressed?.65:1})}>
        <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
          <View style={{padding:9,borderRadius:14,backgroundColor:(dark?['#303C70','#174542','#542E45','#463826']:['#E9EFFF','#D9F7EF','#FFEAF0','#FFF1D9'])[tone]}}>
            <Ionicons name={icons[item]??'grid-outline'} color={(dark?['#B6CAFF','#79E0CB','#FFA7C8','#FFD187']:['#394FC7','#087262','#B32663','#975111'])[tone]} size={21}/>
          </View>
          <Ionicons name="arrow-forward" color={p.note} size={16}/>
        </View>
        <Text style={{color:p.ink,fontSize:15,fontWeight:'700'}}>{t(item)}</Text>
      </Pressable>;
    })}
  </View>;
}

export type Summary = {bookings:number;orders:number;completedBookings:number;completedOrders:number};
export function Overview({data,shop}:{data:Summary;shop:string}){
  const count=data.orders+data.bookings;
  const completed=data.completedBookings+data.completedOrders;
  const share=count?Math.round(100*completed/count):0;
  return <LinearGradient colors={['#1D2B60','#394EBD']} start={{x:0,y:0}} end={{x:1,y:1}} style={{padding:21,borderRadius:26,gap:18}}>
    <View style={{gap:5}}>
      <Text style={{color:'#C6D7FF',fontSize:11,fontWeight:'700',letterSpacing:1.6}}>LAST 30 DAYS</Text>
      <Text style={{fontSize:24,fontWeight:'800',letterSpacing:-.65,color:'white'}}>{shop}</Text>
    </View>
    <View style={{flexDirection:'row',alignItems:'center',gap:14}}>
      <View style={{flex:1}}>
        <Text style={{fontSize:42,fontWeight:'800',letterSpacing:-1.5,color:'white'}}>{count}</Text>
        <Text style={{color:'#D8E1FF',fontSize:14}}>Total requests</Text>
        <Text style={{color:'#90EFCC',fontSize:14,fontWeight:'700',marginTop:7}}>{completed} completed</Text>
      </View>
      <View style={{width:102,height:102,justifyContent:'center',alignItems:'center'}}>
        <Svg width={102} height={102} style={{position:'absolute'}}>
          <Circle cx={51} cy={51} r={43} stroke="#FFFFFF30" strokeWidth={10} fill="none"/>
          {share>0&&<Circle cx={51} cy={51} r={43} stroke="#77E9BE" strokeWidth={10} strokeLinecap="round" strokeDasharray={[2*Math.PI*43*share/100,2*Math.PI*43]} transform="rotate(-90 51 51)" fill="none"/>}
        </Svg>
        <Text style={{color:'white',fontWeight:'800',fontSize:22}}>{count?share+'%':'—'}</Text>
      </View>
    </View>
    <View style={{flexDirection:'row',gap:12}}>
      {(['orders','bookings'] as const).map((key,i)=><View key={key} style={{flex:1,gap:4,padding:13,borderRadius:17,backgroundColor:'#FFFFFF19'}}>
        <Ionicons name={i?'calendar-outline':'bag-handle-outline'} color={i?'#99F7DC':'#FFCF8D'} size={22}/>
        <Text style={{color:'white',fontWeight:'800',fontSize:23}}>{data[key]}</Text>
        <Text style={{color:'#E1E9FF',textTransform:'capitalize'}}>{key}</Text>
      </View>)}
    </View>
  </LinearGradient>;
}
export function StepBar({index,steps}:{index:number;steps:string[]}){
  const p=usePalette();
  return <View style={{gap:9}}>
    <View style={styles.row}>
      <Text style={{color:p.accent,fontWeight:'800'}}>{index+1} / {steps.length}</Text><Subtitle>{steps[index]}</Subtitle>
    </View>
    <View style={{flexDirection:'row',gap:5}}>{steps.map((name,i)=><View key={name} style={{height:5,borderRadius:4,flex:1,backgroundColor:i<=index?p.accent:p.line}}/>)}</View>
  </View>;
}
