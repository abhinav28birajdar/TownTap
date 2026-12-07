import { Client } from 'react-native-appwrite';
import * as Application from 'expo-application';
export { Account, Channel, Client, ExecutionMethod, Functions, ID, Query, Realtime, TablesDB } from 'react-native-appwrite';

export const newClient = () => new Client().setPlatform(Application.applicationId || 'com.towntap.app');
export const defaultAccountCallback = () => undefined;
