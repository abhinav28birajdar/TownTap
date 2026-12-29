import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Alert, Platform } from 'react-native';

export const PendingForms=createContext<Set<symbol>|null>(null);

export function usePendingForm(changed:boolean){
  const forms=useContext(PendingForms);
  const key=useRef(Symbol('form')).current;
  useEffect(()=>{
    if(!changed||!forms)return;
    forms.add(key);
    const guard=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    if(Platform.OS==='web')window.addEventListener('beforeunload',guard);
    return ()=>{
      forms.delete(key);
      if(Platform.OS==='web')window.removeEventListener('beforeunload',guard);
    };
  },[forms,key,changed]);
}
export function useSavedForm(value:unknown){
  const now=JSON.stringify(value);
  const [saved,mark]=useState(now);
  usePendingForm(now!==saved);
  return ()=>mark(now);
}
export function confirmLeaving(forms:Set<symbol>,leave:()=>void){
  if(!forms.size){leave();return;}
  if(Platform.OS==='web'){
    if(window.confirm('Discard your unsaved changes?'))leave();
    return;
  }
  Alert.alert('Discard changes?','Your edits have not been saved.',[
    {text:'Keep editing',style:'cancel'},
    {text:'Discard',style:'destructive',onPress:leave},
  ]);
}
