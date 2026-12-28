import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { useEffect, useState } from 'react';
import { Linking, Pressable, Text, TextInput, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { catalogKey, databaseId, tables, type Business, type Category, type Offering, type Review, type Row } from './backend';
import { useRows } from './realtime';
import { Query } from './sdk';
import { HighStreet } from './town-header';
import ExploreMap from './explore-map';
import { Badge, Heading, Strip, Choice, Round, usePalette, type SymbolName } from './elements';
import { Button, Card, Copy, Field, price, Rows, styles, Subtitle, useAction } from './ui';
import { Coupons } from './commerce';

export function useSavedList(name:string,uid:string,limit=15) {
  const key=[catalogKey(),uid,name].join('|');
  const client=useQueryClient();
  const queryKey=['local',key];
  const state=useQuery({queryKey,staleTime:Infinity,queryFn:async()=>{
    const raw=await AsyncStorage.getItem(key);
    const values:unknown=raw?JSON.parse(raw):[];
    return Array.isArray(values)?values.filter((s):s is string=>typeof s==='string').slice(0,limit):[];
  }});
  const save=(values:string[])=>{
    const list=[...new Set(values.filter(Boolean))].slice(0,limit);
    client.setQueryData(queryKey,list);
    void AsyncStorage.setItem(key,JSON.stringify(list)).catch(()=>void state.refetch());
  };
  const list=state.data??[];
  return {list,save,remember:(value:string)=>save([value,...list]),toggle:(value:string)=>save(list.includes(value)?list.filter(s=>s!==value):[value,...list])};
}
function symbol(name:string):SymbolName {
  if(/beauty|hair|salon/i.test(name))return 'cut-outline';
  if(/electric|repair|plumb/i.test(name))return 'construct-outline';
  if(/fitness|health|yoga/i.test(name))return 'fitness-outline';
  if(/pet/i.test(name))return 'paw-outline';
  if(/tutor|education/i.test(name))return 'school-outline';
  if(/clean/i.test(name))return 'sparkles-outline';
  if(/food|cater|bak/i.test(name))return 'restaurant-outline';
  if(/car|transport/i.test(name))return 'car-outline';
  return 'storefront-outline';
}
export function Interests({uid}:{uid:string}){
  const cats=useRows<Category>('categories');
  const prefs=useSavedList('interests',uid,36);
  return <><Subtitle>My interests</Subtitle><Copy>Choose categories to prioritize on this device.</Copy>
    <Rows query={cats} empty="No categories available." render={c=>
      <Choice label={c.name} icon={symbol(c.name)} selected={prefs.list.includes(c.$id)} choose={()=>prefs.toggle(c.$id)}/>}/></>;
}
type Props={open:(b:Business)=>void;listBusiness:()=>void;guest?:boolean;uid?:string;home?:boolean;initialArea?:string};
type Details={low?:number;rating?:number;names:string[];count:number};
export function Discover({open,listBusiness,guest=false,uid='guest',home=false,initialArea=''}:Props){
  const p=usePalette();
  const searches=useSavedList('search',uid,8);
  const recent=useSavedList('history',uid);
  const interests=useSavedList('interests',uid,36);
  const [query,setQuery]=useState('');
  const [search,submit]=useState('');
  const [area,setArea]=useState(initialArea);
  const [category,pick]=useState('');
  const [full,expand]=useState(false);
  const [details,show]=useState(false);
  const [view,select]=useState('List');
  const [sort,order]=useState(home?'Recommended':'Newest');
  const [max,setMax]=useState('');
  const [active,setActive]=useState(false);
  const [compare,setCompare]=useState<string[]>([]);
  const [point,center]=useState<Location.LocationObjectCoords>();
  const [radius,setRadius]=useState(10);
  const action=useAction();
  const cats=useRows<Category>('categories');
  const items=cats.data?.pages.flatMap(page=>page.rows)??[];
  const parent=items.find(i=>i.$id===category)?.parentId||category;
  const children=items.filter(i=>i.parentId===parent&&Boolean(parent));
  const choices=items.filter(c=>!c.parentId);
  useEffect(()=>{const task=setTimeout(()=>submit(query.trim().toLowerCase()),250);return()=>clearTimeout(task);},[query]);
  const ids=category?[category,...(category===parent?children.map(c=>c.$id):[])]:[];
  const filters=ids.length?[Query.equal('categoryId',ids)]:[];
  if(point)filters.push(Query.between('latitude',Math.max(-90,point.latitude-radius/110),Math.min(90,point.latitude+radius/110)));
  const providers=useRows<Business>('businesses',filters);
  const all=providers.data?.pages.flatMap(page=>page.rows)??[];
  const keys=all.map(b=>b.$id).slice(0,100);
  const info=useQuery({queryKey:['listingDetails',keys],enabled:keys.length>0,staleTime:30000,queryFn:async()=>{
    const data:Record<string,Details>={};
    const get=<T extends Row,>(tableId:string)=>tables.listRows<T>({databaseId,tableId,total:false,
      queries:[Query.equal('businessId',keys),...(tableId==='reviews'?[]:[Query.equal('active',true)]),Query.limit(100)]});
    const [services,products,reviews]=await Promise.all([get<Offering>('services'),get<Offering>('products'),get<Review>('reviews')]);
    for(const key of keys){
      const offers=[...services.rows,...products.rows].filter(i=>i.businessId===key);
      const ratings=reviews.rows.filter(r=>r.businessId===key);
      data[key]={names:offers.map(i=>i.name),low:offers.length?Math.min(...offers.map(i=>i.priceMinor)):undefined,count:ratings.length,
        rating:ratings.length?ratings.reduce((s,r)=>s+r.rating,0)/ratings.length:undefined};
    }
    return data;
  }});
  function distance(b:Business){
    if(!point||b.latitude==null||b.longitude==null)return Infinity;
    const rad=Math.PI/180;
    const chord=Math.sin((b.latitude-point.latitude)*rad/2)**2+Math.cos(point.latitude*rad)*Math.cos(b.latitude*rad)*Math.sin((b.longitude-point.longitude)*rad/2)**2;
    return 12742*Math.asin(Math.sqrt(Math.min(1,chord)));
  }
  const detailsOf=(b:Business)=>info.data?.[b.$id];
  const matched=all.filter(b=>(!search||[b.name,b.description,...(detailsOf(b)?.names??[])].some(s=>s.toLowerCase().includes(search)))&&
    (!area.trim()||[b.area,b.name,b.description].some(s=>s?.toLowerCase().includes(area.trim().toLowerCase())))&&
    (!active||b.accepting!==false)&&(!max||(detailsOf(b)?.low??Infinity)<=Number(max)*100)&&
    (!point||distance(b)<=radius)&&(view!=='History'||recent.list.includes(b.$id))&&(view!=='Compare'||compare.includes(b.$id)));
  matched.sort((a,b)=>view==='History'?recent.list.indexOf(a.$id)-recent.list.indexOf(b.$id)
    :sort==='Price'?(detailsOf(a)?.low??Infinity)-(detailsOf(b)?.low??Infinity)
    :sort==='Rating'?(detailsOf(b)?.rating??0)-(detailsOf(a)?.rating??0)
    :sort==='Distance'?distance(a)-distance(b)
    :sort==='Recommended'?Number(interests.list.includes(b.categoryId))-Number(interests.list.includes(a.categoryId))|| (detailsOf(b)?.count??0)-(detailsOf(a)?.count??0):0);
  const data=providers.data&&{...providers.data,pages:[{...providers.data.pages[0],rows:matched}]};
  const go=(b:Business)=>{recent.remember(b.$id);searches.remember(query.trim());open(b);};
  const selectCategory=(id:string)=>{pick(id);expand(false);setQuery('');};
  const suggestions=[...new Set([...items.map(c=>c.name),...all.map(b=>b.name),...all.flatMap(b=>detailsOf(b)?.names??[])])].filter(s=>s.toLowerCase().includes(search)).slice(0,5);
  return <>
    <Heading first={home?'Find your':'Explore'} accent={home?'local':'nearby'} second={home?'experts':'services'}/>
    <View style={styles.row}><View style={{flex:1,flexDirection:'row',backgroundColor:p.paper,alignItems:'center',gap:9,paddingHorizontal:16,borderRadius:32}}>
      <Ionicons name="search" color={p.note} size={21}/>
      <TextInput accessibilityLabel="Search shops and services" style={{flex:1,minHeight:54,color:p.ink,fontSize:15}} placeholderTextColor={p.note} placeholder="Search shops and services"
        value={query} onChangeText={setQuery} returnKeyType="search" onSubmitEditing={()=>searches.remember(query.trim())}/>
      {query.length>0&&<Round icon="close" label="Clear search" onPress={()=>setQuery('')}/>}</View>
      <Round icon="options-outline" label="Filters and sorting" onPress={()=>show(!details)}/></View>
    {search&&suggestions.length>0?<Strip>{suggestions.map(s=><Choice key={s} label={s} selected={false} choose={()=>{
      const cat=items.find(c=>c.name===s);if(cat)selectCategory(cat.$id);else setQuery(s);searches.remember(s);
    }}/>)}</Strip>:null}
    {details&&<Card>
      <Subtitle>Filter and sort</Subtitle>
      <Field label="City or service area" value={area} onChangeText={setArea}/>
      <Field label="Maximum starting price (₹)" keyboardType="number-pad" value={max} onChangeText={s=>setMax(s.replace(/\D/g,''))}/>
      <Strip>{['Newest','Recommended','Price','Rating',...(point?['Distance']:[])].map(i=><Choice label={i} key={i} selected={sort===i} choose={()=>order(i)}/>)}</Strip>
      <Choice label="Accepting new requests" selected={active} choose={()=>setActive(!active)}/>
      <Button label={point?'Show all areas':'Use my location'} disabled={action.busy} onPress={()=>{
        if(point){center(undefined);order('Newest');return;}
        void action.run(async()=>{
          if(!await Location.hasServicesEnabledAsync())throw new Error('Location is off. Enable it or use a city instead.');
          if(!(await Location.requestForegroundPermissionsAsync()).granted)throw new Error('Location permission denied. You can still search by city.');
          center((await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced})).coords);order('Distance');
        });
      }}/>
      {point&&<Strip>{[1,2,5,10,20].map(n=><Choice label={n+' km'} key={n} selected={n===radius} choose={()=>setRadius(n)}/>)}</Strip>}
      {action.feedback}
      {action.feedback&&<Button secondary label="Open settings" onPress={()=>void Linking.openSettings().catch(()=>{})}/>}
      {searches.list.length>0&&<><Subtitle>Recent searches</Subtitle><Strip>{searches.list.map(s=><Choice key={s} label={s} selected={s===query} choose={()=>setQuery(s)}/>)}</Strip>
        <Button label="Clear history" secondary onPress={()=>{searches.save([]);recent.save([]);}}/></>}
      <Button secondary label="Reset filters" onPress={()=>{setArea('');setMax('');center(undefined);setActive(false);order('Newest');selectCategory('');select('List');}}/>
      <Button label="View results" onPress={()=>show(false)}/></Card>}
    <View style={styles.row}><View style={{flex:1}}><Subtitle>Categories</Subtitle></View><Choice label={full?'Collapse':'View all'} selected={full} choose={()=>expand(!full)}/></View>
    {cats.isError?<Button label="Retry categories" secondary onPress={()=>void cats.refetch()}/>:
      full?<View style={styles.row}>{items.map(c=><Choice key={c.$id} label={c.name} selected={category===c.$id} icon={symbol(c.name)} choose={()=>selectCategory(c.$id)}/>)}</View>:
      <Strip><Choice icon="grid-outline" label="All" selected={!category} choose={()=>selectCategory('')}/>
        {choices.map(c=><Choice key={c.$id} label={c.name} icon={symbol(c.name)} selected={parent===c.$id} choose={()=>selectCategory(c.$id)}/>)}</Strip>}
    {cats.hasNextPage&&<Button secondary label="More categories" onPress={()=>void cats.fetchNextPage()}/>}
    {children.length>0&&<Strip>{children.map(c=><Choice key={c.$id} label={c.name} selected={category===c.$id} choose={()=>selectCategory(c.$id)}/>)}</Strip>}
    <Strip>{['List','Map','History','Compare','Offers'].map((type,i)=><Choice key={type} label={type} icon={(['list','map-outline','time-outline','git-compare-outline','pricetag-outline'] as const)[i]} selected={view===type} choose={()=>select(type)}/>)}</Strip>
    {view==='Offers'?<Coupons/>:<>
      {view==='Map'&&<ExploreMap rows={matched} open={go}/>}
      {view==='Compare'&&<Copy>Select up to three businesses in the list to compare their current listings.</Copy>}
      {info.isError && <Button secondary label="Retry prices and ratings" onPress={()=>void info.refetch()}/>}
      {keys.length>0&&<Copy>Search and sort use loaded results and up to 100 recent listings per type. Recommendations prioritize interests and reviews.</Copy>}
      {providers.isSuccess&&!all.length&&!ids.length&&!point&&view==='List'?
        <LinearGradient colors={['#255BB7','#76AAF1']} style={{paddingTop:20,borderRadius:28,overflow:'hidden'}}>
          <View style={{paddingHorizontal:20,gap:10}}><Text style={{color:'white',fontSize:24,fontWeight:'700'}}>Be the first business here</Text>
          <Text style={{color:'white',fontSize:16,lineHeight:23}}>No businesses have published listings yet. Apply to offer your services locally.</Text>
          <Button label={guest?'Sign in to list a business':'List your business'} secondary onPress={listBusiness}/></View><HighStreet/></LinearGradient>:
      <Rows query={{...providers,data}} empty={view==='History'?'No recent businesses in these results.':'No matching businesses. Try another category or change your filters.'} render={b=>
        <Card><View style={styles.row}><Badge icon={symbol(items.find(c=>c.$id===b.categoryId)?.name??'')}/>
          <View style={{flex:1}}><Subtitle>{b.name}</Subtitle><Copy>{b.area||'Local business'}{point?' · '+distance(b).toFixed(1)+' km':''}</Copy></View>
          <Round label="View business" icon="arrow-up-outline" onPress={()=>go(b)}/></View>
          <Copy>{b.description}</Copy>
          <Copy>{detailsOf(b)?.low!=null?'From '+price(detailsOf(b)!.low!):'View listings'}{detailsOf(b)?.rating?' · ★ '+detailsOf(b)?.rating?.toFixed(1):''}{b.experience!=null?' · '+b.experience+' years':''}</Copy>
          <View style={styles.row}><Button label="View business" onPress={()=>go(b)}/>
            <Pressable accessibilityRole="checkbox" accessibilityState={{checked:compare.includes(b.$id)}} onPress={()=>setCompare(compare.includes(b.$id)?compare.filter(id=>id!==b.$id):[...compare,b.$id].slice(-3))} style={{padding:12}}>
              <Text style={{color:p.accent}}>{compare.includes(b.$id)?'✓ Comparing':'Compare'}</Text></Pressable></View>
        </Card>}/>}
    </>}
  </>;
}
