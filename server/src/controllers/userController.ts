import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { User } from '../models/User';
import { AppError } from '../utils/errors';

const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  avatar: z.string().max(1_500_000).optional(),
  bio: z.string().trim().max(400).optional(),
  jobTitle: z.string().trim().max(80).optional(),
  company: z.string().trim().max(80).optional(),
  location: z.string().trim().max(80).optional(),
});

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export async function searchUsers(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }

    const emailQuery = typeof req.query.email === 'string' ? req.query.email.trim() : '';
    if (!emailQuery) {
      res.status(200).json({
        success: true,
        data: { users: [] },
      });
      return;
    }

    const safeRegex = new RegExp(escapeRegex(emailQuery), 'i');

    const users = await User.find({
      _id: { $ne: req.user._id },
      $or: [{ email: safeRegex }, { name: safeRegex }],
    })
      .select('_id name email avatar')
      .limit(10)
      .lean();

    res.status(200).json({
      success: true,
      data: { users },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateProfile(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }

    const parsed = updateProfileSchema.safeParse(req.body);
    if (!parsed.success) {
      return next(new AppError(400, 'Invalid profile data', 'VALIDATION_ERROR', parsed.error.flatten()));
    }

    const update: Record<string, string> = {};
    if (parsed.data.name !== undefined) update.name = parsed.data.name;
    if (parsed.data.avatar !== undefined) update.avatar = parsed.data.avatar;
    if (parsed.data.bio !== undefined) update.bio = parsed.data.bio;
    if (parsed.data.jobTitle !== undefined) update.jobTitle = parsed.data.jobTitle;
    if (parsed.data.company !== undefined) update.company = parsed.data.company;
    if (parsed.data.location !== undefined) update.location = parsed.data.location;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: update },
      { new: true, runValidators: true }
    );

    if (!user) {
      return next(new AppError(404, 'User not found', 'NOT_FOUND'));
    }

    res.status(200).json({
      success: true,
      data: { user },
    });
  } catch (err) {
    next(err);
  }
}
