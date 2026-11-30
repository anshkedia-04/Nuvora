import mongoose, { Schema, Document as MongooseDocument } from 'mongoose';

export type SharePermission = 'editor' | 'viewer';
export type DocumentRole = 'owner' | SharePermission;

export interface TipTapNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: TipTapNode[];
  marks?: Array<{ type: string; attrs?: Record<string, unknown> }>;
  text?: string;
}

export interface ISharedWithEntry {
  userId: mongoose.Types.ObjectId;
  permission: SharePermission;
  sharedAt: Date;
}

export interface IDocument extends MongooseDocument {
  _id: mongoose.Types.ObjectId;
  title: string;
  content: TipTapNode;
  owner: mongoose.Types.ObjectId;
  sharedWith: ISharedWithEntry[];
  version: number;
  isDeleted: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export const EMPTY_TIPTAP_DOC: TipTapNode = {
  type: 'doc',
  content: [{ type: 'paragraph' }],
};

const sharedWithSchema = new Schema<ISharedWithEntry>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    permission: {
      type: String,
      enum: ['editor', 'viewer'],
      required: true,
    },
    sharedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const documentSchema = new Schema<IDocument>(
  {
    title: {
      type: String,
      required: [true, 'Document title is required'],
      trim: true,
      minlength: [1, 'Document title cannot be empty'],
      maxlength: [200, 'Document title cannot exceed 200 characters'],
      default: 'Untitled Document',
    },
    content: {
      type: Schema.Types.Mixed,
      required: true,
      default: () => ({
        type: 'doc',
        content: [{ type: 'paragraph' }],
      }),
      validate: {
        validator: (value: unknown) => {
          if (!value || typeof value !== 'object') return false;
          const doc = value as Record<string, unknown>;
          return doc.type === 'doc' && Array.isArray(doc.content);
        },
        message: 'Document content must be a valid TipTap JSON object',
      },
    },
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    sharedWith: {
      type: [sharedWithSchema],
      default: [],
    },
    version: {
      type: Number,
      default: 1,
      min: 1,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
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

documentSchema.index({ owner: 1, isDeleted: 1, updatedAt: -1 });
documentSchema.index({ 'sharedWith.userId': 1, isDeleted: 1, updatedAt: -1 });
documentSchema.index({ updatedAt: -1 });

export const DocumentModel = mongoose.model<IDocument>('Document', documentSchema);
