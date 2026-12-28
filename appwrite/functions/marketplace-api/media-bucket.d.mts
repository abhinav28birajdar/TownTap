import type { Models } from 'node-appwrite';

export interface PrivateMediaBucketConfiguration {
  permissions: string[];
  fileSecurity: boolean;
  maximumFileSize: number;
  allowedFileExtensions: string[];
  stripMetadata: boolean;
}

export function privateMediaBucketConfiguration(): PrivateMediaBucketConfiguration;
export function isPrivateMediaBucketCompatible(bucket: Models.Bucket): boolean;
