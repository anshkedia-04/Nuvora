import { waitUntil } from '@vercel/functions';
import mongoose from 'mongoose';
import { env } from '../config/env';
import { Notification, NotificationType } from '../models/Notification';
import { PushSubscription } from '../models/PushSubscription';
import { INotificationPreferences, User } from '../models/User';

type ExpoModule = typeof import('expo-server-sdk');
type ExpoInstance = InstanceType<ExpoModule['Expo']>;
type ExpoPushMessage = import('expo-server-sdk').ExpoPushMessage;
type WebPushModule = typeof import('web-push');

let expoModulePromise: Promise<ExpoModule> | null = null;
let expoClient: ExpoInstance | null = null;
let webPushPromise: Promise<WebPushModule> | null = null;
let webPushConfigured = false;

// Preserve native ESM dynamic import() when TypeScript compiles to CommonJS
const nativeImport = new Function(
  'specifier',
  'return import(specifier)'
) as <T>(specifier: string) => Promise<T>;

async function getExpo(): Promise<{ Expo: ExpoModule['Expo']; client: ExpoInstance }> {
  if (!expoModulePromise) {
    expoModulePromise = nativeImport<ExpoModule>('expo-server-sdk');
  }
  const mod = await expoModulePromise;
  if (!expoClient) {
    expoClient = new mod.Expo();
  }
  return { Expo: mod.Expo, client: expoClient };
}

export function isWebPushConfigured(): boolean {
  return Boolean(env.vapidPublicKey && env.vapidPrivateKey && env.vapidSubject);
}

async function getConfiguredWebPush(): Promise<WebPushModule | null> {
  if (!isWebPushConfigured()) return null;
  if (!webPushPromise) {
    webPushPromise = nativeImport<WebPushModule & { default?: WebPushModule }>('web-push').then(
      (mod) => mod.default ?? mod
    );
  }
  const wp = await webPushPromise;
  if (!webPushConfigured) {
    wp.setVapidDetails(env.vapidSubject, env.vapidPublicKey, env.vapidPrivateKey);
    webPushConfigured = true;
  }
  return wp;
}

// Cooldown map to prevent autosave spam for doc_updated notifications (5 minutes per doc+recipient)
const DOC_UPDATE_COOLDOWN_MS = 5 * 60 * 1000;
const lastDocUpdateNotified = new Map<string, number>();

function isPreferenceEnabled(
  type: NotificationType,
  prefs?: Partial<INotificationPreferences>
): boolean {
  const pushEnabled = prefs?.pushEnabled ?? true;
  if (!pushEnabled) return false;

  switch (type) {
    case 'doc_shared':
      return prefs?.docShared ?? true;
    case 'permission_changed':
    case 'access_removed':
      return prefs?.permissionChanged ?? true;
    case 'doc_updated':
      return prefs?.docUpdated ?? false;
    default:
      return true;
  }
}

export interface SendNotificationInput {
  userId: string | mongoose.Types.ObjectId;
  actorId?: string | mongoose.Types.ObjectId | null;
  documentId?: string | mongoose.Types.ObjectId | null;
  type: NotificationType;
  title: string;
  body: string;
  url?: string;
}

