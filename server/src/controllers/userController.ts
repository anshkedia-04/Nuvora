import { Request, Response, NextFunction } from 'express';
import { User } from '../models/User';
import { AppError } from '../utils/errors';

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
