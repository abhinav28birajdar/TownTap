import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';

function material(value){
  if(!/^[0-9a-f]{64}$/i.test(value??''))throw new Error('Provide a separate 32-byte backup key as 64 hex characters.');
  return Buffer.from(value,'hex');
}
export function sealSnapshot(snapshot,key){
  const iv=randomBytes(12);
  const cipher=createCipheriv('aes-256-gcm',material(key),iv);
  cipher.setAAD(Buffer.from('TownTap.snapshot.1'));
  const encrypted=Buffer.concat([cipher.update(JSON.stringify(snapshot),'utf8'),cipher.final()]);
  return {format:'TownTap.snapshot.1',nonce:iv.toString('base64'),tag:cipher.getAuthTag().toString('base64'),payload:encrypted.toString('base64')};
}
export function openSnapshot(record,key){
  if(record?.format!=='TownTap.snapshot.1')throw Error('Expected an encrypted TownTap snapshot.');
  const iv=Buffer.from(record.nonce,'base64'),tag=Buffer.from(record.tag,'base64');
  if(iv.length!==12||tag.length!==16)throw Error('Invalid backup header.');
  const cipher=createDecipheriv('aes-256-gcm',material(key),iv);
  cipher.setAAD(Buffer.from(record.format));
  cipher.setAuthTag(tag);
  return JSON.parse(Buffer.concat([cipher.update(Buffer.from(record.payload,'base64')),cipher.final()]).toString('utf8'));
}
