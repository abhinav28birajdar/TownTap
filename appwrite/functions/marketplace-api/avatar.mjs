import { RequestError } from './domain.mjs';

const maximumOutput = 1024 * 1024;
const allowedFormats = new Set(['jpeg', 'png', 'webp']);

export async function decodeAvatarImage(input, sharpFactory, square=true) {
  if (!Buffer.isBuffer(input) || !input.length || input.length>4*1024*1024)
    throw new RequestError(400,'Choose a JPEG, PNG or WebP photo up to 4 MiB.');
  let sharp;
  try {
    sharp = sharpFactory ?? (await import('sharp')).default;
  } catch {
    throw new RequestError(503, 'Photo upload is unavailable until the image decoder can be loaded.');
  }
  try {
    const options = { failOn: 'error', limitInputPixels: 16_000_000, sequentialRead: true };
    const metadata = await sharp(input, options).metadata();
    if (!allowedFormats.has(metadata.format) || !metadata.width || !metadata.height || metadata.pages > 1) {
      throw new RequestError(400, 'Choose a valid JPEG, PNG, or WebP photo.');
    }
    const { data, info } = await sharp(input, options).rotate()
      .resize(square?{ width: 512, height: 512, fit: 'cover', withoutEnlargement: true }:{width:1280,height:1280,fit:'inside',withoutEnlargement:true})
      .webp({ quality: 82, effort: 4 })
      .toBuffer({ resolveWithObject: true });
    if (!data.length || data.length > maximumOutput || info.format !== 'webp') {
      throw new RequestError(400, 'The processed photo is too large.');
    }
    return data;
  } catch (error) {
    if (error instanceof RequestError) throw error;
    if (error?.code === 'ERR_MODULE_NOT_FOUND') {
      throw new RequestError(503, 'Photo upload is unavailable until the image decoder is installed.');
    }
    throw new RequestError(400, 'The selected file is not a valid supported image.');
  }
}

function exactPermissions(file, expected) {
  return Array.isArray(file?.$permissions) &&
    file.$permissions.length === expected.length &&
    [...file.$permissions].sort().join('\n') === [...expected].sort().join('\n');
}

async function optionalRow(db, databaseId, tableId, rowId) {
  try {
    return await db.getRow({ databaseId, tableId, rowId });
  } catch (error) {
    if (error.code === 404) return null;
    throw error;
  }
}

async function releaseLock(db, databaseId, rowId, token) {
  const lock = await db.getRow({ databaseId, tableId: 'avatar_locks', rowId });
  if (lock.token !== token) throw new Error('Avatar lock ownership changed; manual review is required.');
  await db.deleteRow({ databaseId, tableId: 'avatar_locks', rowId });
}

async function withLock({ db, databaseId, userId, lockRowId, token }, work) {
  try {
    await db.createRow({
      databaseId, tableId: 'avatar_locks', rowId: lockRowId,
      data: { userId, token }, permissions: [],
    });
  } catch (error) {
    if (error.code === 409) throw new RequestError(409, 'A profile photo update is already in progress.');
    let createdLock;
    try {
      createdLock = await db.getRow({ databaseId, tableId: 'avatar_locks', rowId: lockRowId });
    } catch (readError) {
      if (readError.code === 404) throw error;
      throw new AggregateError([error, readError], 'Avatar lock acquisition could not be verified.');
    }
    if (createdLock.userId !== userId || createdLock.token !== token) {
      throw new RequestError(409, 'A profile photo update is already in progress.');
    }
    try {
      await releaseLock(db, databaseId, lockRowId, token);
    } catch (releaseError) {
      throw new AggregateError([error, releaseError], 'Ambiguous avatar lock acquisition could not be recovered.');
    }
    throw error;
  }

  let result;
  let failure;
  try {
    result = await work();
  } catch (error) {
    failure = error;
  }
  try {
    await releaseLock(db, databaseId, lockRowId, token);
  } catch (releaseError) {
    if (failure) throw new AggregateError([failure, releaseError], 'Avatar operation and lock cleanup both failed.');
    throw new RequestError(503, 'Photo state changed, but its update lock could not be released.');
  }
  if (failure) throw failure;
  return result;
}

function assertFileOwner(file, fileId, bucketId, permissions) {
  if (file?.$id !== fileId || file.bucketId !== bucketId || file.name !== 'avatar.webp' ||
      file.mimeType !== 'image/webp' || !exactPermissions(file, permissions)) {
    throw new RequestError(403, 'The stored photo is not privately owned by this account.');
  }
}

