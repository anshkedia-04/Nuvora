import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { User, IUser } from '../models/User';
import { AppError } from '../utils/errors';

export interface AuthJwtPayload {
  userId: string;
  email: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: IUser;
    }
  }
}

export function signAuthToken(user: IUser): string {
  const payload: AuthJwtPayload = {
    userId: user._id.toString(),
    email: user.email,
  };
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  });
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError(401, 'Authentication required', 'UNAUTHORIZED'));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return next(new AppError(401, 'Authentication token missing', 'UNAUTHORIZED'));
    }

    let decoded: AuthJwtPayload;
    try {
      decoded = jwt.verify(token, env.jwtSecret) as AuthJwtPayload;
    } catch {
      return next(new AppError(401, 'Invalid or expired authentication token', 'INVALID_TOKEN'));
    }

    const user = await User.findById(decoded.userId);
    if (!user) {
      return next(new AppError(401, 'Authenticated user no longer exists', 'UNAUTHORIZED'));
    }

    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}
