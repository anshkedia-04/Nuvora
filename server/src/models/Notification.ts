import mongoose, { Schema, Document as MongooseDocument } from 'mongoose';

export type NotificationType =
  | 'doc_shared'
  | 'permission_changed'
  | 'access_removed'
  | 'doc_updated'
  | 'doc_renamed'
  | 'doc_deleted'
  | 'doc_restored'
  | 'system';

export interface INotification extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  actorId?: mongoose.Types.ObjectId | null;
  documentId?: mongoose.Types.ObjectId | null;
  type: NotificationType;
  title: string;
  body: string;
  isRead: boolean;
  readAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const NINETY_DAYS_SECONDS = 60 * 60 * 24 * 90;

const notificationSchema = new Schema<INotification>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    actorId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    documentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
      default: null,
    },
    type: {
      type: String,
      enum: [
        'doc_shared',
        'permission_changed',
        'access_removed',
        'doc_updated',
        'doc_renamed',
        'doc_deleted',
        'doc_restored',
        'system',
      ],
      required: true,
    },
    title: {
      type: String,
      required: [true, 'Notification title is required'],
      trim: true,
      maxlength: [160, 'Notification title cannot exceed 160 characters'],
    },
    body: {
      type: String,
      required: [true, 'Notification body is required'],
      trim: true,
      maxlength: [500, 'Notification body cannot exceed 500 characters'],
    },
    isRead: {
      type: Boolean,
      default: false,
    },
    readAt: {
      type: Date,
      default: null,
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

notificationSchema.index({ userId: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: NINETY_DAYS_SECONDS });

export const Notification = mongoose.model<INotification>('Notification', notificationSchema);
