import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { api } from './api';
import { getStoredItem, removeStoredItem, setStoredItem } from '../utils/storage';

const PUSH_TOKEN_STORAGE_KEY = 'nuvora_expo_push_token';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export interface NotificationTapPayload {
  notificationId?: string;
  type?: string;
  documentId?: string | null;
  url?: string;
}

export const mobileNotificationService = {
  async registerForPushNotifications(): Promise<string | null> {
    try {
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Nuvora',
          importance: Notifications.AndroidImportance.DEFAULT,
          vibrationPattern: [0, 250, 250, 250],
        });
      }

      if (!Device.isDevice) {
        return null;
      }

      const existing = await Notifications.getPermissionsAsync();
      let finalStatus = existing.status;

      if (finalStatus !== 'granted') {
        const requested = await Notifications.requestPermissionsAsync();
        finalStatus = requested.status;
      }

      if (finalStatus !== 'granted') {
        return null;
      }

      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ?? Constants?.easConfig?.projectId;

      const tokenResponse = projectId
        ? await Notifications.getExpoPushTokenAsync({ projectId })
        : await Notifications.getExpoPushTokenAsync();

      const expoPushToken = tokenResponse.data;
      if (!expoPushToken) return null;

      await setStoredItem(PUSH_TOKEN_STORAGE_KEY, expoPushToken);

      await api.post('/notifications/subscribe', {
        platform: Platform.OS === 'ios' ? 'ios' : 'android',
        expoPushToken,
        deviceName: Device.modelName || (Platform.OS === 'ios' ? 'iPhone' : 'Android Device'),
      });

      return expoPushToken;
    } catch {
      // Non-fatal if push credentials/projectId aren't configured yet
      return null;
    }
  },

  async unregisterPushNotifications(): Promise<void> {
    try {
      const expoPushToken = await getStoredItem(PUSH_TOKEN_STORAGE_KEY);
      if (!expoPushToken) return;
      await api.delete('/notifications/unsubscribe', { data: { expoPushToken } });
      await removeStoredItem(PUSH_TOKEN_STORAGE_KEY);
    } catch {
      // Non-fatal during logout
    }
  },

  addNotificationResponseListener(
    onTap: (payload: NotificationTapPayload) => void
  ): Notifications.EventSubscription {
    return Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data as NotificationTapPayload | undefined;
      if (data) {
        onTap(data);
      }
    });
  },
};
