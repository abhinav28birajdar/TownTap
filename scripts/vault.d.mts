import type {Snapshot} from './snapshot.ts';
export function sealSnapshot(snapshot:Snapshot,key:string):{format:string;nonce:string;tag:string;payload:string};
export function openSnapshot(record:unknown,key:string|undefined):Snapshot;
