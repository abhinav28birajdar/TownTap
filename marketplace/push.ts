import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { execute } from './backend';

const storageKey = 'towntap-push-token';
export const supportsPush = Platform.OS === 'android' && Boolean(process.env.EXPO_PUBLIC_EAS_PROJECT_ID);

export async function observePush(openNotifications: () => void, isActive: () => boolean) {
  const notifications = await import('expo-notifications');
  if (!isActive()) return;
  const handle = (response: import('expo-notifications').NotificationResponse | null) => {
    if (isActive() && response?.notification.request.content.data?.screen === 'notifications') {
      openNotifications();
      notifications.clearLastNotificationResponse();
    }
  };
  const listener = notifications.addNotificationResponseReceivedListener(handle);
  handle(notifications.getLastNotificationResponse());
  return () => listener.remove();
}

export async function enablePush() {
  const projectId = process.env.EXPO_PUBLIC_EAS_PROJECT_ID;
  if (!supportsPush || !projectId) throw new Error('Push delivery requires the configured TownTap Android build.');
  const notifications = await import('expo-notifications');
  await notifications.setNotificationChannelAsync('marketplace', {
    name: 'Marketplace updates', importance: notifications.AndroidImportance.DEFAULT,
  });
  const permission = await notifications.requestPermissionsAsync();
  if (!permission.granted) throw new Error('Enable notifications in Android settings to receive marketplace updates.');
  const { data: token } = await notifications.getExpoPushTokenAsync({ projectId });
  const previous = await SecureStore.getItemAsync(storageKey);
  if (previous && previous !== token) await execute('removePush', { token: previous });
  await SecureStore.setItemAsync(storageKey, token);
  await execute('registerPush', { token });
}

export async function disablePush() {
  if (Platform.OS !== 'android') return;
  const token = await SecureStore.getItemAsync(storageKey);
  if (!token) return;
  await execute('removePush', { token });
  await SecureStore.deleteItemAsync(storageKey);
}
