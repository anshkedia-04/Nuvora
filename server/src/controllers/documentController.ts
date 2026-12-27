import path from 'path';
import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { DocumentModel, EMPTY_TIPTAP_DOC } from '../models/Document';
import { User } from '../models/User';
import {
  canUserEditContent,
  canUserManageDocument,
  extractIdString,
  formatDocumentResponse,
  getUserRoleForDocument,
} from '../services/documentPermissions';
import { AppError } from '../utils/errors';
import { parseFileToTipTap } from '../utils/tiptapParser';
import { SUPPORTED_IMPORT_EXTENSIONS } from '../middleware/upload';
import {
  fireAndForgetDocumentUpdateNotifications,
  fireAndForgetNotification,
} from '../services/notificationService';

const tipTapContentSchema = z
  .object({
    type: z.literal('doc'),
    content: z.array(z.record(z.unknown())),
  })
  .passthrough();

const createDocumentSchema = z.object({
  title: z.string().trim().min(1, 'Title cannot be empty').max(200).optional(),
  content: tipTapContentSchema.optional(),
});

const updateDocumentSchema = z
  .object({
    title: z.string().trim().min(1, 'Title cannot be empty').max(200).optional(),
    content: tipTapContentSchema.optional(),
    expectedVersion: z.number().int().positive().optional(),
  })
  .refine((data) => data.title !== undefined || data.content !== undefined, {
    message: 'At least one of title or content must be provided',
  });

const renameDocumentSchema = z.object({
  title: z.string().trim().min(1, 'Document title cannot be empty').max(200),
});

const shareDocumentSchema = z
  .object({
    userId: z.string().optional(),
    email: z.string().trim().email().toLowerCase().optional(),
    permission: z.enum(['editor', 'viewer']),
  })
  .refine((data) => Boolean(data.userId || data.email), {
    message: 'Either userId or email is required',
  });

