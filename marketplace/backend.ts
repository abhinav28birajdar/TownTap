import AsyncStorage from '@react-native-async-storage/async-storage';
import { cloudSettings } from './cloud-settings';
import type { Models } from 'react-native-appwrite';
import { Account, defaultAccountCallback, ExecutionMethod, Functions, nativeProject, newClient, Query, TablesDB } from './sdk';

const customEndpoint = process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT?.trim().replace(/\/$/, '');
const customProject = process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID?.trim();
const defaults = customEndpoint || customProject ? undefined : nativeProject;
const endpoint = customEndpoint || defaults?.endpoint;
const project = customProject || defaults?.project;
export const databaseId = process.env.EXPO_PUBLIC_APPWRITE_DATABASE_ID || 'marketplace';
const functionId = process.env.EXPO_PUBLIC_APPWRITE_API_FUNCTION_ID || 'marketplace-api';
export const callbackUrl = process.env.EXPO_PUBLIC_ACCOUNT_CALLBACK_URL?.trim() || defaultAccountCallback();

function validEndpoint(url: string) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' && !parsed.username && !parsed.password &&
      parsed.pathname.replace(/\/$/, '') === '/v1' && !parsed.search && !parsed.hash;
  } catch {
    return false;
  }
}

const validId = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;
export let configured = Boolean(endpoint && project && validEndpoint(endpoint) &&
  validId.test(project) && validId.test(databaseId) && validId.test(functionId));
export const client = configured ? newClient().setEndpoint(endpoint!).setProject(project!) : newClient();
export const account = new Account(client);
export const tables = new TablesDB(client);
const functions = new Functions(client);

const settingsKey = 'towntap.cloud.v1';

export function catalogKey() {
  return ['towntap.catalog.1', client.config.endpoint, client.config.project, databaseId].join('|');
}

function activate(settings: ReturnType<typeof cloudSettings>) {
  client.setEndpoint(settings.endpoint).setProject(settings.project);
  configured = true;
}

export async function restoreCloud() {
  if (!__DEV__ || configured || customEndpoint || customProject) return;
  try {
    const stored = await AsyncStorage.getItem(settingsKey);
    if (stored && !configured) {
      const settings = JSON.parse(stored);
      activate(cloudSettings(settings.endpoint, settings.project));
    }
  } catch {
    // Missing or invalid local settings return to first-run setup.
  }
}

export async function connectCloud(url: string, projectId: string) {
  if (!__DEV__ || customEndpoint || customProject || !validId.test(databaseId) || !validId.test(functionId)) throw new Error('This build has incomplete project settings. Contact the distributor.');
  if (configured) throw new Error('TownTap is already connected.');
  const settings = cloudSettings(url, projectId);
  const probe = new TablesDB(newClient().setEndpoint(settings.endpoint).setProject(settings.project));
  try {
    await probe.listRows({ databaseId, tableId: 'categories', total: false, queries: [Query.limit(1), Query.select(['$id'])] });
  } catch {
    throw new Error('Cannot read the TownTap catalog. Check connectivity, project settings, platform registration and schema deployment.');
  }
  await AsyncStorage.setItem(settingsKey, JSON.stringify(settings));
  activate(settings);
}

export class MarketplaceError extends Error {
  constructor(message: string, readonly code: number) {
    super(message);
  }
}

export async function execute<T>(action: string, input: Record<string, string | number | boolean> = {}) {
  const execution = await functions.createExecution({
    functionId,
    body: JSON.stringify({ ...input, action }),
    async: false,
    method: ExecutionMethod.POST,
  });
  let result: { data?: T; error?: string };
  try {
    result = JSON.parse(execution.responseBody);
  } catch {
    throw new MarketplaceError('TownTap could not confirm the request. Try again.', 503);
  }
  if (execution.responseStatusCode >= 400 || result.error || result.data === undefined) {
    throw new MarketplaceError(result.error || 'TownTap could not complete the request.', execution.responseStatusCode);
  }
  return result.data;
}

export type Row = Models.Row;
export type Category = Row & { parentId?: string; name: string };
export type Business = Row & { completedCount?:number; deliveryFeeMinor?:number; name: string; description: string; categoryId: string; businessType?: string; radius?: number; pickupOnly?: boolean; breakStart?: number; breakEnd?: number; area?: string; visit?: string; experience?: number; accepting?: boolean; holidays?: string; hours?: string; timeZone?: string; latitude?: number; longitude?: number };
export type Application = Business & { contact?:string; ownerId: string; decisionReason?: string; status: 'pending' | 'approved' | 'rejected' };
export type Membership = Row & { restrictions?:string; bio?:string; vehicleNumber?:string; verification?:string; decision?:string; workDays?:string; startMinute?:number; endMinute?:number; displayName?:string;online?:boolean;workSchedule?:string;availability?:string;vehicle?:string; businessId: string; userId: string; role: 'manager' | 'staff' | 'delivery' };
export type Invitation = Membership & { businessName: string };
export type Offering = Row & { categoryLabel?:string; groupLabel?:string; retailMinor?:number; weekdays?:string;lowAt?:number;removed?:boolean; businessId: string; name: string; priceMinor: number; active: boolean; description?: string; variant?: string; durationMinutes?: number; stock?: number; beforeMinutes?: number; afterMinutes?: number };
export type RecordKind = 'bookings' | 'orders';
export type MarketRecord = Row & { visitLatitude?:number;visitLongitude?:number; requiresOffer?:boolean; deliveryStage?:string; deliverAt?:string; deliveryFeeMinor?:number; staffName?:string;
  serviceId?: string; productId?: string; visit?: string; address?: string; discountMinor?: number; businessId: string; customerId: string; ownerId: string; name: string; status: string;
  cashReceivedAt?: string; cashReceivedBy?: string;
  paymentMethod: string; priceMinor?: number; totalMinor?: number; startAt?: string;
  deliveryId?: string; deliveryAddress?: string; handoffRequired?:boolean; deliveryLatitude?: number; deliveryLongitude?: number;
  items?: string; quantity?: number; policy?: string; instructions?: string; proposedAt?: string; timeZone?: string; staffId?: string;
};
export type Refund = Row & { repaidAt?:string;receivedAt?:string; amountMinor: number; reason: string; status: 'requested' | 'approved' | 'declined'; decisionNote?: string };
export type Message = Row & { photoId?:string; threadId: string; senderId: string; body: string; readAt?: string };
export type Location = Row & { latitude: number; longitude: number; recordedAt: string };
export type Notice = Row & { kind?:string; messageId?:string; recordId: string; body: string; read: boolean };
export type Review = Row & { reply?: string; businessId: string; rating: number; body: string };
