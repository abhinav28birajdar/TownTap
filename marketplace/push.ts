import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { execute } from './backend';

const storageKey = 'towntap-push-token';
const ownerKey = 'towntap-push-owner';
export const supportsPush = (Platform.OS === 'android' || Platform.OS === 'ios') && Boolean(process.env.EXPO_PUBLIC_EAS_PROJECT_ID);

export type PushDestination =
  | { screen: 'record'; kind: 'bookings' | 'orders'; recordId: string }
  | { screen: 'support'; kind: 'support_tickets'; recordId: string }
  | { screen: 'message'; kind: 'bookings' | 'orders'; recordId: string; messageId: string };

const validRecordId = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,35}$/;

export async function observePush(openDestination: (destination?: PushDestination) => void, isActive: () => boolean,uid:string) {
  const notifications = await import('expo-notifications');
  if (!isActive()) return;
  notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: isActive(),
      shouldShowList: isActive(),
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  const handle = (response: import('expo-notifications').NotificationResponse | null) => {
    if (!isActive() || !response) return;
    const data = response.notification.request.content.data;
    const kind = data?.kind;
    const recordId = typeof data?.recordId === 'string' && validRecordId.test(data.recordId) ? data.recordId : undefined;
    if (data?.screen === 'message') {
      if ((kind === 'bookings' || kind === 'orders') && recordId &&
        typeof data.messageId === 'string' && validRecordId.test(data.messageId)) {
        openDestination({ screen: 'message', kind, recordId, messageId: data.messageId });
      } else {
        openDestination();
      }
    } else if ((data?.screen === 'record' || data?.screen === 'support') &&
      kind === 'support_tickets' && recordId) {
      openDestination({ screen: 'support', kind, recordId });
    } else if (data?.screen === 'record' && (kind === 'bookings' || kind === 'orders') && recordId) {
      openDestination({ screen: 'record', kind, recordId });
    } else if (data?.screen === 'notifications' || data?.screen === 'record' || data?.screen === 'support') {
      openDestination();
    } else {
      return;
    }
    notifications.clearLastNotificationResponse();
  };
  const listener = notifications.addNotificationResponseReceivedListener(handle);
  handle(notifications.getLastNotificationResponse());
  const refresh=async(devicePushToken?: import('expo-notifications').DevicePushToken)=>{
    if(!isActive() || await SecureStore.getItemAsync(ownerKey)!==uid)return;
    const status=await notifications.getPermissionsAsync();
    if(!isActive())return;
    if(!status.granted){await disablePush();return;}
    const projectId=process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
    const {data}=await notifications.getExpoPushTokenAsync({projectId, devicePushToken});
    const previous=await SecureStore.getItemAsync(storageKey);
    if(!isActive()||previous===data||await SecureStore.getItemAsync(ownerKey)!==uid)return;
    if(previous)await execute('removePush',{token:previous});
    if(!isActive()||await SecureStore.getItemAsync(ownerKey)!==uid)return;
    await execute('registerPush',{token:data});
    if(!isActive()||await SecureStore.getItemAsync(ownerKey)!==uid){await execute('removePush',{token:data});return;}
    await SecureStore.setItemAsync(storageKey,data);
  };
  // Expo emits the rotated native token. Requesting another one inside this
  // listener can trigger a second rotation event. Process deliveries in order.
  let pending = Promise.resolve();
  const enqueue = (token?: import('expo-notifications').DevicePushToken) => {
    pending = pending.then(() => refresh(token)).catch(() => {
      if (isActive()) console.warn('TownTap could not refresh push registration.');
    });
  };
  const rotation = notifications.addPushTokenListener(enqueue);
  enqueue();
  return () => {
    listener.remove();
    rotation.remove();
    notifications.setNotificationHandler(null);
  };
}

export async function enablePush(uid:string) {
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  if (!supportsPush || !projectId) throw new Error('Push delivery requires the configured TownTap mobile build.');
  const notifications = await import('expo-notifications');
  if (Platform.OS === 'android') await notifications.setNotificationChannelAsync('marketplace', {
    name: 'Marketplace updates', importance: notifications.AndroidImportance.DEFAULT,
  });
  const permission = await notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Enable notifications in device settings to receive marketplace updates.');
  const { data: token } = await notifications.getExpoPushTokenAsync({ projectId });
  const previous = await SecureStore.getItemAsync(storageKey);
  if (previous && previous !== token) await execute('removePush', { token: previous });
  await execute('registerPush', { token });
  try{
    await SecureStore.setItemAsync(storageKey, token);
    await SecureStore.setItemAsync(ownerKey,uid);
  }catch(error){
    await execute('removePush',{token});
    throw error;
  }
}

export async function disablePush() {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return;
  await SecureStore.deleteItemAsync(ownerKey);
  const token = await SecureStore.getItemAsync(storageKey);
  if (!token) return;
  await execute('removePush', { token });
  await SecureStore.deleteItemAsync(storageKey);
}
