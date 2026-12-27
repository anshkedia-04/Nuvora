import type { Request, Response } from 'express';
import { connectDB } from '../src/config/db';
import { env } from '../src/config/env';
import { createApp } from '../src/app';

const app = createApp();

export default async function handler(req: Request, res: Response): Promise<void> {
  try {
    await connectDB(env.mongodbUri);
  } catch (err) {
    console.error('[vercel] Failed to connect to MongoDB:', err);
    res.status(503).json({
      success: false,
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Unable to connect to the database. Please try again shortly.',
      },
    });
    return;
  }

  app(req, res);
}
