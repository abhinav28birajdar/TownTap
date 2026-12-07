import { Client } from 'appwrite';
export { Account, Channel, Client, ExecutionMethod, Functions, ID, Query, Realtime, TablesDB } from 'appwrite';

export const newClient = () => new Client();
export function defaultAccountCallback() {
  const location = globalThis.location;
  if (location?.protocol === 'https:' || location?.hostname === 'localhost') {
    return new URL('/account-callback', location.origin).toString();
  }
  return undefined;
}
