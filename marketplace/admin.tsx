import { useInfiniteQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import * as Application from 'expo-application';
import { execute, type Row } from './backend';
import { useInvalidation,useRow } from './realtime';
import { Button, Card, Copy, Field, Rows, styles, Subtitle, Title, useAction } from './ui';
import { Choice, Line, Strip } from './elements';

type Setting=Row & {notice:string;banner?:string;maintenance:boolean;minimumBuild:number;latestBuild:number};
export function PlatformNotice({admin=false}:{admin?:boolean}){
  const cfg=useRow<Setting>('marketplace_settings','mobile');
  const [dismiss,set]=useState(false);
  const build=Number(Application.nativeBuildVersion);
  if(!cfg.data)return null;
  const required=build>0&&build<cfg.data.minimumBuild;
  const optional=build>0&&build<cfg.data.latestBuild;
  return <>
    {cfg.data.maintenance&&<Card><Title>Maintenance</Title><Copy>{cfg.data.notice}</Copy></Card>}
    {(required||optional&&!dismiss)&&<Card><Subtitle>{required?'Update required':'Update available'}</Subtitle>
      <Copy>{cfg.data.notice}</Copy><Button label="Check releases" onPress={()=>void Linking.openURL('https://github.com/abhinav28birajdar/TownTap/releases').catch(()=>{})}/>
      {!required&&<Button label="Later" secondary onPress={()=>set(true)}/>}</Card>}
    {cfg.data.banner&&!admin?<Card><Subtitle>{cfg.data.banner}</Subtitle></Card>:null}
  </>;
}
const reports={
  business_private:'Provider applications',business_members:'Staff oversight',categories:'Categories',services:'Services',products:'Products',
  bookings:'Bookings',orders:'Orders and delivery',refund_requests:'Refund decisions',inventory_movements:'Stock movements',
  reviews:'Published reviews',coupons:'Promotions',support_tickets:'Support and disputes',notifications:'Notification activity',
  push_queue:'Delivery jobs',audit_logs:'Audit history',
};
type Kind=keyof typeof reports;
type ReportRow=Row & Record<string,string|number|boolean>;
function CategoryForm({item}:{item?:ReportRow}){
  const [name,set]=useState(String(item?.name??''));
  const [parentId,parent]=useState(String(item?.parentId??''));
  const [reason,explain]=useState('');
  const a=useAction();
  return <Card><Subtitle>{item?'Edit category':'Add category'}</Subtitle>
    <Field label="Category name" value={name} onChangeText={set} maxLength={100}/>
    <Field label="Parent ID for subcategory (optional)" value={parentId} onChangeText={parent} autoCapitalize="none"/>
    <Field label="Reason" value={reason} onChangeText={explain} maxLength={500}/>
    <Button label="Save category" disabled={a.busy||!name.trim()||reason.trim().length<5} onPress={()=>void a.send('editCategory',{name,parentId,reason,...(item?{recordId:item.$id}:{})})}/>{a.feedback}</Card>;
}
function ReportList({kind}:{kind:Kind}){
  const [search,set]=useState('');
  const [focus,select]=useState<ReportRow>();
  const [adding,add]=useState(false);
  useInvalidation(kind);
  const rows=useInfiniteQuery({queryKey:['rows',kind,'admin'],initialPageParam:'',
    queryFn:({pageParam})=>execute<{total:number;rows:ReportRow[]}>('adminReport',{kind,cursor:pageParam}),
    getNextPageParam:page=>page.rows.length===25?page.rows.at(-1)?.$id:undefined});
  const data=rows.data&&{...rows.data,pages:rows.data.pages.map(page=>({...page,rows:page.rows.filter(r=>Object.values(r).some(v=>String(v).toLowerCase().includes(search.trim().toLowerCase())))}))};
  if(focus)return <><Button label="Back to report" secondary onPress={()=>select(undefined)}/><Card><Subtitle>{reports[kind]}</Subtitle>
    {Object.entries(focus).map(([k,v])=><Copy key={k}>{k.replace('$','')} · {String(v)}</Copy>)}</Card>
    {kind==='categories'&&<CategoryForm item={focus}/>}</>;
  return <><Title>{reports[kind]}</Title>
    <Copy>{rows.data?.pages[0]?.total??'…'} records</Copy>
    <Field label="Search loaded records" value={search} onChangeText={set}/>
    {kind==='categories'&&<><Button secondary label={adding?'Cancel':'Add category'} onPress={()=>add(!adding)}/>{adding&&<CategoryForm/>}</>}
    <Rows query={{...rows,data}} empty="No matching records." render={r=><Line icon="document-text-outline"
      label={String(r.name??r.subject??r.code??r.action??r.$id)} hint={[r.status??r.state??r.role??'',new Date(r.$createdAt).toLocaleDateString()].filter(Boolean).join(' · ')} onPress={()=>select(r)}/>}/></>;
}
function Config({initial}:{initial?:Setting}){
  const [minimumBuild,min]=useState(String(initial?.minimumBuild??1));
  const [latestBuild,latest]=useState(String(initial?.latestBuild??1));
  const [maintenance,pause]=useState(initial?.maintenance??false);
  const [notice,message]=useState(initial?.notice??'');
  const [banner,title]=useState(initial?.banner??'');
  const [reason,why]=useState('');
  const [confirm,ask]=useState(false);
  const a=useAction();
  return <Card><Title>Platform settings</Title>
    <Field label="Public banner" value={banner} onChangeText={title} maxLength={180}/>
    <Field label="Maintenance or update notice" value={notice} onChangeText={message} maxLength={360}/>
    <Choice label={maintenance?'Maintenance enabled':'Open for requests'} selected={maintenance} choose={()=>pause(!maintenance)}/>
    <Field label="Minimum mobile build" value={minimumBuild} onChangeText={min} keyboardType="number-pad"/>
    <Field label="Latest mobile build" value={latestBuild} onChangeText={latest} keyboardType="number-pad"/>
    <Field label="Audit reason" value={reason} onChangeText={why} maxLength={500}/>
    {confirm&&<Copy>Publishing affects every connected device. Confirm the new settings and recovery path.</Copy>}
    <Button label={confirm?'Confirm publication':'Review settings'} disabled={a.busy||reason.trim().length<5||!notice.trim()} onPress={()=>{
      if(!confirm)ask(true);else void a.send('platformSettings',{notice,banner,maintenance,reason,minimumBuild:Number(minimumBuild),latestBuild:Number(latestBuild)}).then(()=>ask(false));
    }}/>{confirm&&<Button label="Cancel" secondary onPress={()=>ask(false)}/>}{a.feedback}</Card>;
}
export function AdminPanel({approvals,support}:{approvals:React.ReactNode;support:React.ReactNode}){
  const [section,set]=useState('Overview');
  const [kind,choose]=useState<Kind>();
  const cfg=useRow<Setting>('marketplace_settings','mobile');
  return <>
    <Strip>{['Overview','Approvals','Support','Settings'].map(s=><Choice key={s} label={s} selected={s===section} choose={()=>{set(s);choose(undefined);}}/>)}</Strip>
    {section==='Approvals'?approvals:section==='Support'?support:section==='Settings'?
      cfg.isSuccess?<Config initial={cfg.data??undefined}/>:<Button label="Reload settings" onPress={()=>void cfg.refetch()}/>:
      kind?<><Button label="All reports" secondary onPress={()=>choose(undefined)}/><ReportList kind={kind}/></>:<>
        <Title>Administration</Title><Copy>Administrative access requires a verified account and MFA. Reports omit customer addresses and private messages.</Copy>
        <View style={styles.row}>{(Object.keys(reports) as Kind[]).map(k=><View key={k} style={{width:Platform.OS==='web'?'48%':'100%'}}>
          <Line label={reports[k]} icon="stats-chart-outline" onPress={()=>choose(k)}/></View>)}</View></>}
  </>;
}
