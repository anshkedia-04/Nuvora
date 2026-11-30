import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { DocumentModel, IDocument } from '../models/Document';
import {
  canUserEditContent,
  getUserRoleForDocument,
} from '../services/documentPermissions';
import {
  askDocumentQuestions,
  changeTone,
  continueWriting,
  extractPlainTextFromTipTap,
  fixGrammar,
  generateContent,
  generateTitle,
  improveText,
  summarizeContent,
} from '../services/aiService';
import { AppError } from '../utils/errors';

const optionalDocIdSchema = z.string().trim().min(1).optional();

const writeSchema = z.object({
  documentId: optionalDocIdSchema,
  prompt: z.string().trim().min(1, 'Prompt cannot be empty').max(4000, 'Prompt is too long'),
  mode: z.enum(['write', 'ideas', 'custom']).optional(),
  selectedText: z.string().max(8000, 'Selected text is too long').optional(),
  includeDocumentContext: z.boolean().optional(),
});

const improveSchema = z.object({
  documentId: optionalDocIdSchema,
  text: z.string().trim().min(1, 'Please select or enter text to improve').max(8000),
  mode: z.enum(['improve', 'rewrite', 'shorten', 'expand', 'simplify']).optional(),
});

const summarizeSchema = z.object({
  documentId: optionalDocIdSchema,
  text: z.string().max(16000).optional(),
  style: z.enum(['short', 'detailed', 'bullet']).default('short'),
});

const continueSchema = z.object({
  documentId: optionalDocIdSchema,
  text: z.string().max(16000).optional(),
  instruction: z.string().max(1000).optional(),
});

const changeToneSchema = z.object({
  documentId: optionalDocIdSchema,
  text: z.string().trim().min(1, 'Please select or enter text to transform').max(8000),
  tone: z.enum([
    'professional',
    'formal',
    'casual',
    'friendly',
    'persuasive',
    'academic',
    'concise',
  ]),
});

const fixGrammarSchema = z.object({
  documentId: optionalDocIdSchema,
  text: z.string().trim().min(1, 'Please select or enter text to proofread').max(8000),
});

const generateTitleSchema = z.object({
  documentId: optionalDocIdSchema,
  text: z.string().max(16000).optional(),
});

const askDocumentSchema = z.object({
  documentId: z.string().trim().min(1, 'Document ID is required'),
  question: z.string().trim().min(1, 'Question cannot be empty').max(2000),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2000),
      })
    )
    .max(10)
    .optional(),
});

async function authorizeDocumentForAi(
  documentId: string | undefined,
  userId: string
): Promise<{ doc: IDocument | null; canApplyToDocument: boolean }> {
  if (!documentId) {
    return { doc: null, canApplyToDocument: true };
  }

  if (!mongoose.Types.ObjectId.isValid(documentId)) {
    throw new AppError(400, 'Invalid document identifier', 'INVALID_ID');
  }

  const doc = await DocumentModel.findById(documentId);
  if (!doc) {
    throw new AppError(404, 'Document not found', 'DOCUMENT_NOT_FOUND');
  }

  const role = getUserRoleForDocument(doc, userId);
  if (!role) {
    throw new AppError(
      403,
      'You do not have permission to use AI on this document',
      'FORBIDDEN'
    );
  }

  if (doc.isDeleted) {
    throw new AppError(
      404,
      'This document is in Trash. Restore it before using AI.',
      'DOCUMENT_IN_TRASH'
    );
  }

  return {
    doc,
    canApplyToDocument: canUserEditContent(role),
  };
}

