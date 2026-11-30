import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { AppError } from '../utils/errors';

export function validateObjectId(...paramNames: string[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    for (const param of paramNames) {
      const value = req.params[param];
      if (typeof value !== 'string' || !mongoose.Types.ObjectId.isValid(value)) {
        return next(new AppError(400, `Invalid ${param} identifier`, 'INVALID_ID'));
      }
    }
    next();
  };
}
