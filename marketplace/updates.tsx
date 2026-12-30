import {useContext,useState} from 'react';
import {Platform} from 'react-native';
import {PendingForms} from './changes';
import {Button,Copy,Subtitle,useAction} from './ui';

export function UpdatesPanel(){
  const forms=useContext(PendingForms);
  const [ready,show]=useState(false);
  const [status,set]=useState('');
  const a=useAction();
  if(Platform.OS==='web'||__DEV__)return null;
  return <>
    <Subtitle>App updates</Subtitle>
    <Button secondary label={ready?'Restart to install':'Check for updates'} disabled={a.busy} onPress={()=>void a.run(async()=>{
      const updates=await import('expo-updates');
      if(!updates.isEnabled){set('This build requires an installer update.');return;}
      if(ready){
        if(forms?.size){set('Save pending changes before restarting.');return;}
        await updates.reloadAsync();
        return;
      }
      set('Checking for compatible updates…');
      try{
        const result=await updates.checkForUpdateAsync();
        if(result.isAvailable||result.isRollBackToEmbedded){
          const update=await updates.fetchUpdateAsync();
          if(update.isNew||update.isRollBackToEmbedded){
            show(true);set('Ready on next launch. Save your changes before restarting.');return;
          }
        }
        set('No updates available for this build.');
      }catch{set('Could not check for updates. Retry when connected.')}
    })}/>
    {!!status&&<Copy>{status}</Copy>}
    {a.feedback}
  </>;
}