export async function updateAvatar({
  db, storage, databaseId, bucketId, userId, profileRowId, lockRowId,
  token, fileId, permissions, imageBytes, sharpFactory, inputFile,
}) {
  return withLock({ db, databaseId, userId, lockRowId, token }, async () => {
    const profile = await optionalRow(db, databaseId, 'avatar_profiles', profileRowId);
    if (profile && profile.userId !== userId) throw new RequestError(403, 'Profile ownership mismatch.');

    const bytes = await decodeAvatarImage(imageBytes, sharpFactory);
    const currentFileId = profile?.fileId;
    try {
      await storage.getFile({ bucketId, fileId });
      throw new RequestError(409, 'Generated photo ID already exists; retry the upload.');
    } catch (error) {
      if (error instanceof RequestError) throw error;
      if (error.code !== 404) throw error;
    }

    let uploaded;
    try {
      uploaded = await storage.createFile({
        bucketId, fileId, file: inputFile(bytes, 'avatar.webp'), permissions,
      });
    } catch (error) {
      throw new RequestError(503, 'Upload outcome is unknown. The private file was not deleted; retry after checking the profile.');
    }
    assertFileOwner(uploaded, fileId, bucketId, permissions);
    if (uploaded.sizeOriginal !== bytes.length) {
      throw new RequestError(503, 'Uploaded photo metadata could not be verified; the file was retained privately.');
    }

    let writeError;
    try {
      if (profile) {
        await db.updateRow({
          databaseId, tableId: 'avatar_profiles', rowId: profileRowId,
          data: { userId, fileId }, permissions: [],
        });
      } else {
        await db.createRow({
          databaseId, tableId: 'avatar_profiles', rowId: profileRowId,
          data: { userId, fileId }, permissions: [],
        });
      }
    } catch (error) {
      writeError = error;
    }
    let current;
    try {
      current = await optionalRow(db, databaseId, 'avatar_profiles', profileRowId);
    } catch (readError) {
      throw new RequestError(503, 'Photo update outcome could not be verified; the new file was retained privately.');
    }
    if (current?.userId !== userId || current.fileId !== fileId) {
      if (writeError) throw new RequestError(503, 'Photo update was not confirmed; the new file was retained privately.');
      throw new RequestError(503, 'Photo profile pointer changed unexpectedly; no files were deleted.');
    }

    let cleanupPending = false;
    if (currentFileId && currentFileId !== fileId) {
      try {
        const previous = await storage.getFile({ bucketId, fileId: currentFileId });
        if (previous.$id === currentFileId && previous.bucketId === bucketId &&
            previous.name === 'avatar.webp' && previous.mimeType === 'image/webp' &&
            exactPermissions(previous, permissions)) {
          await storage.deleteFile({ bucketId, fileId: currentFileId });
        } else {
          cleanupPending = true;
        }
      } catch (error) {
        if (error.code !== 404) cleanupPending = true;
      }
    }
    return { cleanupPending };
  });
}

export async function getAvatar({
  db, storage, databaseId, bucketId, userId, profileRowId, lockRowId, token, permissions, sharpFactory,
}) {
  return withLock({ db, databaseId, userId, lockRowId, token }, async () => {
    const profile = await optionalRow(db, databaseId, 'avatar_profiles', profileRowId);
    if (!profile) return null;
    if (profile.userId !== userId || typeof profile.fileId !== 'string') {
      throw new RequestError(403, 'Profile ownership mismatch.');
    }
    const file = await storage.getFile({ bucketId, fileId: profile.fileId });
    assertFileOwner(file, profile.fileId, bucketId, permissions);
    const bytes = Buffer.from(await storage.getFileDownload({ bucketId, fileId: profile.fileId }));
    if (file.sizeOriginal !== bytes.length || bytes.length > maximumOutput) {
      throw new RequestError(409, 'Stored profile photo is invalid.');
    }
    const image = await decodeAvatarImage(bytes, sharpFactory);
    return image;
  });
}

export async function removeAvatar({db,storage,databaseId,bucketId,userId,profileRowId,lockRowId,token,permissions}){
  return withLock({db,databaseId,userId,lockRowId,token},async()=>{
    const profile=await optionalRow(db,databaseId,'avatar_profiles',profileRowId);
    if(!profile)return true;
    if(profile.userId!==userId)throw new RequestError(403,'Profile ownership mismatch.');
    const fileId=profile.fileId;
    try{
      assertFileOwner(await storage.getFile({bucketId,fileId}),fileId,bucketId,permissions);
      await storage.deleteFile({bucketId,fileId});
    } catch(e){if(e.code!==404)throw e;}
    await db.deleteRow({databaseId,tableId:'avatar_profiles',rowId:profileRowId});
    return true;
  });
}
