import { api } from './api';

export type NotificationType =
  | 'doc_shared'
  | 'permission_changed'
  | 'access_removed'
  | 'doc_updated'
  | 'doc_renamed'
  | 'doc_deleted'
  | 'doc_restored'
  | 'system';

export interface NotificationItem {
  _id: string;
  userId: string;
  actorId?: {
    _id: string;
    name: string;
    email: string;
    avatar?: string;
  } | null;
  documentId?: string | null;
  type: NotificationType;
  title: string;
  body: string;
  isRead: boolean;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPreferences {
  pushEnabled: boolean;
  docShared: boolean;
  permissionChanged: boolean;
  docUpdated: boolean;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; i++) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function isWebPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export async function registerPushServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!isWebPushSupported()) return null;
  return navigator.serviceWorker.register('/sw.js');
}

export async function getCurrentWebSubscription(): Promise<PushSubscription | null> {
  if (!isWebPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration('/sw.js');
  if (!registration) return null;
  return registration.pushManager.getSubscription();
}

export const notificationService = {
  async getVapidPublicKey(): Promise<{ enabled: boolean; publicKey: string | null }> {
    const { data } = await api.get('/notifications/vapid-public-key');
    return data.data;
  },

  async list(limit = 20): Promise<{ notifications: NotificationItem[]; unreadCount: number }> {
    const { data } = await api.get('/notifications', { params: { limit } });
    return data.data;
  },

  async markRead(id: string): Promise<void> {
    await api.patch(`/notifications/${id}/read`);
  },

  async markAllRead(): Promise<void> {
    await api.post('/notifications/read-all');
  },

  async getPreferences(): Promise<NotificationPreferences> {
    const { data } = await api.get('/notifications/preferences');
    return data.data.preferences;
  },

  async updatePreferences(
    payload: Partial<NotificationPreferences>
  ): Promise<NotificationPreferences> {
    const { data } = await api.patch('/notifications/preferences', payload);
    return data.data.preferences;
  },

  async enableWebPush(): Promise<{ ok: boolean; reason?: string }> {
    if (!isWebPushSupported()) {
      return { ok: false, reason: 'Push notifications are not supported in this browser.' };
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      return { ok: false, reason: 'Notification permission was denied.' };
    }

    const { enabled, publicKey } = await this.getVapidPublicKey();
    if (!enabled || !publicKey) {
      return {
        ok: false,
        reason: 'Web push is not configured on the server yet (missing VAPID keys).',
      };
    }

    const registration = await registerPushServiceWorker();
    if (!registration) {
      return { ok: false, reason: 'Failed to register service worker.' };
    }

    await navigator.serviceWorker.ready;

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });
    }

    const json = subscription.toJSON();
    await api.post('/notifications/subscribe', {
      platform: 'web',
      endpoint: json.endpoint,
      keys: json.keys,
      deviceName: navigator.userAgent.slice(0, 100),
    });

    return { ok: true };
  },

  async disableWebPush(): Promise<void> {
    try {
      const subscription = await getCurrentWebSubscription();
      if (!subscription) return;
      const endpoint = subscription.endpoint;
      await api.delete('/notifications/unsubscribe', { data: { endpoint } });
      await subscription.unsubscribe();
    } catch {
      // Non-fatal during logout / cleanup
    }
  },
};