const updateShareSchema = z.object({
  permission: z.enum(['editor', 'viewer']),
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

async function populateDocument(docId: mongoose.Types.ObjectId | string) {
  return DocumentModel.findById(docId)
    .populate('owner', 'name email avatar')
    .populate('sharedWith.userId', 'name email avatar');
}

export async function listDocuments(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const userId = req.user!._id;
    const filter = typeof req.query.filter === 'string' ? req.query.filter : 'all';
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';

    let accessCondition: Record<string, unknown>;
    if (filter === 'trash') {
      accessCondition = { owner: userId, isDeleted: true };
    } else if (filter === 'owned') {
      accessCondition = { owner: userId, isDeleted: { $ne: true } };
    } else if (filter === 'shared') {
      accessCondition = { 'sharedWith.userId': userId, isDeleted: { $ne: true } };
    } else {
      accessCondition = {
        isDeleted: { $ne: true },
        $or: [{ owner: userId }, { 'sharedWith.userId': userId }],
      };
    }

    const query: Record<string, unknown> = search
      ? { $and: [accessCondition, { title: new RegExp(escapeRegex(search), 'i') }] }
      : accessCondition;

    const sortOrder: Record<string, 1 | -1> =
      filter === 'trash' ? { deletedAt: -1, updatedAt: -1 } : { updatedAt: -1 };

    const docsQuery = DocumentModel.find(query)
      .populate('owner', 'name email avatar')
      .populate('sharedWith.userId', 'name email avatar')
      .sort(sortOrder);

    if (filter === 'recent') {
      docsQuery.limit(12);
    }

    const docs = await docsQuery;
    const currentUserId = userId.toString();

    res.status(200).json({
      success: true,
      data: {
        documents: docs.map((doc) => formatDocumentResponse(doc, currentUserId)),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function createDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = createDocumentSchema.parse(req.body ?? {});

    const created = await DocumentModel.create({
      title: parsed.title || 'Untitled Document',
      content: parsed.content || EMPTY_TIPTAP_DOC,
      owner: req.user!._id,
      sharedWith: [],
      version: 1,
      isDeleted: false,
      deletedAt: null,
    });

    const populated = await populateDocument(created._id);

    res.status(201).json({
      success: true,
      data: {
        document: formatDocumentResponse(populated!, req.user!._id.toString()),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function importDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.file) {
      return next(
        new AppError(
          400,
          'Please select a supported file (.txt, .md, .html, .docx, .pdf, .json, .csv) to import.',
          'FILE_REQUIRED'
        )
      );
    }

    const ext = path.extname(req.file.originalname).toLowerCase();
    if (!SUPPORTED_IMPORT_EXTENSIONS.has(ext)) {
      return next(
        new AppError(
          400,
          'Unsupported file format. Supported formats: .txt, .md, .html, .docx, .pdf, .json, and .csv.',
          'UNSUPPORTED_FILE_TYPE'
        )
      );
    }

    const content = await parseFileToTipTap(req.file.buffer, req.file.originalname);

    const baseName = path.basename(req.file.originalname, ext).trim();
    const title = baseName.slice(0, 200) || 'Imported Document';

    const created = await DocumentModel.create({
      title,
      content,
      owner: req.user!._id,
      sharedWith: [],
      version: 1,
      isDeleted: false,
      deletedAt: null,
    });

    const populated = await populateDocument(created._id);

    res.status(201).json({
      success: true,
      data: {
        document: formatDocumentResponse(populated!, req.user!._id.toString()),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getDocument(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const doc = await populateDocument(String(req.params.id));
    if (!doc) {
      return next(new AppError(404, 'Document not found', 'DOCUMENT_NOT_FOUND'));
    }

    const currentUserId = req.user!._id.toString();
    const role = getUserRoleForDocument(doc, currentUserId);
    if (!role) {
      return next(
        new AppError(403, 'You do not have permission to access this document', 'FORBIDDEN')
      );
    }

    if (doc.isDeleted) {
      return next(
        new AppError(
          404,
          'This document is in Trash. Restore it before opening.',
          'DOCUMENT_IN_TRASH'
        )
      );
    }

    res.status(200).json({
      success: true,
      data: {
        document: formatDocumentResponse(doc, currentUserId),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = updateDocumentSchema.parse(req.body);

    const doc = await DocumentModel.findById(req.params.id);
    if (!doc) {
      return next(new AppError(404, 'Document not found', 'DOCUMENT_NOT_FOUND'));
    }

    const currentUserId = req.user!._id.toString();
    const role = getUserRoleForDocument(doc, currentUserId);
    if (!canUserEditContent(role)) {
      return next(
        new AppError(403, 'You do not have permission to edit this document', 'FORBIDDEN')
      );
    }

    if (doc.isDeleted) {
      return next(
        new AppError(
          400,
          'Cannot edit a document in Trash. Restore it first.',
          'DOCUMENT_IN_TRASH'
        )
      );
    }

    if (
      parsed.expectedVersion !== undefined &&
      (doc.version ?? 1) !== parsed.expectedVersion
    ) {
      const latestPopulated = await populateDocument(doc._id);
      return next(
        new AppError(
          409,
          'This document was updated by another session. Reload the latest version or overwrite.',
          'VERSION_CONFLICT',
          {
            latestDocument: formatDocumentResponse(latestPopulated!, currentUserId),
          }
        )
      );
    }

    if (parsed.title !== undefined && parsed.title !== doc.title) {
      if (!canUserManageDocument(role)) {
        return next(
          new AppError(403, 'Only the document owner can rename this document', 'FORBIDDEN')
        );
      }
      doc.title = parsed.title;
    }

    if (parsed.content !== undefined) {
      doc.content = parsed.content as unknown as typeof doc.content;
      doc.markModified('content');
    }

    doc.version = (doc.version ?? 1) + 1;
    await doc.save();
    const populated = await populateDocument(doc._id);

    const collaboratorIds = [
      extractIdString(doc.owner),
      ...doc.sharedWith.map((entry) => extractIdString(entry.userId)),
    ].filter((id) => id && id !== currentUserId);

    if (collaboratorIds.length > 0) {
      fireAndForgetDocumentUpdateNotifications({
        documentId: doc._id.toString(),
        documentTitle: doc.title,
        actorId: currentUserId,
        actorName: req.user!.name,
        recipientIds: collaboratorIds,
      });
    }

    res.status(200).json({
      success: true,
      data: {
        document: formatDocumentResponse(populated!, currentUserId),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function renameDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = renameDocumentSchema.parse(req.body);

    const doc = await DocumentModel.findById(req.params.id);
    if (!doc) {
      return next(new AppError(404, 'Document not found', 'DOCUMENT_NOT_FOUND'));
    }

    const currentUserId = req.user!._id.toString();
    const role = getUserRoleForDocument(doc, currentUserId);
    if (!canUserManageDocument(role)) {
      return next(
        new AppError(403, 'Only the document owner can rename this document', 'FORBIDDEN')
      );
    }

    if (doc.isDeleted) {
      return next(
        new AppError(
          400,
          'Cannot rename a document in Trash. Restore it first.',
          'DOCUMENT_IN_TRASH'
        )
      );
    }

    const previousTitle = doc.title;
    doc.title = parsed.title;
    doc.version = (doc.version ?? 1) + 1;
    await doc.save();
    const populated = await populateDocument(doc._id);

    if (previousTitle !== parsed.title && doc.sharedWith.length > 0) {
      for (const entry of doc.sharedWith) {
        fireAndForgetNotification({
          userId: extractIdString(entry.userId),
          actorId: currentUserId,
          documentId: doc._id,
          type: 'doc_renamed',
          title: 'Document renamed',
          body: `${req.user!.name} renamed "${previousTitle}" to "${parsed.title}".`,
        });
      }
    }

    res.status(200).json({
      success: true,
      data: {
        document: formatDocumentResponse(populated!, currentUserId),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const doc = await DocumentModel.findById(req.params.id);
    if (!doc) {
      return next(new AppError(404, 'Document not found', 'DOCUMENT_NOT_FOUND'));
    }

    const currentUserId = req.user!._id.toString();
    const role = getUserRoleForDocument(doc, currentUserId);
    if (!canUserManageDocument(role)) {
      return next(
        new AppError(403, 'Only the document owner can delete this document', 'FORBIDDEN')
      );
    }

    const isPermanent = req.query.permanent === 'true';

    if (isPermanent) {
      await doc.deleteOne();
      res.status(200).json({
        success: true,
        data: {
          deletedId: String(req.params.id),
          permanent: true,
        },
      });
      return;
    }

    doc.isDeleted = true;
    doc.deletedAt = new Date();
    await doc.save();
    const populated = await populateDocument(doc._id);

    if (doc.sharedWith.length > 0) {
      for (const entry of doc.sharedWith) {
        fireAndForgetNotification({
          userId: extractIdString(entry.userId),
          actorId: currentUserId,
          documentId: doc._id,
          type: 'doc_deleted',
          title: 'Document moved to Trash',
          body: `${req.user!.name} moved "${doc.title}" to Trash.`,
          url: '/',
        });
      }
    }

    res.status(200).json({
      success: true,
      data: {
        deletedId: String(req.params.id),
        permanent: false,
        document: formatDocumentResponse(populated!, currentUserId),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function restoreDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const doc = await DocumentModel.findById(req.params.id);
    if (!doc) {
      return next(new AppError(404, 'Document not found', 'DOCUMENT_NOT_FOUND'));
    }

    const currentUserId = req.user!._id.toString();
    const role = getUserRoleForDocument(doc, currentUserId);
    if (!canUserManageDocument(role)) {
      return next(
        new AppError(403, 'Only the document owner can restore this document', 'FORBIDDEN')
      );
    }

    doc.isDeleted = false;
    doc.deletedAt = null;
    await doc.save();
    const populated = await populateDocument(doc._id);

    if (doc.sharedWith.length > 0) {
      for (const entry of doc.sharedWith) {
        fireAndForgetNotification({
          userId: extractIdString(entry.userId),
          actorId: currentUserId,
          documentId: doc._id,
          type: 'doc_restored',
          title: 'Document restored',
          body: `${req.user!.name} restored "${doc.title}" from Trash.`,
        });
      }
    }

    res.status(200).json({
      success: true,
      data: {
        document: formatDocumentResponse(populated!, currentUserId),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function shareDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = shareDocumentSchema.parse(req.body);

    const doc = await DocumentModel.findById(req.params.id);
    if (!doc) {
      return next(new AppError(404, 'Document not found', 'DOCUMENT_NOT_FOUND'));
    }

    const currentUserId = req.user!._id.toString();
    const role = getUserRoleForDocument(doc, currentUserId);
    if (!canUserManageDocument(role)) {
      return next(
        new AppError(403, 'Only the document owner can manage sharing permissions', 'FORBIDDEN')
      );
    }

    if (doc.isDeleted) {
      return next(
        new AppError(400, 'Cannot share a document in Trash. Restore it first.', 'DOCUMENT_IN_TRASH')
      );
    }

    let targetUser = null;
    if (parsed.userId) {
      if (!mongoose.Types.ObjectId.isValid(parsed.userId)) {
        return next(new AppError(400, 'Invalid target user ID', 'INVALID_ID'));
      }
      targetUser = await User.findById(parsed.userId);
    } else if (parsed.email) {
      targetUser = await User.findOne({ email: parsed.email });
    }

    if (!targetUser) {
      return next(new AppError(404, 'Target user not found', 'USER_NOT_FOUND'));
    }

    if (targetUser._id.toString() === extractIdString(doc.owner)) {
      return next(
        new AppError(400, 'You cannot share a document with its owner', 'INVALID_SHARE_TARGET')
      );
    }

    const existingIndex = doc.sharedWith.findIndex(
      (entry) => extractIdString(entry.userId) === targetUser!._id.toString()
    );

    if (existingIndex >= 0) {
      doc.sharedWith[existingIndex].permission = parsed.permission;
      doc.sharedWith[existingIndex].sharedAt = new Date();
    } else {
      doc.sharedWith.push({
        userId: targetUser._id,
        permission: parsed.permission,
        sharedAt: new Date(),
      });
    }

    await doc.save();
    const populated = await populateDocument(doc._id);

    const isUpdate = existingIndex >= 0;
    fireAndForgetNotification({
      userId: targetUser._id,
      actorId: currentUserId,
      documentId: doc._id,
      type: isUpdate ? 'permission_changed' : 'doc_shared',
      title: isUpdate ? 'Permission updated' : 'Document shared with you',
      body: isUpdate
        ? `${req.user!.name} changed your access on "${doc.title}" to ${parsed.permission}.`
        : `${req.user!.name} shared "${doc.title}" with you as ${parsed.permission}.`,
    });

    res.status(200).json({
      success: true,
      data: {
        document: formatDocumentResponse(populated!, currentUserId),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function getShares(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const doc = await populateDocument(String(req.params.id));
    if (!doc) {
      return next(new AppError(404, 'Document not found', 'DOCUMENT_NOT_FOUND'));
    }

    const currentUserId = req.user!._id.toString();
    const role = getUserRoleForDocument(doc, currentUserId);
    if (!role) {
      return next(
        new AppError(403, 'You do not have permission to view this document', 'FORBIDDEN')
      );
    }

    const formatted = formatDocumentResponse(doc, currentUserId);

    res.status(200).json({
      success: true,
      data: {
        owner: formatted.owner,
        sharedWith: formatted.sharedWith,
        role: formatted.role,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateSharePermission(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = updateShareSchema.parse(req.body);

    const doc = await DocumentModel.findById(req.params.id);
    if (!doc) {
      return next(new AppError(404, 'Document not found', 'DOCUMENT_NOT_FOUND'));
    }

    const currentUserId = req.user!._id.toString();
    const role = getUserRoleForDocument(doc, currentUserId);
    if (!canUserManageDocument(role)) {
      return next(
        new AppError(403, 'Only the document owner can update permissions', 'FORBIDDEN')
      );
    }

    const targetEntry = doc.sharedWith.find(
      (entry) => extractIdString(entry.userId) === req.params.userId
    );

    if (!targetEntry) {
      return next(new AppError(404, 'Collaborator not found on this document', 'SHARE_NOT_FOUND'));
    }

    targetEntry.permission = parsed.permission;
    await doc.save();
    const populated = await populateDocument(doc._id);

    fireAndForgetNotification({
      userId: String(req.params.userId),
      actorId: currentUserId,
      documentId: doc._id,
      type: 'permission_changed',
      title: 'Permission updated',
      body: `${req.user!.name} changed your access on "${doc.title}" to ${parsed.permission}.`,
    });

    res.status(200).json({
      success: true,
      data: {
        document: formatDocumentResponse(populated!, currentUserId),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function removeShare(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const doc = await DocumentModel.findById(req.params.id);
    if (!doc) {
      return next(new AppError(404, 'Document not found', 'DOCUMENT_NOT_FOUND'));
    }

    const currentUserId = req.user!._id.toString();
    const role = getUserRoleForDocument(doc, currentUserId);
    if (!canUserManageDocument(role)) {
      return next(
        new AppError(403, 'Only the document owner can remove collaborators', 'FORBIDDEN')
      );
    }

    const initialLength = doc.sharedWith.length;
    doc.sharedWith = doc.sharedWith.filter(
      (entry) => extractIdString(entry.userId) !== req.params.userId
    );

    if (doc.sharedWith.length === initialLength) {
      return next(new AppError(404, 'Collaborator not found on this document', 'SHARE_NOT_FOUND'));
    }

    await doc.save();
    const populated = await populateDocument(doc._id);

    fireAndForgetNotification({
      userId: String(req.params.userId),
      actorId: currentUserId,
      documentId: doc._id,
      type: 'access_removed',
      title: 'Access removed',
      body: `${req.user!.name} removed your access to "${doc.title}".`,
      url: '/',
    });

    res.status(200).json({
      success: true,
      data: {
        document: formatDocumentResponse(populated!, currentUserId),
      },
    });
  } catch (err) {
    next(err);
  }
}
