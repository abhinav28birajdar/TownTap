import {Linking} from 'react-native';
import {Button,Copy,useAction} from './ui';

export function SupportEmail({topic}:{topic:string}){
  const email=process.env.EXPO_PUBLIC_SUPPORT_EMAIL;
  const a=useAction();
  if(!email||!/^[-a-z0-9._+]+@[-a-z0-9.]+\.[a-z]{2,}$/i.test(email))return null;
  return <>
    <Copy>{email}</Copy>
    <Button secondary label="Email TownTap support" disabled={a.busy} onPress={()=>void a.run(()=>Linking.openURL(
      'mailto:'+email+'?subject='+encodeURIComponent('TownTap · '+topic)+'&body='+encodeURIComponent('Request date · '+new Date().toLocaleDateString()+'\n\n')
    ))}/>
    {a.feedback}
  </>;
}
