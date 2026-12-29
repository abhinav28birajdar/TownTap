import { Client } from 'appwrite';
export { Account, AuthenticatorType, AuthenticationFactor, Channel, Client, OAuthProvider, ExecutionMethod, Functions, ID, Query, Realtime, TablesDB } from 'appwrite';

export const newClient = () => new Client();
export const nativeProject: { endpoint: string; project: string } | undefined = undefined;
export function defaultAccountCallback() {
  const location = globalThis.location;
  if (location?.protocol === 'https:' || location?.hostname === 'localhost') {
    return new URL('/account-callback', location.origin).toString();
  }
  return undefined;
}
