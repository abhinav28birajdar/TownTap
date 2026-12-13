import type { Models } from 'react-native-appwrite';
import { Account, defaultAccountCallback, ExecutionMethod, Functions, newClient, TablesDB } from './sdk';

const endpoint = process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT?.trim();
const project = process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID?.trim();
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

export const configured = Boolean(endpoint && project && validEndpoint(endpoint));
export const client = configured ? newClient().setEndpoint(endpoint!).setProject(project!) : newClient();
export const account = new Account(client);
export const tables = new TablesDB(client);
const functions = new Functions(client);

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
export type Category = Row & { name: string };
export type Business = Row & { name: string; description: string; categoryId: string; latitude?: number; longitude?: number };
export type Application = Business & { ownerId: string; status: 'pending' | 'approved' | 'rejected' };
export type Membership = Row & { businessId: string; userId: string; role: 'manager' | 'staff' | 'delivery' };
export type Invitation = Membership & { businessName: string };
export type Offering = Row & { businessId: string; name: string; priceMinor: number; active: boolean; durationMinutes?: number; stock?: number };
export type RecordKind = 'bookings' | 'orders';
export type MarketRecord = Row & {
  businessId: string; customerId: string; ownerId: string; name: string; status: string;
  cashReceivedAt?: string; cashReceivedBy?: string;
  paymentMethod: string; priceMinor?: number; totalMinor?: number; startAt?: string;
  deliveryId?: string; deliveryAddress?: string;
  items?: string; quantity?: number;
};
export type Refund = Row & { amountMinor: number; reason: string; status: 'requested' | 'approved' | 'declined'; decisionNote?: string };
export type Message = Row & { threadId: string; senderId: string; body: string };
export type Location = Row & { latitude: number; longitude: number; recordedAt: string };
export type Notice = Row & { body: string; read: boolean };
export type Review = Row & { rating: number; body: string };
