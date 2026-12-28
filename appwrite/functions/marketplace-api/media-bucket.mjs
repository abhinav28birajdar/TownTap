const maximumFileSize = 5 * 1024 * 1024;
const allowedFileExtensions = ['jpg', 'jpeg', 'png', 'webp', 'pdf'];
const sortedAllowedFileExtensions = [...allowedFileExtensions].sort();
const bucketResponseKeys = [
  '$id', '$createdAt', '$updatedAt', '$permissions', 'fileSecurity', 'name',
  'description', 'enabled', 'maximumFileSize', 'allowedFileExtensions',
  'compression', 'encryption', 'antivirus', 'transformations', 'stripMetadata', 'totalSize',
].sort();

export function privateMediaBucketConfiguration() {
  return {
    permissions: [],
    fileSecurity: true,
    maximumFileSize,
    allowedFileExtensions: [...allowedFileExtensions],
    stripMetadata: true,
  };
}

export function isPrivateMediaBucketCompatible(bucket) {
  if (!bucket || typeof bucket !== 'object' ||
      Object.keys(bucket).sort().join('|') !== bucketResponseKeys.join('|') ||
      Object.hasOwn(bucket, 'permissions') ||
      bucket.fileSecurity !== true || bucket.stripMetadata !== true || bucket.enabled !== true ||
      !Array.isArray(bucket.$permissions) || bucket.$permissions.length !== 0 ||
      bucket.maximumFileSize !== maximumFileSize ||
      !Array.isArray(bucket.allowedFileExtensions) ||
      bucket.allowedFileExtensions.length !== allowedFileExtensions.length ||
      bucket.allowedFileExtensions.some(extension => typeof extension !== 'string')) {
    return false;
  }

  return [...bucket.allowedFileExtensions].sort()
    .every((extension, index) => extension === sortedAllowedFileExtensions[index]);
}
