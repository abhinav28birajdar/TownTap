import { Client } from 'react-native-appwrite';
import * as Application from 'expo-application';
export { Account, AuthenticationFactor, Channel, Client, ExecutionMethod, Functions, ID, Query, Realtime, TablesDB } from 'react-native-appwrite';

export const newClient = () => new Client().setPlatform(Application.applicationId || 'com.towntap.app');
export const nativeProject = { endpoint: 'https://sgp.cloud.appwrite.io/v1', project: '6b1eabf7001cde0a175d' };
export const defaultAccountCallback = () => undefined;