export async function sendNotification(input: SendNotificationInput): Promise<void> {
  try {
    const recipientId = String(input.userId);
    if (input.actorId && String(input.actorId) === recipientId) {
      return;
    }

    const recipient = await User.findById(recipientId)
      .select('notificationPreferences')
      .lean();
    if (!recipient) return;

    // Persist in-app notification history
    const docUrl = input.url || (input.documentId ? `/documents/${String(input.documentId)}` : '/');
    const created = await Notification.create({
      userId: recipient._id,
      actorId: input.actorId || null,
      documentId: input.documentId || null,
      type: input.type,
      title: input.title,
      body: input.body,
      isRead: false,
      readAt: null,
    });

    if (!isPreferenceEnabled(input.type, recipient.notificationPreferences)) {
      return;
    }

    const subscriptions = await PushSubscription.find({ userId: recipient._id });
    if (subscriptions.length === 0) return;

    const webSubs = subscriptions.filter((s) => s.platform === 'web' && s.endpoint && s.keys);
    const mobileSubs = subscriptions.filter(
      (s) => (s.platform === 'ios' || s.platform === 'android') && s.expoPushToken
    );

    const tasks: Promise<unknown>[] = [];

    // 1. Web Push delivery
    const webpush = webSubs.length > 0 ? await getConfiguredWebPush() : null;
    if (webSubs.length > 0 && webpush) {
      const payload = JSON.stringify({
        notificationId: created._id.toString(),
        type: input.type,
        title: input.title,
        body: input.body,
        documentId: input.documentId ? String(input.documentId) : null,
        url: docUrl,
      });

      for (const sub of webSubs) {
        tasks.push(
          webpush
            .sendNotification(
              {
                endpoint: sub.endpoint!,
                keys: {
                  p256dh: sub.keys!.p256dh,
                  auth: sub.keys!.auth,
                },
              },
              payload
            )
            .then(() => {
              sub.lastUsedAt = new Date();
              return sub.save();
            })
            .catch(async (err: { statusCode?: number }) => {
              if (err?.statusCode === 404 || err?.statusCode === 410) {
                await PushSubscription.deleteOne({ _id: sub._id });
              }
            })
        );
      }
    }

    // 2. Expo Mobile Push delivery
    if (mobileSubs.length > 0) {
      const { Expo, client: expo } = await getExpo();
      const messages: ExpoPushMessage[] = [];
      const tokenToSubId = new Map<string, mongoose.Types.ObjectId>();

      for (const sub of mobileSubs) {
        const token = sub.expoPushToken!;
        if (!Expo.isExpoPushToken(token)) {
          tasks.push(PushSubscription.deleteOne({ _id: sub._id }));
          continue;
        }
        tokenToSubId.set(token, sub._id);
        messages.push({
          to: token,
          sound: 'default',
          title: input.title,
          body: input.body,
          data: {
            notificationId: created._id.toString(),
            type: input.type,
            documentId: input.documentId ? String(input.documentId) : null,
            url: docUrl,
          },
        });
      }

      if (messages.length > 0) {
        const chunks = expo.chunkPushNotifications(messages);
        for (const chunk of chunks) {
          tasks.push(
            expo
              .sendPushNotificationsAsync(chunk)
              .then(async (tickets) => {
                const staleIds: mongoose.Types.ObjectId[] = [];
                const activeIds: mongoose.Types.ObjectId[] = [];

                tickets.forEach((ticket, idx) => {
                  const to = chunk[idx]?.to;
                  const subId = typeof to === 'string' ? tokenToSubId.get(to) : undefined;
                  if (!subId) return;

                  if (
                    ticket.status === 'error' &&
                    ticket.details?.error === 'DeviceNotRegistered'
                  ) {
                    staleIds.push(subId);
                  } else if (ticket.status === 'ok') {
                    activeIds.push(subId);
                  }
                });

                if (staleIds.length > 0) {
                  await PushSubscription.deleteMany({ _id: { $in: staleIds } });
                }
                if (activeIds.length > 0) {
                  await PushSubscription.updateMany(
                    { _id: { $in: activeIds } },
                    { $set: { lastUsedAt: new Date() } }
                  );
                }
              })
              .catch(() => {
                // Swallow Expo network errors so API requests are unaffected
              })
          );
        }
      }
    }

    await Promise.allSettled(tasks);
  } catch (err) {
    console.error('[notifications] Failed to send notification:', err);
  }
}

export function fireAndForgetNotification(input: SendNotificationInput): void {
  const promise = sendNotification(input);
  try {
    waitUntil(promise);
  } catch {
    void promise;
  }
}

export function fireAndForgetDocumentUpdateNotifications(params: {
  documentId: string;
  documentTitle: string;
  actorId: string;
  actorName: string;
  recipientIds: string[];
}): void {
  const now = Date.now();
  const uniqueRecipients = Array.from(new Set(params.recipientIds)).filter(
    (id) => id && id !== params.actorId
  );

  for (const recipientId of uniqueRecipients) {
    const key = `${params.documentId}:${recipientId}`;
    const last = lastDocUpdateNotified.get(key) || 0;
    if (now - last < DOC_UPDATE_COOLDOWN_MS) {
      continue;
    }
    lastDocUpdateNotified.set(key, now);

    fireAndForgetNotification({
      userId: recipientId,
      actorId: params.actorId,
      documentId: params.documentId,
      type: 'doc_updated',
      title: `Updated: ${params.documentTitle}`,
      body: `${params.actorName} made changes to "${params.documentTitle}".`,
    });
  }
}
