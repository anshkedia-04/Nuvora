import mongoose, { Schema, Document as MongooseDocument } from 'mongoose';

export type PushPlatform = 'web' | 'ios' | 'android';

export interface IWebPushKeys {
  p256dh: string;
  auth: string;
}

export interface IPushSubscription extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  platform: PushPlatform;
  endpoint?: string;
  keys?: IWebPushKeys;
  expoPushToken?: string;
  deviceName: string;
  lastUsedAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

const webPushKeysSchema = new Schema<IWebPushKeys>(
  {
    p256dh: { type: String, required: true, trim: true },
    auth: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const pushSubscriptionSchema = new Schema<IPushSubscription>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    platform: {
      type: String,
      enum: ['web', 'ios', 'android'],
      required: true,
    },
    endpoint: {
      type: String,
      trim: true,
    },
    keys: {
      type: webPushKeysSchema,
    },
    expoPushToken: {
      type: String,
      trim: true,
    },
    deviceName: {
      type: String,
      default: '',
      trim: true,
      maxlength: [120, 'Device name cannot exceed 120 characters'],
    },
    lastUsedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const { __v: _v, ...rest } = ret;
        return rest;
      },
    },
  }
);

pushSubscriptionSchema.pre('validate', function (next) {
  if (this.platform === 'web') {
    if (!this.endpoint || !this.keys?.p256dh || !this.keys?.auth) {
      return next(
        new Error('Web push subscriptions require endpoint, keys.p256dh, and keys.auth')
      );
    }
  } else if (!this.expoPushToken) {
    return next(
      new Error('Mobile push subscriptions require an expoPushToken')
    );
  }
  next();
});

pushSubscriptionSchema.index({ userId: 1, platform: 1 });
pushSubscriptionSchema.index({ endpoint: 1 }, { unique: true, sparse: true });
pushSubscriptionSchema.index({ expoPushToken: 1 }, { unique: true, sparse: true });

export const PushSubscription = mongoose.model<IPushSubscription>(
  'PushSubscription',
  pushSubscriptionSchema
);
