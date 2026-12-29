import { Client } from 'react-native-appwrite';
import * as Application from 'expo-application';
export { Account, AuthenticatorType, AuthenticationFactor, Channel, Client, OAuthProvider, ExecutionMethod, Functions, ID, Query, Realtime, TablesDB } from 'react-native-appwrite';

export const newClient = () => new Client().setPlatform(Application.applicationId || 'com.towntap.app');
export const nativeProject: { endpoint: string; project: string } | undefined = undefined;
export const defaultAccountCallback = () => undefined;
