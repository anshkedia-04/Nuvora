import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { env } from '../config/env';
import { Notification } from '../models/Notification';
import { PushSubscription } from '../models/PushSubscription';
import { User } from '../models/User';
import { isWebPushConfigured } from '../services/notificationService';
import { AppError } from '../utils/errors';

const webSubscriptionSchema = z.object({
  platform: z.literal('web'),
  endpoint: z.string().url('Invalid push endpoint URL'),
  keys: z.object({
    p256dh: z.string().min(1),
    auth: z.string().min(1),
  }),
  deviceName: z.string().trim().max(120).optional(),
});

const mobileSubscriptionSchema = z.object({
  platform: z.enum(['ios', 'android']),
  expoPushToken: z.string().min(1, 'expoPushToken is required'),
  deviceName: z.string().trim().max(120).optional(),
});

const subscribeSchema = z.discriminatedUnion('platform', [
  webSubscriptionSchema,
  mobileSubscriptionSchema,
]);

const unsubscribeSchema = z
  .object({
    endpoint: z.string().optional(),
    expoPushToken: z.string().optional(),
  })
  .refine((data) => Boolean(data.endpoint || data.expoPushToken), {
    message: 'Either endpoint or expoPushToken is required',
  });

const preferencesSchema = z.object({
  pushEnabled: z.boolean().optional(),
  docShared: z.boolean().optional(),
  permissionChanged: z.boolean().optional(),
  docUpdated: z.boolean().optional(),
});

export async function getVapidPublicKey(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    res.status(200).json({
      success: true,
      data: {
        enabled: isWebPushConfigured(),
        publicKey: isWebPushConfigured() ? env.vapidPublicKey : null,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function subscribePush(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = subscribeSchema.parse(req.body);
    const userId = req.user!._id;

    let subscription;
    if (parsed.platform === 'web') {
      subscription = await PushSubscription.findOneAndUpdate(
        { endpoint: parsed.endpoint },
        {
          $set: {
            userId,
            platform: 'web',
            endpoint: parsed.endpoint,
            keys: parsed.keys,
            deviceName: parsed.deviceName || 'Web Browser',
            lastUsedAt: new Date(),
          },
          $unset: { expoPushToken: '' },
        },
        { new: true, upsert: true, runValidators: true }
      );
    } else {
      subscription = await PushSubscription.findOneAndUpdate(
        { expoPushToken: parsed.expoPushToken },
        {
          $set: {
            userId,
            platform: parsed.platform,
            expoPushToken: parsed.expoPushToken,
            deviceName: parsed.deviceName || (parsed.platform === 'ios' ? 'iPhone/iPad' : 'Android Device'),
            lastUsedAt: new Date(),
          },
          $unset: { endpoint: '', keys: '' },
        },
        { new: true, upsert: true, runValidators: true }
      );
    }

    res.status(200).json({
      success: true,
      data: {
        subscription,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function unsubscribePush(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = unsubscribeSchema.parse(req.body);
    const userId = req.user!._id;

    const filter = parsed.endpoint
      ? { userId, endpoint: parsed.endpoint }
      : { userId, expoPushToken: parsed.expoPushToken };

    const result = await PushSubscription.deleteOne(filter);

    res.status(200).json({
      success: true,
      data: {
        removed: result.deletedCount > 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function listNotifications(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user!._id;
    const unreadOnly = req.query.unreadOnly === 'true';
    const rawLimit = Number(req.query.limit || 30);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.trunc(rawLimit), 1), 100) : 30;

    const query: Record<string, unknown> = { userId };
    if (unreadOnly) {
      query.isRead = false;
    }

    const [notifications, unreadCount] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate('actorId', 'name email avatar'),
      Notification.countDocuments({ userId, isRead: false }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        notifications,
        unreadCount,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function markNotificationRead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user!._id },
      { $set: { isRead: true, readAt: new Date() } },
      { new: true }
    );

    if (!notification) {
      return next(new AppError(404, 'Notification not found', 'NOTIFICATION_NOT_FOUND'));
    }

    res.status(200).json({
      success: true,
      data: {
        notification,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function markAllNotificationsRead(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    await Notification.updateMany(
      { userId: req.user!._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    res.status(200).json({
      success: true,
      data: {
        unreadCount: 0,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getNotificationPreferences(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await User.findById(req.user!._id).select('notificationPreferences').lean();
    res.status(200).json({
      success: true,
      data: {
        preferences: user?.notificationPreferences ?? {
          pushEnabled: true,
          docShared: true,
          permissionChanged: true,
          docUpdated: false,
        },
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateNotificationPreferences(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = preferencesSchema.parse(req.body);
    const updateFields: Record<string, boolean> = {};

    if (parsed.pushEnabled !== undefined) {
      updateFields['notificationPreferences.pushEnabled'] = parsed.pushEnabled;
    }
    if (parsed.docShared !== undefined) {
      updateFields['notificationPreferences.docShared'] = parsed.docShared;
    }
    if (parsed.permissionChanged !== undefined) {
      updateFields['notificationPreferences.permissionChanged'] = parsed.permissionChanged;
    }
    if (parsed.docUpdated !== undefined) {
      updateFields['notificationPreferences.docUpdated'] = parsed.docUpdated;
    }

    const user = await User.findByIdAndUpdate(
      req.user!._id,
      { $set: updateFields },
      { new: true }
    )
      .select('notificationPreferences')
      .lean();

    res.status(200).json({
      success: true,
      data: {
        preferences: user?.notificationPreferences,
      },
    });
  } catch (err) {
    next(err);
  }
}
