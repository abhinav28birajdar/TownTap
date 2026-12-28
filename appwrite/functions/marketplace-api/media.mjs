import {Client, TablesDB, Storage, ID, Permission, Role, Query} from 'node-appwrite';
import {InputFile} from 'node-appwrite/file';
import {getAvatar,updateAvatar,decodeAvatarImage} from './avatar.mjs';
import {stableId,requireValue,RequestError,conversationPeer} from './domain.mjs';

export function checkTransfer(grant, now=Date.now()) {
  requireValue(['avatar-write','avatar-read','chat-write','chat-read'].includes(grant?.purpose)
    && Date.parse(grant.expiresAt)>now && grant.userId,'Photo request expired.',403);
  if(grant.purpose.startsWith('chat-'))requireValue(['bookings','orders'].includes(grant.kind)&&grant.recordId,'Invalid conversation.',403);
}

async function cleanExpired(db,storage,databaseId,bucketId){
  const cutoff=new Date(Date.now()-60000).toISOString();
  const {rows}=await db.listRows({databaseId,tableId:'chat_photos',total:false,
    queries:[Query.lessThan('expiresAt',cutoff),Query.limit(20)]});
  for (const item of rows) {
    const key={databaseId,tableId:'chat_photos',rowId:item.$id};
    const fresh=await db.getRow(key);
    if(!fresh.expiresAt||Date.parse(fresh.expiresAt)>=Date.parse(cutoff))continue;
    try{await storage.deleteFile({bucketId,fileId:fresh.$id});}catch(e){if(e.code!==404)throw e;}
    await db.deleteRow(key);
  }
}

export default async function media({req,res,error}){
  const headers={'cache-control':'no-store','access-control-allow-origin':'*','access-control-allow-methods':'POST, OPTIONS',
    'access-control-allow-headers':'Content-Type, X-TownTap-Ticket','x-content-type-options':'nosniff'};
  const json=(data,status=200)=>res.json(data,status,headers);
  if(req.method==='OPTIONS')return json({});
  try{
    const key=req.headers['x-appwrite-key'];
    requireValue(key,'Photo handler unavailable.',503);
    const client=new Client().setEndpoint(process.env.APPWRITE_FUNCTION_API_ENDPOINT).setProject(process.env.APPWRITE_FUNCTION_PROJECT_ID).setKey(key);
    const databaseId=process.env.TOWNTAP_DATABASE_ID||'marketplace';
    const bucketId=process.env.TOWNTAP_BUCKET_ID||'marketplace-media';
    const db=new TablesDB(client),storage=new Storage(client);
    if(req.headers['x-appwrite-trigger']==='schedule'){
      await cleanExpired(db,storage,databaseId,bucketId);
      return json({ok:true});
    }
    const ticket=req.headers['x-towntap-ticket'];
    requireValue(req.method==='POST' && /^[a-f0-9]{64}$/.test(ticket||''),'Private request required.',403);
    const ref={databaseId,tableId:'media_grants',rowId:stableId('media',ticket)};
    const grant=await db.getRow(ref);
    checkTransfer(grant);
    // A second use must fail before the file is read or written.
    await db.deleteRow(ref);
    const {userId,purpose,recordId,kind}=grant;
    const image=(bytes)=>new Response(bytes,{status:200,headers:{...headers,'content-type':'image/webp'}});
    const input=()=>{
      const bytes=Buffer.from(req.bodyBinary);
      requireValue(bytes.length>0&&bytes.length<=4194304,'Choose a photo up to 4 MiB.',413);
      return bytes;
    };
    if(purpose.startsWith('avatar-')){
      const options={db,storage,databaseId,bucketId,userId,profileRowId:stableId('avatar-profile',userId),
        lockRowId:stableId('avatar-lock',userId),token:ID.unique(),permissions:[Permission.read(Role.user(userId))]};
      if(purpose==='avatar-read'){
        const data=await getAvatar(options);
        return data?image(data):new Response(null,{status:204,headers});
      }
      return json(await updateAvatar({...options,fileId:ID.unique(),imageBytes:input(),inputFile:(bytes,name)=>InputFile.fromBuffer(bytes,name)}));
    }
    const get=(tableId,rowId)=>db.getRow({databaseId,tableId,rowId});
    const peer=conversationPeer(await get(kind,recordId),userId);
    const blocks=await db.listRows({databaseId,tableId:'account_blocks',total:false,queries:[Query.equal('$id',[stableId(userId,peer),stableId(peer,userId)]),Query.limit(1)]});
    requireValue(!blocks.rows.length,'This conversation is unavailable.',403);
    if(purpose==='chat-read'){
      const message=await get('messages',grant.messageId);
      requireValue(message.threadId===recordId && message.photoId,'Photo unavailable.',403);
      const photo=await get('chat_photos',message.photoId);
      requireValue(photo.messageId===message.$id && photo.recordId===recordId && photo.kind===kind && !photo.expiresAt,'Photo unavailable.',403);
      return image(Buffer.from(await storage.getFileDownload({bucketId,fileId:photo.$id})));
    }
    const data=await decodeAvatarImage(input(),undefined,false);
    const fileId=ID.unique();
    // Unsent uploads are removed by the scheduled cleanup. No direct storage access.
    await db.createRow({databaseId,tableId:'chat_photos',rowId:fileId,permissions:[],
      data:{kind,recordId,userId,expiresAt:new Date(Date.now()+30*60000).toISOString()}});
    await storage.createFile({bucketId,fileId,file:InputFile.fromBuffer(data,'attachment.webp'),permissions:[]});
    return json({photoId:fileId});
  }catch(e){
    if(e instanceof RequestError)return json({error:e.message},e.code);
    if(e.code===404)return json({error:'Photo unavailable or ticket expired.'},404);
    error('Photo transfer failed.');
    return json({error:'Photo could not be processed. Try again.'},503);
  }
}
