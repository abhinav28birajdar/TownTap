import { Client } from 'react-native-appwrite';
export { Account, Channel, Client, ExecutionMethod, Functions, ID, Query, Realtime, TablesDB } from 'react-native-appwrite';

export const newClient = () => new Client().setPlatform('com.towntap.app');
export const defaultAccountCallback = () => undefined;
