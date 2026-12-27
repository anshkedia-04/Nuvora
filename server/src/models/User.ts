import mongoose, { Schema, Document as MongooseDocument } from 'mongoose';

export interface INotificationPreferences {
  pushEnabled: boolean;
  docShared: boolean;
  permissionChanged: boolean;
  docUpdated: boolean;
}

export interface IUser extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  avatar: string;
  bio: string;
  jobTitle: string;
  company: string;
  location: string;
  notificationPreferences: INotificationPreferences;
  createdAt: Date;
  updatedAt: Date;
}

const notificationPreferencesSchema = new Schema<INotificationPreferences>(
  {
    pushEnabled: { type: Boolean, default: true },
    docShared: { type: Boolean, default: true },
    permissionChanged: { type: Boolean, default: true },
    docUpdated: { type: Boolean, default: false },
  },
  { _id: false }
);

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [80, 'Name cannot exceed 80 characters'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    avatar: {
      type: String,
      default: '',
    },
    bio: {
      type: String,
      default: '',
      maxlength: [400, 'Bio cannot exceed 400 characters'],
    },
    jobTitle: {
      type: String,
      default: '',
      maxlength: [80, 'Job title cannot exceed 80 characters'],
    },
    company: {
      type: String,
      default: '',
      maxlength: [80, 'Company cannot exceed 80 characters'],
    },
    location: {
      type: String,
      default: '',
      maxlength: [80, 'Location cannot exceed 80 characters'],
    },
    notificationPreferences: {
      type: notificationPreferencesSchema,
      default: () => ({
        pushEnabled: true,
        docShared: true,
        permissionChanged: true,
        docUpdated: false,
      }),
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        const { passwordHash: _pw, __v: _v, ...rest } = ret;
        return rest;
      },
    },
  }
);

export const User = mongoose.model<IUser>('User', userSchema);

export function buildDefaultAvatar(name: string): string {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
  return initials || 'U';
}