export async function aiWrite(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = writeSchema.parse(req.body);
    const { doc, canApplyToDocument } = await authorizeDocumentForAi(
      parsed.documentId,
      req.user!._id.toString()
    );

    const documentText =
      parsed.includeDocumentContext && doc ? extractPlainTextFromTipTap(doc.content) : undefined;

    const result = await generateContent({
      prompt: parsed.prompt,
      mode: parsed.mode,
      documentTitle: doc?.title,
      documentText,
      selectedText: parsed.selectedText,
    });

    res.status(200).json({
      success: true,
      data: {
        ...result,
        canApplyToDocument,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function aiImprove(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = improveSchema.parse(req.body);
    const { canApplyToDocument } = await authorizeDocumentForAi(
      parsed.documentId,
      req.user!._id.toString()
    );

    const result = await improveText({
      text: parsed.text,
      mode: parsed.mode,
    });

    res.status(200).json({
      success: true,
      data: {
        ...result,
        canApplyToDocument,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function aiSummarize(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = summarizeSchema.parse(req.body);
    const { doc, canApplyToDocument } = await authorizeDocumentForAi(
      parsed.documentId,
      req.user!._id.toString()
    );

    const sourceText = parsed.text?.trim()
      ? parsed.text.trim()
      : doc
        ? extractPlainTextFromTipTap(doc.content)
        : '';

    if (!sourceText) {
      return next(
        new AppError(
          400,
          'Document has no text to summarize yet. Add some content first.',
          'EMPTY_CONTENT'
        )
      );
    }

    const result = await summarizeContent({
      text: sourceText,
      style: parsed.style,
      documentTitle: doc?.title,
    });

    res.status(200).json({
      success: true,
      data: {
        ...result,
        canApplyToDocument,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function aiContinue(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = continueSchema.parse(req.body);
    const { doc, canApplyToDocument } = await authorizeDocumentForAi(
      parsed.documentId,
      req.user!._id.toString()
    );

    const contextText = parsed.text?.trim()
      ? parsed.text.trim()
      : doc
        ? extractPlainTextFromTipTap(doc.content)
        : '';

    if (!contextText) {
      return next(
        new AppError(
          400,
          'Write a starting sentence or select text before using Continue Writing.',
          'EMPTY_CONTENT'
        )
      );
    }

    const result = await continueWriting({
      documentTitle: doc?.title,
      contextText,
      instruction: parsed.instruction,
    });

    res.status(200).json({
      success: true,
      data: {
        ...result,
        canApplyToDocument,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function aiChangeTone(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = changeToneSchema.parse(req.body);
    const { canApplyToDocument } = await authorizeDocumentForAi(
      parsed.documentId,
      req.user!._id.toString()
    );

    const result = await changeTone({
      text: parsed.text,
      tone: parsed.tone,
    });

    res.status(200).json({
      success: true,
      data: {
        ...result,
        canApplyToDocument,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function aiFixGrammar(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = fixGrammarSchema.parse(req.body);
    const { canApplyToDocument } = await authorizeDocumentForAi(
      parsed.documentId,
      req.user!._id.toString()
    );

    const result = await fixGrammar({
      text: parsed.text,
    });

    res.status(200).json({
      success: true,
      data: {
        ...result,
        canApplyToDocument,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function aiGenerateTitle(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = generateTitleSchema.parse(req.body);
    const { doc, canApplyToDocument } = await authorizeDocumentForAi(
      parsed.documentId,
      req.user!._id.toString()
    );

    const sourceText = parsed.text?.trim()
      ? parsed.text.trim()
      : doc
        ? extractPlainTextFromTipTap(doc.content)
        : '';

    if (!sourceText) {
      return next(
        new AppError(
          400,
          'Add some document content before generating a title.',
          'EMPTY_CONTENT'
        )
      );
    }

    const result = await generateTitle({ text: sourceText });

    res.status(200).json({
      success: true,
      data: {
        ...result,
        canApplyToDocument,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function aiAskDocument(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const parsed = askDocumentSchema.parse(req.body);
    const { doc, canApplyToDocument } = await authorizeDocumentForAi(
      parsed.documentId,
      req.user!._id.toString()
    );

    const documentText = extractPlainTextFromTipTap(doc!.content);

    const result = await askDocumentQuestions({
      question: parsed.question,
      documentTitle: doc!.title,
      documentText,
      history: parsed.history,
    });

    res.status(200).json({
      success: true,
      data: {
        ...result,
        canApplyToDocument,
      },
    });
  } catch (err) {
    next(err);
  }
}
