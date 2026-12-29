import * as GPS from 'expo-location';
import * as SecureStore from 'expo-secure-store';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { configured, execute, restoreCloud } from './backend';

const task = 'towntap-delivery-location';
const storageKey = 'towntap.activeDelivery';
const storageOptions = { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };

export const backgroundSupported = Platform.OS === 'android' || Platform.OS === 'ios';

export async function activeBackgroundOrder() {
  return backgroundSupported ? SecureStore.getItemAsync(storageKey, storageOptions) : null;
}

export async function stopBackgroundSharing() {
  if (!backgroundSupported) return;
  try {
    await SecureStore.deleteItemAsync(storageKey, storageOptions);
  } finally {
    if (await GPS.hasStartedLocationUpdatesAsync(task)) await GPS.stopLocationUpdatesAsync(task);
  }
}

export async function startBackgroundSharing(orderId: string) {
  if (!backgroundSupported || !await TaskManager.isAvailableAsync()) throw new Error('Background location needs a TownTap native build.');
  const foreground = await GPS.requestForegroundPermissionsAsync();
  if (!foreground.granted) throw new Error('Allow foreground location first.');
  const background = await GPS.requestBackgroundPermissionsAsync();
  if (!background.granted) throw new Error('Allow background location in your device settings.');
  await stopBackgroundSharing();
  await SecureStore.setItemAsync(storageKey, orderId, storageOptions);
  try {
    await GPS.startLocationUpdatesAsync(task, {
      accuracy: GPS.Accuracy.Balanced, distanceInterval: 30, timeInterval: 20000,
      deferredUpdatesInterval: 20000, showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: 'TownTap delivery location',
        notificationBody: 'An active TownTap delivery is sharing your location.',
        killServiceOnDestroy: true,
      },
    });
  } catch (cause) {
    await stopBackgroundSharing();
    throw cause;
  }
}

if (backgroundSupported) {
  TaskManager.defineTask<{ locations: GPS.LocationObject[] }>(task, async ({ data, error }) => {
    if (error || !data?.locations.length) return;
    await restoreCloud();
    if (!configured) return;
    const orderId = await activeBackgroundOrder();
    if (!orderId) return;
    const latest = data.locations.at(-1)!;
    const age = Date.now() - latest.timestamp;
    if (!Number.isFinite(age) || age > 90000 || age < -5000) return;
    try {
      await execute('sendLocation', { recordId: orderId, capturedAt: latest.timestamp, accuracy: latest.coords.accuracy ?? -1, latitude: latest.coords.latitude, longitude: latest.coords.longitude });
    } catch (cause) {
      if ([401, 403, 404].includes((cause as { code?: number }).code ?? 0)) await stopBackgroundSharing();
    }
  });
}
