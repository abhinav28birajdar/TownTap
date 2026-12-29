import { useEffect, useState } from 'react';
import {Button, Copy} from './ui';

type More={hasNextPage:boolean;isFetchingNextPage:boolean;isFetchNextPageError:boolean;fetchNextPage:()=>Promise<unknown>};
export function useAllPages(query: More){
  const [running,set]=useState(false);
  const {hasNextPage,isFetchingNextPage,isFetchNextPageError,fetchNextPage}=query;
  useEffect(()=>{
    if(!running||isFetchingNextPage)return;
    if(isFetchNextPageError||!hasNextPage){set(false);return;}
    void fetchNextPage().catch(()=>set(false));
  },[running,hasNextPage,isFetchingNextPage,isFetchNextPageError,fetchNextPage]);
  const start=()=>{
    if(running)set(false);
    else if(isFetchNextPageError)void fetchNextPage().then(()=>set(true)).catch(()=>set(false));
    else set(true);
  };
  return {running,start,hasNextPage};
}
export function LoadAll({query,label}:{query:More;label:string}){
  const {running,start,hasNextPage}=useAllPages(query);
  if(!hasNextPage)return null;
  return <>{query.isFetchNextPageError&&<Copy>Earlier records could not load. Retry to complete this view.</Copy>}
    <Button secondary label={running?'Stop loading':label} onPress={start}/></>;
}
